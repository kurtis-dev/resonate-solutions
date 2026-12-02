import Link from "next/link";
import { FreshCatalog } from "@/components/fieldwear/listing-workbench";
import { toListingView } from "@/lib/fieldwear/listing-view";
import { classifyGarment } from "@/lib/fieldwear/listing-model";
import { marketplaceName } from "@/lib/fieldwear/marketplace-directory";
import { originOnlyListings, readSeamsCatalog } from "@/lib/seams/catalog";
import { readDailyCatalogReport } from "@/lib/seams/daily-catalog-report";
import { defaultMemberSettings } from "@/lib/seams/members";
import { seamsPath } from "@/lib/seams/paths";
import "../../fieldwear/scout.css";
import "../storefront.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Daily refresh | Seams Familiar", robots: { index: false, follow: false } };

const centralTime = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeStyle: "short", timeZone: "America/Chicago" });
const statuses = {
  searched: "Checked", partial: "Partially checked", unavailable: "Unavailable", "needs-access": "Access needed", "no-feed": "Feed unavailable",
};

export default async function DailyFinds({ searchParams }: { searchParams: Promise<{ run?: string; view?: string; kind?: string }> }) {
  const params = await searchParams;
  const origin = params.view === "origin";
  const first = params.run === "first" && !origin;
  const kind = params.kind === "pants" || params.kind === "shirt" || params.kind === "browning" ? params.kind : "";
  const report = origin ? undefined : await readDailyCatalogReport(first).catch((error: unknown) => {
    console.error("Seams daily report read failed", error);
    return undefined;
  });
  const originRows = origin ? await readSeamsCatalog().catch(() => undefined) : undefined;
  const discoveries = originRows ? originOnlyListings(originRows, defaultMemberSettings) : [];
  const relevant = discoveries.filter((item) => kind === "browning" ? /\bbrowning\b/i.test(item.title)
    : kind ? classifyGarment(item) === kind : true);
  const rows = origin ? relevant.slice(0, 288) : report?.examples ?? [];
  const cards = rows.map((item) => toListingView(item, item.catalogFirstSeenAt ?? item.listedAt, item.catalogCheckedAt ?? report?.completedAt ?? item.listedAt, null,
    { department: "any", shirtSizes: [], pantsSizes: [], shirtBudget: null, pantsBudget: null, matchingOnly: false }));
  const reportUrl = `${seamsPath}/daily-finds`;
  return (
    <main className="fieldwear-scout seams-public min-h-screen pb-12">
      <div className="scout-container">
        <nav className="seams-shelves flex-wrap" aria-label="Daily refresh navigation">
          <Link href={seamsPath} aria-label="Browse the full catalog">Catalog</Link>
          <Link href={reportUrl} aria-current={!first && !origin ? "page" : undefined}>Latest run</Link>
          <Link href={reportUrl + "?run=first"} aria-current={first ? "page" : undefined}>First run</Link>
          <Link href={reportUrl + "?view=origin"} aria-current={origin ? "page" : undefined}>Origin finds</Link>
        </nav>
        <h1 className="my-5 text-2xl font-bold">{origin ? "Origin finds" : "Daily refresh"}</h1>
        {origin ? (
          <>
            <p className="mb-4 text-sm text-[var(--muted-ink)]">Current eBay items surfaced by the label, model, construction, and origin searches. The regular catalog searches did not return these items in the current comparison.</p>
            {relevant.length > rows.length ? <p className="mb-4 text-sm">Showing {rows.length} of {relevant.length} finds. Pick a garment category to browse by type.</p> : null}
            <nav className="seams-shelves mb-4" aria-label="Origin find categories">
              {([["", "All finds"], ["shirt", "Shirts"], ["pants", "Pants"], ["browning", "Browning"]] as const).map(([value, label]) => (
                <Link key={value} href={`${reportUrl}?view=origin${value ? `&kind=${value}` : ""}`} aria-current={value === kind ? "page" : undefined}>{label}</Link>
              ))}
            </nav>
            {kind === "browning" ? <Link className="mb-4 inline-block text-sm font-semibold underline" href={seamsPath + "/field-shirts"}>Similar field shirts under $35</Link> : null}
            {originRows === undefined ? <p>The origin comparison is temporarily unavailable.</p>
              : <FreshCatalog items={cards} key={kind} personalActions={false} toolbarNavigation={<></>} compactFilters emptyMessage="No available listings match this origin search." />}
          </>
        ) : report === undefined ? <p>The refresh report is temporarily unavailable.</p> : report === null ? (
          <p>The first scheduled run is pending. The catalog refreshes daily during the 6 a.m. Central hour in standard time and the 7 a.m. hour in daylight time.</p>
        ) : (
          <>
            <p className="mb-1 font-semibold">{report.total} {report.total === 1 ? "listing" : "listings"} added</p>
            <p className="mb-4 text-sm text-[var(--muted-ink)]">{centralTime.format(new Date(report.completedAt))} Central{report.ok ? "" : " · Incomplete run"}</p>
            <ul aria-label="New listings by source" className="mb-6 grid max-w-2xl gap-x-6 sm:grid-cols-2">
              {report.sources.map(({ source, added, status }) => (
                <li key={source} className="flex justify-between gap-3 border-b border-[var(--line)] py-2 text-sm">
                  <span>{source === "ebay-brands" ? "eBay" : source === "ebay-goodwill" ? "Goodwill on eBay" : marketplaceName(source)}</span>
                  <span className="text-right tabular-nums">{added} <span className="text-[var(--muted-ink)]">· {statuses[status]}</span></span>
                </li>
              ))}
            </ul>
            {report.shopifyPants?.length ? (
              <p className="mb-6 text-sm text-[var(--muted-ink)]">
                Shopify pants at the time of the run. {report.shopifyPants.map(({ department, accepted, status }) =>
                  `${department === "men" ? "Men’s" : "Women’s"}: ${status === "unavailable" ? statuses[status] : `${accepted} found${status === "partial" ? " (partial check)" : ""}`}`).join(" · ")}.
              </p>
            ) : null}
            <h2 className="mb-2 text-xl font-semibold">Still available from this run</h2>
            {cards.length ? <FreshCatalog items={cards} personalActions={false} womenswear toolbarNavigation={<></>} /> : <p>No available listings from this run are in the catalog.</p>}
          </>
        )}
        {!origin ? <p className="mt-5 text-sm text-[var(--muted-ink)]">Shopify Global Catalog checks price and availability when you browse the catalog.</p> : null}
      </div>
    </main>
  );
}
