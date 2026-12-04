import { classifyGarment, type ListingInput } from "./listing-model";

export const mensDenimSizes = ["38x34", "38x32", "40x32", "40x34"] as const;

export function isDenimPants(item: Pick<ListingInput, "title" | "description">) {
  return classifyGarment(item) === "pants" && /\b(?:jeans?|denim)\b/i.test(item.title);
}

export function denimSearchIntent(query: string) {
  if (!/\bjeans?\b/i.test(query)
    || /\b(?:shirts?|jackets?|vests?|skirts?|dresses|shorts)\b/i.test(query)) return null;
  const department = /\b(?:women(?:[’']?s)?|ladies)\b/i.test(query) ? "women"
    : /\bmen(?:[’']?s)?\b/i.test(query) ? "men" : undefined;
  const terms = query.replace(/\b(?:wo)?men(?:[’']?s)?\b|\bladies\b|\bjeans?\b/gi, " ").trim().replace(/\s+/g, " ");
  return { department, terms } as const;
}
