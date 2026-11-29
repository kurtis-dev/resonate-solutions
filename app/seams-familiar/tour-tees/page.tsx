import Link from "next/link";
import { FreshCatalog } from "@/components/fieldwear/listing-workbench";
import { searchVintageShop } from "@/lib/fieldwear/inventory-sources";
import { toListingView } from "@/lib/fieldwear/listing-view";
import { tourShops } from "@/lib/fieldwear/marketplace-directory";
import { defaultScoutPreferences } from "@/lib/fieldwear/preferences";
import { matchSeamsCatalog, readSeamsCatalog } from "@/lib/seams/catalog";
import { defaultMemberSettings, readMember } from "@/lib/seams/members";
import { seamsPath } from "@/lib/seams/paths";
import "../../fieldwear/scout.css";
import "../storefront.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tour Tees | Seams Familiar" };
const route = seamsPath + "/tour-tees";
let preview: { until: number; rows: ReturnType<typeof loadPreviewTours> } | undefined;

async function loadPreviewTours(now: number): Promise<Awaited<ReturnType<typeof readSeamsCatalog>>> {
  const feeds = await Promise.allSettled(tourShops.map((shop) =>
    searchVintageShop(shop, { ...defaultScoutPreferences, department: "any", shirtSizes: [], shirtBudget: null }, "", { start: 0, now }, { tour: true })));
  return [{ department: "tour", checked_at: new Date(now).toISOString(),
    listings: feeds.flatMap((feed) => feed.status === "fulfilled" ? feed.value.listings : []) }];
}

async function readTourCatalog() {
  const rows = await readSeamsCatalog().catch(() => []);
  if (process.env.NODE_ENV !== "development" || rows.length) return rows;
  const now = Date.now();
  if (!preview || preview.until <= now) preview = { until: now + 60_000, rows: loadPreviewTours(now) };
  const previewRows = await preview.rows;
  if (!previewRows.some((row) => row.listings.length)) preview = undefined;
  return previewRows;
}

export default async function TourTees({ searchParams }: { searchParams: Promise<{ q?: string; decade?: string }> }) {
  const params = await searchParams;
  const keywords = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const decade = params.decade === "80s" || params.decade === "90s" ? params.decade : "";
  const settings = (await readMember())?.settings ?? defaultMemberSettings;
  const preferences = { department: settings.department, shirtSizes: settings.topSizes, pantsSizes: settings.bottomSizes,
    shirtBudget: settings.budget, pantsBudget: settings.budget, matchingOnly: true };
  const rows = await readTourCatalog();
  const year = decade === "80s" ? /\b(?:198\d|(?:19)?80[’']?s)\b/i : /\b(?:199\d|(?:19)?90[’']?s)\b/i;
  const items = matchSeamsCatalog(rows, settings, keywords, false, true)
    .filter((item) => !decade || year.test(item.title))
    .map((item) => toListingView(item, item.listedAt, item.catalogCheckedAt ?? item.listedAt, null, preferences));
  const decades = (
    <nav className="seams-decades" aria-label="Tour tee decade">
      {["", "80s", "90s"].map((value) => {
        const query = new URLSearchParams();
        if (value) query.set("decade", value);
        if (keywords) query.set("q", keywords);
        return <Link key={value} href={query.size ? `${route}?${query}` : route} aria-current={value === decade ? "page" : undefined}>{value || "All decades"}</Link>;
      })}
    </nav>
  );

  return (
    <main className="fieldwear-scout seams-public min-h-screen pb-12" data-decade={decade || undefined}>
      <div className="scout-container">
        <nav className="seams-shelves" aria-label="Shop collections">
          <Link href={seamsPath}>Catalog</Link><Link href={route} aria-current="page">Tour Tees</Link>
          <Link href={seamsPath + "/as-seen-on"}>As Seen On</Link>
        </nav>
        <h1 className="mt-5 text-2xl font-bold">Tour Tees</h1>
        <p className="mt-1 text-sm text-[var(--muted-ink)]">’80s and ’90s concert and festival tees. Check seller photos for the print and tag.</p>
        <form method="get" action={route} className="my-4 flex gap-2">
          {decade ? <input type="hidden" name="decade" value={decade} /> : null}
          <label className="min-w-0 flex-1"><span className="sr-only">Search tour tees</span>
            <input name="q" type="search" defaultValue={keywords} maxLength={80} placeholder="Artist, tour or year" className="scout-control w-full" />
          </label>
          <button type="submit" className="scout-primary">Search</button>
        </form>
        <FreshCatalog key={decade + ":" + keywords} items={items} tourShelf personalActions={false} compactFilters toolbarNavigation={decades}
          emptyMessage="No tour tees match this search." />
      </div>
    </main>
  );
}
