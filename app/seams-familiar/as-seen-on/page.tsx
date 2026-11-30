import Link from "next/link";
import { seamsPath } from "@/lib/seams/paths";
import "../../fieldwear/scout.css";
import "../storefront.css";

export const metadata = { title: "As Seen On | Seams Familiar" };

const looks = [
  {
    name: "Monica Geller", show: "Friends · The One with the Sharks",
    garment: "Marni lace-up blouse and Juicy Couture pants",
    description: "Propstore documents the striped Marni blouse and green cotton pants worn by Courteney Cox in this episode.",
    source: "https://propstoreauction.com/lot-details/index/catalog/525/lot/208795/116-Monica-Geller-s-Courteney-Cox-The-One-with-the-Sharks-Shirt-with-Pants-FRIENDS-T-V-SERIES-1994-2004",
    credit: "Propstore auction archive",
  },
  {
    name: "Fonzie", show: "Happy Days",
    garment: "Western Costume Co. leather jacket",
    description: "The Smithsonian holds this jacket worn by Henry Winkler and identifies Western Costume Co. as its maker.",
    source: "https://americanhistory.si.edu/collections/object/nmah_670110",
    credit: "Smithsonian collection",
  },
  {
    name: "Chandler Bing", show: "Friends · The One with the Tea Leaves",
    garment: "Fruit of the Loom tee and Tommy Bahama pants",
    description: "The Warner Bros. auction lot includes Chandler’s white cotton tee, olive zip-up, and olive silk trousers from the CD-sorting scene.",
    source: "https://usm.propstoreauction.com/lot-details/index/catalog/228/lot/57015/Lot-31-FRIENDS-Chandler-Bing-s-CD-Sorting-Costume",
    credit: "Propstore auction archive",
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
        <h1 className="mt-5 text-2xl font-bold">As Seen On</h1>
        <p className="mb-5 mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted-ink)]">Documented pieces worn on screen. A shopping link requires a verified match to the original piece or the same model and colorway.</p>
        <div className="grid gap-4 md:grid-cols-3">
          {looks.map((look) => (
            <article key={look.name} className="flex flex-col border border-[var(--line)] bg-[var(--paper)] p-5">
              <p className="text-sm font-semibold text-[var(--accent)]">{look.show}</p>
              <h2 className="mt-2 text-xl font-bold">{look.name}</h2>
              <p className="mt-1 text-sm font-bold">{look.garment}</p>
              <p className="mb-4 mt-2 text-sm leading-relaxed">{look.description}</p>
              <div className="mt-auto border-t border-[var(--line)] pt-2">
                <p className="text-xs font-semibold text-[var(--muted-ink)]">No verified listing for sale</p>
                <a className="inline-flex min-h-11 items-center text-sm text-[var(--accent)] underline underline-offset-4" href={look.source}>{look.credit}</a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
