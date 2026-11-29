import database from "../../database/seams-garment-origins.json";

const normalize = (value: string) => value.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const standalone = (phrase: string) => new RegExp(`\\b(?:${phrase})\\b`);
const originAliases = new Map([
  ["usa", "united states"], ["u s a", "united states"], ["u s", "united states"], ["us", "united states"],
  ["prc", "china"], ["p r c", "china"], ["mainland china", "china"], ["peoples republic of china", "china"],
  ["british hong kong", "hong kong"], ["british crown colony of hong kong", "hong kong"],
  ["macao", "macau"], ["taiwan roc", "taiwan"], ["taiwan r o c", "taiwan"], ["korea", "south korea"],
]);
const normalizeOrigin = (value: string) => {
  const normalized = normalize(value).replace(/^(?:made|assembled|manufactured) in (?:the )?/, "");
  return originAliases.get(normalized) ?? normalized;
};
const origins = database.brands.flatMap(({ evidence }) => evidence.flatMap((entry) => entry.origins.map(normalizeOrigin)));
const originNames = Array.from(new Set(origins.concat(Array.from(originAliases.keys())))).sort((a, b) => b.length - a.length);
const originText = new RegExp(`\\b(?:made in|assembled in|manufactured in|country(?: of origin| of manufacture| region of manufacture)) (?:the )?(${originNames.join("|")})\\b`, "g");
const brands = database.brands.map((brand) => ({
  ...brand,
  namePattern: standalone(brand.aliases.map(normalize).join("|")),
  aliasSpellings: brand.aliases.map((alias) => {
    const spelling = normalize(alias);
    return { alias, pattern: standalone(spelling), compact: spelling.replace(/ /g, "") };
  }),
  evidence: brand.evidence.map((entry) => ({
    ...entry, linePattern: entry.line ? standalone(entry.line) : null, origins: entry.origins.map(normalizeOrigin),
  })),
  later: brand.later.map((entry) => ({ ...entry, linePattern: standalone(entry.line) })),
}));

export const originSearchLanes = (department: "men" | "women") => brands.flatMap((brand) =>
  brand.searches.map((search, index) => ({ ...search, id: `${brand.id}:${index + 1}` }))
    .filter((search) => search.department === "any" || search.department === department));

export function garmentBrandSearchAliases(title: string) {
  const text = normalize(title);
  return brands.flatMap(({ aliasSpellings }) => {
    const matched = new Set(aliasSpellings.filter(({ pattern }) => pattern.test(text)).map(({ compact }) => compact));
    return aliasSpellings.filter(({ compact }) => matched.has(compact)).map(({ alias }) => alias);
  }).join(" ");
}

export function garmentOriginSignal({ title, description, manufactureOrigin }: {
  title: string; description?: string; manufactureOrigin?: string;
}) {
  const text = normalize(title);
  const descriptionText = normalize(description ?? "");
  const claimedOrigins = manufactureOrigin
    ? [normalizeOrigin(manufactureOrigin)]
    : Array.from(`${text} ${descriptionText}`.matchAll(originText), ([, origin]) => normalizeOrigin(origin));
  const matchingBrands = brands.filter(({ namePattern }) => namePattern.test(text));
  const newer = matchingBrands.flatMap((brand) => brand.later).find(({ linePattern }) => linePattern.test(text));
  if (newer) return { boost: 0, later: true, note: newer.note };

  // More than one claimed assembly country is ambiguous without the physical tag.
  if (new Set(claimedOrigins).size !== 1) return { boost: 0, later: false, note: null };
  const [origin] = claimedOrigins;
  for (const basis of ["garment", "production"]) {
    const entry = matchingBrands.flatMap((brand) => brand.evidence)
      .find((evidence) => evidence.basis === basis && evidence.linePattern?.test(text) && evidence.origins.includes(origin));
    if (entry) return { boost: basis === "garment" ? 4 : 2, later: false,
      note: `Seller-reported origin fits a documented production example (${entry.years}). Check the garment tag for its date.` };
  }
  return { boost: 0, later: false, note: null };
}
