import Image from "next/image";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { isScoutOwner } from "@/lib/fieldwear/owner-access";
import { seamsListingKey } from "@/lib/seams/catalog";
import { seamsSql } from "@/lib/seams/members";
import { seamsPath } from "@/lib/seams/paths";
import { wardrobeHunts } from "@/lib/seams/wardrobe";
import { readWardrobeWatch } from "@/lib/seams/wardrobe-watch";
import "../../../fieldwear/scout.css";
import "../../storefront.css";

const wardrobePath = seamsPath + "/as-seen-on";
const reviewPath = seamsPath + "/owner/wardrobe";
export const dynamic = "force-dynamic";
export const metadata = { title: "Review wardrobe matches | Seams Familiar", robots: { index: false, follow: false } };

async function saveReview(formData: FormData) {
  "use server";
  if (!(await isScoutOwner())) return;
  const hunt = wardrobeHunts.find(({ id }) => id === formData.get("hunt"));
  const key = formData.get("key");
  if (!hunt || typeof key !== "string") return;
  const rows = await readWardrobeWatch();
  if (!rows.find((row) => row.hunt === hunt.id)?.result.candidates.some((item) => seamsListingKey(item) === key)) return;
  const sql = await seamsSql();
  if (formData.get("decision") === "remove") {
    await sql`DELETE FROM seams_wardrobe_approvals WHERE hunt = ${hunt.id} AND listing_key = ${key}`;
  } else if (formData.get("decision") === "approve") {
    await sql`INSERT INTO seams_wardrobe_approvals (hunt, listing_key) VALUES (${hunt.id}, ${key}) ON CONFLICT DO NOTHING`;
  }
  revalidatePath(wardrobePath);
  revalidatePath(reviewPath);
}

export default async function WardrobeReview() {
  const owner = await isScoutOwner().catch(() => false);
  const rows = owner ? await readWardrobeWatch().catch(() => []) : [];
  return <main className="fieldwear-scout seams-public min-h-screen py-6">
    <div className="scout-container">
      <Link className="inline-flex min-h-11 items-center underline" href={wardrobePath}>Back to As Seen On</Link>
      <h1 className="mb-3 text-2xl font-bold">Review wardrobe matches</h1>
      {!owner ? <Link className="inline-flex min-h-11 items-center underline" href={seamsPath + "/owner"}>Sign in as owner</Link> : <>
        <p className="mb-5 max-w-2xl text-sm">Compare front, back, labels, closures, and fabric. Approve only when the evidence supports the same model and colorway.</p>
        {wardrobeHunts.map((hunt) => {
          const row = rows.find((entry) => entry.hunt === hunt.id);
          return <section key={hunt.id} className="mb-7">
            <h2 className="text-xl font-bold">{hunt.garment}</h2>
            <p className="mt-1 text-sm">{hunt.description}</p>
            <div className="flex flex-wrap gap-x-4">
              <a className="inline-flex min-h-11 items-center text-sm underline" href={hunt.source}>Open reference archive</a>
              <a className="inline-flex min-h-11 items-center text-sm underline" href={hunt.reference.url}>View garment photo</a>
              {"labelUrl" in hunt.reference ? <a className="inline-flex min-h-11 items-center text-sm underline" href={hunt.reference.labelUrl}>View label photo</a> : null}
            </div>
            {row ? <p className="mb-3 text-sm">eBay keyword searches {row.result.ebayKeywordRuns}/{hunt.ebay.length} · photo search {row.result.ebayPhotoRuns}/1 · Shopify {row.result.shopify}</p> : null}
            {row?.result.candidates.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {row.result.candidates.map((item) => {
                const key = seamsListingKey(item);
                const checked = row.approved.some((entry) => seamsListingKey(entry) === key);
                return <li key={key} className="border border-[var(--line)] bg-[var(--paper)] p-4">
                  {item.imageUrl ? <Image unoptimized width={280} height={200} src={item.imageUrl} alt={item.title} className="h-48 w-full object-contain" /> : null}
                  <p className="mt-2 text-sm font-semibold">{item.title}</p>
                  <a className="inline-flex min-h-11 items-center text-sm underline" href={item.url}>Open seller photos</a>
                  <form action={saveReview}>
                    <input type="hidden" name="hunt" value={hunt.id} />
                    <input type="hidden" name="key" value={key} />
                    <button className="scout-primary" type="submit" name="decision" value={checked ? "remove" : "approve"}>
                      {checked ? "Remove match" : "Approve exact match"}
                    </button>
                  </form>
                </li>;
              })}
            </ul> : <p className="text-sm">No current candidates to review.</p>}
          </section>;
        })}
      </>}
    </div>
  </main>;
}
