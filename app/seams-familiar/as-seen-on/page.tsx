import Link from "next/link";
import { seamsPath } from "@/lib/seams/paths";
import "../../fieldwear/scout.css";
import "../storefront.css";

export const metadata = { title: "As Seen On | Seams Familiar" };

const looks = [
  {
    name: "Monica Geller", show: "Friends", label: "Similar style",
    description: "Start with a fitted burgundy cardigan or a clean white tee. Costume designer Debra McGuire describes burgundy, black, gray, and white as Monica’s palette.",
    source: "https://www.theguardian.com/fashion/costume-and-culture/2019/sep/12/costume-design-how-the-characters-in-friends-became-style-icons",
    picks: [{ label: "Shop burgundy cardigans", department: "women", garment: "shirt", q: "burgundy cardigan" },
      { label: "Shop white tees", department: "women", garment: "shirt", q: "white tee" }],
  },
  {
    name: "Fonzie", show: "Happy Days", label: "Documented wardrobe reference",
    description: "The Smithsonian records Henry Winkler’s leather jacket, made by Western Costume Co. Search for a similar zip-front leather jacket.",
    source: "https://americanhistory.si.edu/collections/object/nmah_670110",
    picks: [{ label: "Shop leather jackets", department: "men", garment: "outerwear", q: "leather jacket" }],
  },
  {
    name: "Chandler Bing", show: "Friends", label: "Documented label",
    description: "Propstore identifies a white cotton Fruit of the Loom tee in the outfit from “The One with the Tea Leaves.” This search starts with that label, fabric, and color.",
    source: "https://usm.propstoreauction.com/lot-details/index/catalog/228/lot/57015/Lot-31-FRIENDS-Chandler-Bing-s-CD-Sorting-Costume",
    picks: [{ label: "Shop Fruit of the Loom tees", department: "men", garment: "shirt", q: "Fruit of the Loom white" }],
  },
];

export default function AsSeenOn() {
  return (
    <main className="fieldwear-scout seams-public min-h-screen pb-12">
      <div className="scout-container">
        <nav className="seams-shelves" aria-label="Shop collections">
          <Link href={seamsPath}>Catalog</Link>
          <Link href={seamsPath + "/tour-tees"}>Tour Tees</Link>
          <Link href={seamsPath + "/as-seen-on"} aria-current="page">As Seen On</Link>
        </nav>
        <h1 className="my-5 text-2xl font-bold">As Seen On</h1>
        <div className="grid gap-4 md:grid-cols-3">
          {looks.map((look) => (
            <article key={look.name} className="flex flex-col border border-[var(--line)] bg-[var(--paper)] p-5">
              <p className="text-sm font-semibold text-[var(--accent)]">{look.show} · {look.label}</p>
              <h2 className="mt-2 text-xl font-bold">{look.name}</h2>
              <p className="my-3 text-sm leading-relaxed">{look.description}</p>
              <div className="mt-auto flex flex-wrap items-center gap-x-3">
                {look.picks.map(({ label, ...params }) => (
                  <Link key={label} className="scout-clear-search text-[var(--accent)] underline underline-offset-4"
                    href={`${seamsPath}?${new URLSearchParams(params)}#fresh`}>{label}</Link>
                ))}
                <a className="inline-flex min-h-11 items-center text-sm underline underline-offset-4" href={look.source}>Wardrobe reference</a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
