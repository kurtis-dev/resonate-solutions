import Link from "next/link";
import { unstable_cache } from "next/cache";
import { FreshCatalog } from "@/components/fieldwear/listing-workbench";
import { garmentSearches } from "@/lib/fieldwear/garment-searches";
import { toListingView } from "@/lib/fieldwear/listing-view";
import { searchSeamsGarment } from "@/lib/fieldwear/live-search";
import { defaultScoutPreferences, shirtSizeTokens } from "@/lib/fieldwear/preferences";
import { readMember } from "@/lib/seams/members";
import { seamsPath } from "@/lib/seams/paths";
import "../../fieldwear/scout.css";
import "../storefront.css";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
export const metadata = { title: "Garment searches | Seams Familiar" };

const search = unstable_cache(searchSeamsGarment, ["seams-garment-search-v3"], { revalidate: 600 });
const path = seamsPath + "/searches";

export default async function GarmentSearches({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [params, member] = await Promise.all([searchParams, readMember().catch(() => null)]);
  const lane = garmentSearches.find(({ id }) => params.category === id) ?? garmentSearches[0];
  const saved = member?.settings;
  const shirtSizes = Array.from(new Set(["XLT", ...(saved?.topSizes.length
    ? saved.topSizes.flatMap(shirtSizeTokens) : defaultScoutPreferences.shirtSizes)]));
  const pantsSizes = saved?.bottomSizes.length ? saved.bottomSizes : defaultScoutPreferences.pantsSizes;
  const prefs = { ...defaultScoutPreferences, shirtSizes, pantsSizes,
    shirtBudget: lane.kind === "shirt" ? saved?.budget ?? defaultScoutPreferences.shirtBudget : null,
    pantsBudget: lane.kind === "pants" ? saved?.budget ?? defaultScoutPreferences.pantsBudget : null };
  const result = await search(lane.id, prefs).catch((error: unknown) => {
    console.error("Seams garment search unavailable", lane.id, error instanceof Error ? error.message : "");
    return null;
  });
  const sizes = lane.kind === "shirt" ? shirtSizes.map((size) => size === "XLT" ? "TXL / XL Tall" : size === "2XL" ? "2XL / XXL" : size) : pantsSizes;
  const budget = lane.kind === "shirt" ? prefs.shirtBudget : prefs.pantsBudget;
  const cards = (result?.listings ?? []).map((item) => toListingView(item, item.listedAt, item.listedAt, null, prefs));
  const categories = (["shirt", "pants"] as const).map((kind) => (
    <nav key={kind} className="seams-garments" aria-label={kind === "shirt" ? "Shirt searches" : "Pants searches"}>
      {garmentSearches.filter((category) => category.kind === kind).map(({ id, label }) => (
        <Link key={id} href={`${path}?category=${id}`} aria-current={lane.id === id ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  ));

  return (
    <main className="fieldwear-scout seams-public min-h-screen pb-12">
      <div className="scout-container">
        <nav className="seams-shelves flex-wrap" aria-label="Shop collections">
          <Link href={seamsPath}>Catalog</Link>
          <Link href={path} aria-current="page">Garment searches</Link>
          <Link href={seamsPath + "/field-shirts"}>Field shirts</Link>
        </nav>
        <h1 className="my-4 text-2xl font-bold">Garment searches</h1>
        <details className="border-y border-[var(--line)] md:hidden">
          <summary className="cursor-pointer py-3 text-sm font-semibold">Choose a category</summary>
          {categories}
        </details>
        <div className="hidden md:block">{categories}</div>
        <h2 className="mb-1 mt-5 text-xl font-bold">{lane.label}</h2>
        <p className="mb-2 text-sm text-[var(--muted-ink)]">{sizes.join(" · ")}{budget == null ? "" : ` · Up to $${budget} with quoted shipping before tax`}</p>
        {!result?.runs ? <p role="status">eBay couldn’t complete this search right now.</p> : (
          <>
            {result.runs < result.totalRuns ? <p className="text-sm" role="status">eBay completed {result.runs} of {result.totalRuns} searches.</p> : null}
            <FreshCatalog items={cards} key={lane.id} personalActions={false} compactFilters toolbarNavigation={<></>}
              emptyMessage="No available matches for these sizes and budget right now." />
          </>
        )}
      </div>
    </main>
  );
}
