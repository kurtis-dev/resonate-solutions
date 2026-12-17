import { z } from "zod";
import { casualTopStyle, isQualityCasualTop } from "./casual-tops";
import { belongsInSeamsShopifyPants, shopSize, type LiveListing, type SourceResult } from "./inventory-sources";
import { classifyGarment } from "./listing-model";
import { vintageSignals } from "./vintage-signals";

const hour = 3_600_000;
const snapshot = z.object({
  version: z.literal(1),
  checkedAt: z.string().datetime({ offset: true }),
  listings: z.array(z.object({
    url: z.string().max(1024),
    title: z.string().trim().min(1).max(250),
    description: z.string().max(4000).optional(),
    imageUrl: z.string().max(2048),
    department: z.enum(["men", "women", "unisex"]),
    available: z.boolean(),
    shipsToUS: z.boolean(),
    condition: z.enum(["used", "new"]),
    currency: z.string().length(3),
    priceCents: z.number().int().positive().max(10_000_000),
    shippingCents: z.number().int().nonnegative().max(10_000_000).optional(),
    size: z.string().max(40).optional(),
    listedAt: z.string().datetime({ offset: true }).optional(),
  })).max(1000),
});

type FacebookListing = LiveListing & { department: "men" | "women" | "unisex" };
type FacebookFeed = Omit<SourceResult, "listings"> & { listings: FacebookListing[] };

function httpsUrl(value: string) {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password && !url.port ? url : null;
}

export function normalizeFacebookMarketplaceFeed(payload: unknown, now: number, feedOrigin: string): FacebookFeed {
  const parsed = snapshot.safeParse(payload);
  if (!parsed.success) return { status: "unavailable", listings: [] };
  const checked = Date.parse(parsed.data.checkedAt);
  if (checked > now + 300_000 || checked <= now - 36 * hour) return { status: "unavailable", listings: [] };
  const items = new Map<string, FacebookListing>();
  const seen = new Set<string>();
  const endsAt = new Date(checked + 36 * hour).toISOString();
  for (const row of parsed.data.listings) {
    const url = httpsUrl(row.url);
    const id = url?.pathname.match(/^\/marketplace\/item\/(\d+)\/?$/)?.[1];
    if (!url || !id || !["facebook.com", "www.facebook.com", "m.facebook.com"].includes(url.hostname)) continue;
    if (seen.has(id)) return { status: "unavailable", listings: [] };
    seen.add(id);
    if (!row.available || !row.shipsToUS || row.condition !== "used" || row.currency !== "USD") continue;
    const photo = httpsUrl(row.imageUrl);
    if (!photo || (photo.origin !== feedOrigin && !photo.hostname.endsWith(".fbcdn.net"))) continue;
    const { title, description = "" } = row;
    const kind = classifyGarment({ title, description });
    const signals = vintageSignals({ title, description });
    if (kind === "unknown" || signals.isModern || signals.build < 0 || (signals.period < 0 && !signals.sturdy2000s)) continue;
    if (kind === "pants" ? !belongsInSeamsShopifyPants(title, description)
      : casualTopStyle(title) ? !isQualityCasualTop({ title, description })
      : signals.build === 0 && signals.period <= 0) continue;
    const fit = kind === "pants" || kind === "shirt" ? shopSize(title, description, row.size ?? "", kind) : { size: row.size };
    items.set(id, {
      ...fit, source: "facebookmarketplace", externalId: id, department: row.department, title, description,
      url: `https://www.facebook.com/marketplace/item/${id}/`, imageUrl: photo.href,
      condition: "Used", priceCents: row.priceCents, shippingCents: row.shippingCents,
      listedAt: row.listedAt ?? parsed.data.checkedAt, endsAt,
    });
  }
  return { status: "searched", listings: Array.from(items.values()) };
}

export async function searchFacebookMarketplace(now: number): Promise<FacebookFeed> {
  const configuredUrl = process.env.FACEBOOK_MARKETPLACE_FEED_URL?.trim();
  if (!configuredUrl) return { status: "needs-access", listings: [] };
  const endpoint = httpsUrl(configuredUrl);
  if (!endpoint) return { status: "unavailable", listings: [] };
  const token = process.env.FACEBOOK_MARKETPLACE_FEED_TOKEN?.trim();
  try {
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { status: "unavailable", listings: [] };
    return normalizeFacebookMarketplaceFeed(await response.json(), now, endpoint.origin);
  } catch {
    return { status: "unavailable", listings: [] };
  }
}
