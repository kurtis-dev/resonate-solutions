import Link from "next/link";
import { unstable_cache } from "next/cache";
import { FreshCatalog } from "@/components/fieldwear/listing-workbench";
import { toListingView } from "@/lib/fieldwear/listing-view";
import { searchSeamsSleeveShirts } from "@/lib/fieldwear/live-search";
import { defaultScoutPreferences, shirtSizeTokens } from "@/lib/fieldwear/preferences";
import { browningReference, sleeveSearchQueries, sleeveShirtMatch } from "@/lib/fieldwear/sleeve-search";
import { readMember } from "@/lib/seams/members";
import { seamsPath } from "@/lib/seams/paths";
import "../../fieldwear/scout.css";
import "../storefront.css";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
export const metadata = { title: "Field shirts under $35 | Seams Familiar" };

const readSearch = unstable_cache(searchSeamsSleeveShirts, ["seams-sleeve-shirts-v1"], { revalidate: 600 });

export default async function FieldShirts() {
  const [member, result] = await Promise.all([readMember().catch(() => null), readSearch().catch((error: unknown) => {
    console.error("Seams field shirts unavailable", error instanceof Error ? error.message : "");
    return undefined;
  })]);
  const sizes = member?.settings?.topSizes.length ? member.settings.topSizes : defaultScoutPreferences.shirtSizes;
  const preferences = { ...defaultScoutPreferences, shirtSizes: sizes };
  const matches = (result?.listings ?? []).flatMap(({ item, fromPhoto }) => {
    const match = sleeveShirtMatch(item, preferences, fromPhoto);
    return match ? [{ ...match, fromPhoto, tall: shirtSizeTokens(item.size ?? item.title).includes("XLT") }] : [];
  }).sort((a, b) => Number(b.tall) - Number(a.tall) || b.rank - a.rank
    || (a.item.priceCents! + a.item.shippingCents!) - (b.item.priceCents! + b.item.shippingCents!));
  const cards = matches.map(({ item, notes }) => ({
    ...toListingView(item, item.listedAt, item.listedAt, null, preferences), lookNote: notes,
  }));
  const sizeLine = sizes.map((size) => size === "XLT" ? "TXL / XL Tall" : size === "2XL" ? "2XL / XXL" : size).join(" · ");

  return (
    <main className="fieldwear-scout seams-public min-h-screen pb-12">
      <div className="scout-container">
        <nav className="seams-shelves flex-wrap" aria-label="Shop collections">
          <Link href={seamsPath}>Catalog</Link>
          <Link href={seamsPath + "/searches"}>Garment searches</Link>
          <Link href={seamsPath + "/daily-finds?view=origin"}>Origin finds</Link>
          <Link href={seamsPath + "/field-shirts"} aria-current="page">Field shirts</Link>
        </nav>
        <h1 className="mt-5 text-2xl font-bold">Field shirts under $35</h1>
        <p className="mt-1 text-sm text-[var(--muted-ink)]">{sizeLine} · Item and quoted shipping before tax</p>
        <div className="my-4 flex items-center gap-4">
          <a href={browningReference.url} className="shrink-0" target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- original marketplace reference photograph */}
            <img src={browningReference.photos[0]} alt="Reference Browning shirt with contrasting brown sleeve panels" className="h-24 w-20 rounded-sm object-contain" />
          </a>
          <div>
            <p className="text-sm font-semibold">XXL Browning Super Naturals</p>
            <p className="text-sm text-[var(--muted-ink)]">Cotton snap front and reinforced sleeves</p>
            <a className="mt-1 inline-block text-sm underline" href={browningReference.url} target="_blank" rel="noreferrer">View reference</a>
          </div>
        </div>
        <p className="mb-3 text-sm" role="status">
          {result ? `eBay checked ${result.keywordRuns}/${sleeveSearchQueries.length} text searches and ${result.photoRuns}/${browningReference.photos.length} reference photos. ${matches.filter(({ fromPhoto }) => fromPhoto).length} matches from photos.`
            : "eBay search is temporarily unavailable."}
        </p>
        <FreshCatalog items={cards} personalActions={false} compactFilters toolbarNavigation={<></>} initialKind="shirt"
          emptyMessage="No matching shirts with a quoted total under $35 right now." />
      </div>
    </main>
  );
}
