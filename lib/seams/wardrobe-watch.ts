import sharp from "sharp";
import { searchSeamsEbayWardrobe } from "@/lib/fieldwear/live-search";
import type { LiveListing } from "@/lib/fieldwear/inventory-sources";
import { classifyGarment, type ListingInput } from "@/lib/fieldwear/listing-model";
import { searchShopifyCatalog } from "@/lib/fieldwear/shopify-catalog";
import { readSeamsCatalog, seamsListingKey } from "./catalog";
import { initializeSeams, seamsSql } from "./members";
import { wardrobeHunts, type WardrobeHunt } from "./wardrobe";

type WardrobeListing = ListingInput & Pick<LiveListing, "catalogCheckedAt" | "endsAt">;
type WatchResult = {
  candidates: WardrobeListing[];
  ebayKeywordRuns: number;
  ebayPhotoRuns: number;
  shopify: string;
};
type WatchRow = { hunt: string; result: WatchResult; checked_at: string };
const staleHours = 30;

function isRecent(item: WardrobeListing, now: number) {
  return Boolean(item.imageUrl && item.priceCents != null && !item.priceKind && !item.pickupOnly
    && (!item.endsAt || Date.parse(item.endsAt) > now)
    && Date.parse(item.catalogCheckedAt ?? "") > now - staleHours * 3_600_000);
}

export async function readWardrobeWatch() {
  await initializeSeams();
  const sql = await seamsSql();
  const [rows, approved] = await Promise.all([
    sql`SELECT hunt, result, checked_at::text FROM seams_wardrobe_search WHERE result IS NOT NULL` as Promise<WatchRow[]>,
    sql`SELECT hunt, listing_key FROM seams_wardrobe_approvals` as Promise<{ hunt: string; listing_key: string }[]>,
  ]);
  const now = Date.now();
  const decisions = new Set(approved.map(({ hunt, listing_key }) => `${hunt}:${listing_key}`));
  return rows.map((row) => {
    const candidates = row.result.candidates.filter((item) => isRecent(item, now));
    return {
      ...row,
      result: { ...row.result, candidates },
      approved: candidates.filter((item) => decisions.has(`${row.hunt}:${seamsListingKey(item)}`)),
    };
  });
}

function plausibleCandidate(item: WardrobeListing, hunt: WardrobeHunt) {
  if (classifyGarment(item, { includeVests: true }) !== hunt.scope || hunt.exclude.test(item.title)) return false;
  if ("garmentTerm" in hunt && !hunt.garmentTerm.test(item.title)) return false;
  return hunt.brand.test(item.title + " " + (item.description ?? ""));
}

async function referenceBytes(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: "error", next: { revalidate: 86400 } });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")
    || Number(response.headers.get("content-length")) > 3_000_000) throw new Error("Wardrobe archive photo unavailable");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > 3_000_000) throw new Error("Wardrobe archive photo outside size limit");
  return bytes;
}

async function referenceCrop(hunt: WardrobeHunt, bytes: Buffer) {
  const photo = sharp(bytes, { limitInputPixels: 12_000_000 });
  const { width, height } = await photo.metadata();
  if (!width || !height) throw new Error("Missing wardrobe archive dimensions");
  const [left, top, right, bottom] = hunt.reference.crop;
  return (await photo.extract({
    left: Math.floor(left * width), top: Math.floor(top * height),
    width: Math.floor((right - left) * width), height: Math.floor((bottom - top) * height),
  }).jpeg().toBuffer()).toString("base64");
}

export async function refreshWardrobeWatch() {
  await initializeSeams();
  const sql = await seamsSql();
  const photos = new Map<string, Promise<Buffer>>();
  const catalog = readSeamsCatalog().catch(() => []);
  const now = Date.now();
  await Promise.all(wardrobeHunts.map(async (hunt) => {
    const [lease] = await sql`INSERT INTO seams_wardrobe_search (hunt, lease_until) VALUES (${hunt.id}, now() + interval '2 minutes')
      ON CONFLICT (hunt) DO UPDATE SET lease_until = EXCLUDED.lease_until
      WHERE (seams_wardrobe_search.lease_until IS NULL OR seams_wardrobe_search.lease_until < now())
        AND (seams_wardrobe_search.checked_at IS NULL OR seams_wardrobe_search.checked_at < now() - interval '6 hours')
      RETURNING lease_until::text` as { lease_until: string }[];
    if (!lease) return;
    try {
      const approved = await sql`SELECT listing_key FROM seams_wardrobe_approvals WHERE hunt = ${hunt.id}` as { listing_key: string }[];
      const approvedKeys = new Set(approved.map(({ listing_key }) => listing_key));
      const approvedEbayIds = Array.from(approvedKeys).filter((key) => key.startsWith("ebay:")).map((key) => key.slice(5));
      let photo = photos.get(hunt.reference.url);
      if (!photo) {
        photo = referenceBytes(hunt.reference.url);
        photos.set(hunt.reference.url, photo);
      }
      const cropped = photo.then((bytes) => referenceCrop(hunt, bytes));
      void cropped.catch(() => {});
      const [ebay, shopify, rows] = await Promise.all([
        searchSeamsEbayWardrobe(hunt, cropped, approvedEbayIds, now).catch(() => ({ keywordRuns: 0, photoRuns: 0, listings: [] })),
        searchShopifyCatalog({ department: hunt.department, shirtSizes: [], pantsSizes: [], shirtBudget: null, pantsBudget: null, matchingOnly: false },
          hunt.shop, undefined, hunt.scope, { wardrobe: true }).catch(() => ({ status: "unavailable", listings: [] })),
        catalog,
      ]);
      const shopItems = shopify.listings.map((item) => ({ ...item, catalogCheckedAt: new Date(now).toISOString() }));
      const current = new Map<string, WardrobeListing>();
      // Approved eBay IDs are rechecked in Browse API. The broad catalog is used for connected shops.
      for (const item of [...ebay.listings, ...shopItems, ...rows.flatMap((row) => row.listings.filter((item) => item.source !== "ebay"))]) {
        const key = seamsListingKey(item);
        if (!current.has(key) && isRecent(item, now) && (approvedKeys.has(key) || plausibleCandidate(item, hunt))) current.set(key, item);
      }
      const candidates = Array.from(current).sort(([left], [right]) => Number(approvedKeys.has(right)) - Number(approvedKeys.has(left)))
        .slice(0, 24).map(([, item]) => item);
      const result: WatchResult = { candidates, ebayKeywordRuns: ebay.keywordRuns, ebayPhotoRuns: ebay.photoRuns, shopify: shopify.status };
      await sql`UPDATE seams_wardrobe_search SET result = ${JSON.stringify(result)}::jsonb, checked_at = now()
        WHERE hunt = ${hunt.id} AND lease_until = ${lease.lease_until}::timestamptz`;
      console.info("Seams wardrobe search", JSON.stringify({ hunt: hunt.id, candidates: candidates.length,
        ebayKeywordRuns: result.ebayKeywordRuns, ebayPhotoRuns: result.ebayPhotoRuns, shopify: result.shopify }));
    } finally {
      await sql`UPDATE seams_wardrobe_search SET lease_until = NULL
        WHERE hunt = ${hunt.id} AND lease_until = ${lease.lease_until}::timestamptz`;
    }
  }));
}
