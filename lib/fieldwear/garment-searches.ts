import lanes from "../../database/seams-garment-searches.json";
import type { LiveListing } from "./inventory-sources";
import { classifyGarment } from "./listing-model";
import { pantsSizeTokens, reportedPantsFit, shirtSizeTokens, sizeMatch, type ScoutPreferences } from "./preferences";
import { vintageSignals } from "./vintage-signals";

export const garmentSearches = lanes.map((lane) => ({
  ...lane, kind: lane.kind === "pants" ? "pants" as const : "shirt" as const,
  evidencePattern: new RegExp(`\\b(?:${lane.evidence})\\b`, "i"),
  garmentPattern: new RegExp(`\\b(?:${lane.garment})\\b`, "i"),
}));
export type GarmentSearch = typeof garmentSearches[number];

export function garmentSizeQueries(lane: GarmentSearch, sizes: string[]) {
  if (lane.kind === "shirt") {
    const aliases = Array.from(new Set(["TXL", "XLT", '"XL tall"', ...sizes.flatMap((size) =>
      shirtSizeTokens(size).flatMap((tag) => tag === "2XL" ? ["2XL", "XXL"] : /^[SMLX0-9T]+$/.test(tag) ? [tag] : []))]));
    const sizeGroup = `(${aliases.slice(0, 9).join(",")})`;
    return [...lane.queries, ...lane.queries.slice(0, lane.id === "tees" ? 3 : 2).map((q) => `${q} ${sizeGroup}`)];
  }
  const fit = Array.from(new Set(sizes.flatMap(pantsSizeTokens))).filter((size) => /^\d{2}x\d{2}$/.test(size)).slice(0, 8);
  const groups = fit.flatMap((size, index) => index % 2 ? [] : [fit.slice(index, index + 2)]);
  const sized = groups.flatMap((group) => {
    const spelling = group.flatMap((size) => [size, `"${size.replace("x", " x ")}"`]);
    const seeds = lane.id === "fatigues" ? ["(military,army,fatigue) pants", '(BDU,\"OG 107\",sateen) (pants,trousers)'] : [lane.queries[0]];
    return seeds.map((q) => `${q} (${spelling.join(",")})`);
  });
  return [...lane.queries, ...sized];
}

export function garmentSearchMatch(lane: GarmentSearch, item: LiveListing, fit: ScoutPreferences) {
  const text = `${item.title}\n${item.description ?? ""}`;
  if (item.priceCents == null || !item.imageUrl || item.priceKind === "bid"
    || !lane.garmentPattern.test(item.title) || !lane.evidencePattern.test(text)
    || /\b(?:women|ladies|youth|kids|boys|girls)(?:['’]s)?\b|\b(?:lot of|sewing pattern|reproduction|replica|reprint|costume)\b/i.test(item.title)) return null;
  const kind = classifyGarment(item);
  const acceptableKind = kind === lane.kind || (lane.id === "lined" && kind === "outerwear" && /\b(?:shirt|shacket|overshirt)\b/i.test(item.title));
  if (!acceptableKind || !sizeMatch({ ...item, garmentKind: lane.kind }, fit)) return null;
  if (lane.id === "tees" && /\b(?:graphic|print(?:ed)?|tour|concert|souvenir|parody|tie dye|performance|polo)\b/i.test(item.title)) return null;
  if (lane.kind === "shirt" && lane.id !== "tees" && /\b(?:t[- ]?shirts?|short[- ]sleeve|polo|hoodie)\b/i.test(item.title)) return null;
  if (lane.id === "chambray" && !/\b(?:chambray|cotton|twill|denim)\b/i.test(text)) return null;
  if (lane.id === "wool" && /\b(?:polyester|acrylic) (?:shirt|shell)\b/i.test(item.title)) return null;
  if (lane.id === "fatigues" && (
    /\b(?:golf|chino|dress pants|slacks|five[- ]pocket|5[- ]pocket)\b/i.test(item.title)
    || !/\b(?:og[- ]?107|m[- ]?65|bdu|fatigues?(?![- ]green)|military|army|surplus|combat|field (?:pants|trousers))\b/i.test(item.title)
  )) return null;
  const quality = vintageSignals(item);
  if (quality.build < 0) return null;
  const price = item.priceCents + (item.shippingCents ?? 0);
  const cap = lane.kind === "pants" ? fit.pantsBudget : fit.shirtBudget;
  if (cap != null && (item.shippingCents == null || price > Math.round(cap * 100))) return null;
  const tall = lane.kind === "shirt" && shirtSizeTokens(item.size ?? item.title).includes("XLT");
  const measured = lane.kind === "pants" && (item.sizeBasis === "measured" || reportedPantsFit(item.title));
  const categoryClue = lane.id === "chambray" && /\bchambray\b/i.test(item.title)
    || lane.id === "fatigues" && /\b(?:og[- ]?107|m[- ]?65|u\.?s\.? (?:army|military)|sateen|surplus)\b/i.test(item.title);
  const rank = (measured ? 8 : 0) + (item.shippingCents == null ? 0 : 6) + (categoryClue ? 12 : 0)
    + (lane.evidencePattern.test(item.title) ? 3 : 0) + quality.build * 5 + quality.period * 4 + quality.originBoost;
  return { item, rank, tall, later: quality.period < 0, price };
}
