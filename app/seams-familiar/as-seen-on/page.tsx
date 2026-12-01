import Image from "next/image";
import Link from "next/link";
import { after } from "next/server";
import { seamsPath } from "@/lib/seams/paths";
import { recentManualWardrobeMatch, wardrobeArchive, wardrobeHunts } from "@/lib/seams/wardrobe";
import { readWardrobeWatch, refreshWardrobeWatch } from "@/lib/seams/wardrobe-watch";
import "../../fieldwear/scout.css";
import "../storefront.css";

export const metadata = { title: "As Seen On | Seams Familiar" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export default async function AsSeenOn() {
  const rows = await readWardrobeWatch().catch(() => []);
  // This dynamic server page evaluates marketplace availability once per request.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  if (process.env.VERCEL_ENV === "production" && wardrobeHunts.some((hunt) =>
    !rows.some((row) => row.hunt === hunt.id && now - Date.parse(row.checked_at) < 6 * 3_600_000))) {
    after(async () => { await refreshWardrobeWatch().catch(() => console.error("Seams wardrobe refresh unavailable")); });
  }

  return (
    <main className="fieldwear-scout seams-public min-h-screen pb-12">
      <div className="scout-container">
        <nav className="seams-shelves" aria-label="Shop collections">
          <Link href={seamsPath}>Catalog</Link>
          <Link href={seamsPath + "/tour-tees"}>Tour Tees</Link>
          <Link href={seamsPath + "/as-seen-on"} aria-current="page">As Seen On</Link>
        </nav>
        <h1 className="mt-5 text-2xl font-bold">As Seen On</h1>
        <p className="mb-5 mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted-ink)]">Documented pieces from TV, the stage, and off camera. Every shopping link is verified against the model and colorway.</p>
        <section aria-labelledby="wardrobe-watch" className="mb-8">
          <h2 id="wardrobe-watch" className="mb-3 text-xl font-bold">Wardrobe watch</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {wardrobeHunts.map((look) => {
              const approved = rows.find((row) => row.hunt === look.id)?.approved ?? [];
              const manual = recentManualWardrobeMatch(look.id, now);
              const matches = manual ? [manual, ...approved.filter((item) => item.url !== manual.url)] : approved;
              return (
                <article key={look.id} className="flex flex-col border border-[var(--line)] bg-[var(--paper)] p-5">
                  <p className="text-sm font-semibold text-[var(--accent)]">{look.context}</p>
                  <p className="mt-2 text-sm font-semibold">{look.name}</p>
                  <h3 className="mt-2 text-lg font-bold">{look.garment}</h3>
                  <p className="mb-4 mt-2 text-sm leading-relaxed">{look.description}</p>
                  {matches.length ? <ul className="mb-2 grid gap-3">{matches.map((item) => (
                    <li key={item.url} className="flex items-center gap-3 border-t border-[var(--line)] pt-3">
                      {item.imageUrl ? <Image unoptimized width={120} height={120} src={item.imageUrl} alt={item.title} className="h-20 w-20 object-contain" /> : null}
                      <div>
                        <p className="text-sm font-bold">{item.title}</p>
                        <p className="text-sm">{dollars.format((item.priceCents ?? 0) / 100)}</p>
                        <p className="text-xs text-[var(--muted-ink)]">{item.shippingCents == null ? "Check shipping with seller"
                          : item.shippingCents === 0 ? "Free shipping" : "+ " + dollars.format(item.shippingCents / 100) + " shipping"}</p>
                        {"buyerProtectionCents" in item && <p className="text-xs text-[var(--muted-ink)]">+ {dollars.format(item.buyerProtectionCents / 100)} buyer protection</p>}
                        <a className="inline-flex min-h-11 items-center text-sm font-semibold underline" href={item.url}>
                          {"checkedAt" in item ? "Shop on Mercari" : "Shop verified match"}
                        </a>
                        {"checkedAt" in item && <p className="text-xs text-[var(--muted-ink)]">Availability checked manually</p>}
                      </div>
                    </li>
                  ))}</ul> : <p className="border-t border-[var(--line)] pt-3 text-xs font-semibold text-[var(--muted-ink)]">No verified listing for sale</p>}
                  <a className="mt-auto inline-flex min-h-11 items-center text-sm text-[var(--accent)] underline underline-offset-4" href={look.source}>View archive photos</a>
                  {"catalogSource" in look && <a className="inline-flex min-h-11 items-center text-sm text-[var(--accent)] underline underline-offset-4" href={look.catalogSource}>See the 1992 catalog entry</a>}
                </article>
              );
            })}
          </div>
        </section>
        <section aria-labelledby="wardrobe-archive">
          <h2 id="wardrobe-archive" className="mb-3 text-xl font-bold">Wardrobe archive</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {wardrobeArchive.map((look) => (
              <article key={look.id} className="flex flex-col border border-[var(--line)] bg-[var(--paper)] p-5">
                <p className="text-sm font-semibold text-[var(--accent)]">{look.context}</p>
                <h3 className="mt-2 text-lg font-bold">{look.name}</h3>
                <p className="mt-1 text-sm font-bold">{look.garment}</p>
                <p className="mb-3 mt-2 text-sm leading-relaxed">{look.description}</p>
                <a className="mt-auto inline-flex min-h-11 items-center text-sm text-[var(--accent)] underline underline-offset-4" href={look.source}>{look.credit}</a>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
