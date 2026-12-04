import { classifyGarment, scoreListing } from "./listing-model";
import { departmentMatch, fitPriority, matchesScoutFit, pantsSizeTokens, shirtSizeTokens, sizeMatch, type CatalogProfile, type ScoutPreferences } from "./preferences";
import { scoutDatabase } from "./owner-access";
import { isSturdyShopGarment, searchEtsy, searchVintageShop, shopSize, type LiveListing, type SourceResult } from "./inventory-sources";
import { isDenimPants } from "./denim-search";
import { isVintageShop, vintageShops } from "./marketplace-directory";
import { vintageSignals } from "./vintage-signals";
import { matchLook, type LookHunt, type LookProfile } from "./look-search";
import { isQualityCasualTop } from "./casual-tops";
import { hasModernTourProductionClaim, isPeriodTourShirt } from "@/lib/seams/tour-shirts";
import { originSearchLanes } from "./garment-origins";
import { browningReference, sleeveBudgetCents, sleeveSearchQueries } from "./sleeve-search";
import { garmentSearchMatch, garmentSizeQueries, garmentSearches } from "./garment-searches";
import type { WardrobeHunt } from "@/lib/seams/wardrobe";

const day = 86_400_000;
const ebay = "https://api.ebay.com";
const excluded = /\b(?:reproduction|replica|vintage[- ]style|print.on.demand|dry rot|sewing pattern|digital download|graphic tee|t-?shirt)\b/i;
const workwearTypes = ["shirt", "pants"] as const;
const womenTypes = [...workwearTypes, "outerwear", "dress", "skirt"] as const;
const garmentTypes = (preferences: ScoutPreferences) => preferences.department === "women" ? womenTypes : workwearTypes;

type SearchResult = {
  searchedAt: string;
  keywords: string;
  hunt?: LookHunt;
  status: "ok" | "partial" | "unavailable" | "unconfigured";
  listings: LiveListing[];
  coverage?: { source: string; status: SourceResult["status"] }[];
};

type EbayMoney = { value?: string; currency?: string };
type EbayItem = {
  itemId?: string;
  legacyItemId?: string;
  itemWebUrl?: string;
  itemCreationDate?: string;
  itemOriginDate?: string;
  itemEndDate?: string;
  title?: string;
  image?: { imageUrl?: string };
  additionalImages?: { imageUrl?: string }[];
  price?: EbayMoney;
  currentBidPrice?: EbayMoney;
  buyingOptions?: string[];
  shippingOptions?: { shippingCost?: EbayMoney }[];
  condition?: string;
  seller?: { username?: string };
  shortDescription?: string;
  description?: string;
  conditionDescription?: string;
  localizedAspects?: { name?: string; value?: string }[];
  estimatedAvailabilities?: { estimatedAvailabilityStatus?: string }[];
};

let tokenCache: { value: string; expires: number } | undefined;

async function ebayToken(client: string, secret: string) {
  if (tokenCache && tokenCache.expires > Date.now()) return tokenCache.value;
  const response = await fetch(`${ebay}/identity/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${client}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: `${ebay}/oauth/api_scope` }),
    cache: "no-store",
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error(`eBay OAuth status ${response.status}`);
  const { access_token, expires_in } = await response.json() as { access_token?: string; expires_in?: number };
  if (!access_token) throw new Error("eBay did not return an access token");
  tokenCache = { value: access_token, expires: Date.now() + Math.max(0, (expires_in ?? 0) - 60) * 1000 };
  return access_token;
}

function buildQueries(preferences: ScoutPreferences, keywords: string, hunt?: LookHunt) {
  const department = { any: "", men: "mens", women: "womens", unisex: "unisex" }[preferences.department];
  const sizeTerms = (sizes: string[]) => {
    const aliases = sizes.flatMap((size) => size === "XLT" ? ["XLT", "TXL", '"XL Tall"'] : size === "2XL" ? ["2XL", "XXL"] : [size]);
    return aliases.length > 1 ? `(${aliases.join(",")})` : aliases[0] ?? "";
  };
  const shirt = sizeTerms(preferences.shirtSizes);
  const pants = sizeTerms(preferences.pantsSizes);
  const customKind = classifyGarment({ title: keywords });
  const womenswear = preferences.department === "women";
  const sizesFor = (kind: string) => kind === "pants" || kind === "skirt" ? pants : shirt;
  const lanes = hunt ? hunt.queries.map((query) => [hunt.kind === "shirt" ? shirt : pants, query]) : keywords
    ? (customKind !== "unknown" ? [[sizesFor(customKind), keywords]] : [[shirt, `${keywords} shirt`], [pants, `${keywords} pants`], ...(womenswear ? [[shirt, `${keywords} dress`], [pants, `${keywords} skirt`], [shirt, `${keywords} jacket`]] : [])])
    : womenswear ? [
      [shirt, "cotton chambray pearl snap shirt"], [shirt, "Pendleton wool plaid shirt"], [shirt, "cotton embroidered blouse"],
      [shirt, "wool cardigan 1990s"], [shirt, "chore canvas jacket"], [shirt, "denim trucker jacket 1990s"],
      [pants, "high rise straight denim jeans"], [pants, "double knee canvas carpenter pants"], [pants, "wool pleated trousers"],
      [shirt, "(Laura Ashley,Pendleton,Eddie Bauer) cotton button front dress"], [shirt, "cotton denim shirt dress 1990s"],
      [pants, "wool tartan skirt 1990s"], [pants, "cotton denim midi skirt"],
    ]
    : [
      [shirt, "cotton work shirt"], [shirt, "chamois shirt"], [shirt, "flannel lined shirt jacket"], [shirt, "wool work shirt"],
      [shirt, "chambray work shirt"], [shirt, '("Big Mac","Big Yank",Fieldmaster,Hercules) shirt'],
      [shirt, '("union made","made in usa",ACTWU) work shirt'],
      [pants, "canvas carpenter pants"], [pants, "straight denim jeans"], [pants, "wool trousers"],
      [pants, "(Carhartt,Dickies,Wrangler) double knee work pants"], [pants, "(Ben Davis,Red Kap,Big Smith) work pants"],
      [pants, '("Key Imperial","Round House","Stan Ray") pants'], [pants, '("OG-107","cotton sateen") fatigue pants'],
      [pants, '("union made","made in usa",ACTWU) work pants'], [pants, '(1980s,1990s,80s,90s) jeans'],
    ];
  const sized = Array.from(new Set(lanes.map(([sizes, garment]) => [department, sizes, garment].filter(Boolean).join(" "))));
  // Some sellers leave size out of the title. Probe a bounded set and admit only saved-size matches.
  const broader = hunt ? [] : keywords
    ? lanes.filter(([sizes]) => Boolean(sizes)).map(([, garment]) => garment)
    : [...(shirt ? ["cotton canvas button up work shirt", "denim flannel lined shirt jacket"] : []),
      ...(pants ? ["double knee duck canvas work pants"] : [])];
  return [
    ...sized.map((q) => ({ q, verifySize: false })),
    ...Array.from(new Set(broader.map((phrase) => [department, phrase].filter(Boolean).join(" "))))
      .filter((q) => !sized.includes(q)).map((q) => ({ q, verifySize: true })),
  ];
}

function moneyCents(price?: EbayMoney) {
  if (!price?.value || price.currency !== "USD") return null;
  const value = Number(price.value);
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : null;
}

function ebayGallery(item: EbayItem) {
  return (item.additionalImages ?? []).flatMap(({ imageUrl }) => imageUrl && /^https:\/\/(?:[\w-]+\.)*ebayimg\.com\//i.test(imageUrl) ? [imageUrl] : []).slice(0, 7);
}

function mapItem(item: EbayItem, now: number): LiveListing | null {
  const listedAt = item.itemOriginDate ?? item.itemCreationDate;
  if (item.itemEndDate && Date.parse(item.itemEndDate) <= now) return null;
  const url = item.itemWebUrl?.match(/^https:\/\/(?:www\.)?ebay\.com\/itm\/(?:[^/?#]+\/)?(\d+)(?:[/?#]|$)/i);
  const id = item.legacyItemId ?? url?.[1];
  const imageUrl = item.image?.imageUrl;
  if (!url || id !== url[1] || !imageUrl || !/^https:\/\/(?:[\w-]+\.)*ebayimg\.com\//i.test(imageUrl) || !item.title) return null;
  const description = item.shortDescription?.replace(/<[^>]*>/g, " ").slice(0, 1000);
  const manufactureOrigin = item.localizedAspects?.find(({ name }) => /^(?:country (?:of origin|of manufacture)|country\/region of manufacture)$/i.test(name ?? ""))?.value?.trim().slice(0, 80);
  const garment = classifyGarment({ title: item.title });
  const sizes = (garment === "pants" ? pantsSizeTokens : shirtSizeTokens)(item.title.replace(/\b(?:[a-z]\.){2,}|\b[LS]\/[LS]\b/gi, ""));
  const fit = garment === "pants" ? shopSize(item.title, description ?? "", "", "pants") : {};
  const auction = item.buyingOptions?.includes("AUCTION") && !item.buyingOptions.includes("FIXED_PRICE");
  return {
    source: "ebay", externalId: id, title: item.title, imageUrl, imageUrls: ebayGallery(item), listedAt: listedAt && Number.isFinite(Date.parse(listedAt)) ? listedAt : new Date(now).toISOString(), endsAt: item.itemEndDate,
    url: `https://www.ebay.com/itm/${id}`, description, manufactureOrigin, condition: item.condition, size: fit.size ?? (sizes.join(" / ") || undefined), sizeBasis: fit.sizeBasis,
    priceCents: moneyCents(auction ? item.currentBidPrice ?? item.price : item.price ?? item.currentBidPrice),
    priceKind: auction || (!item.price && item.currentBidPrice) ? "bid" : undefined,
    shippingCents: moneyCents(item.shippingOptions?.[0]?.shippingCost),
  };
}

const goodwillSellers = [
  "goodwillscwi", "goodwillgoodskills", "seattlegoodwill", "goodwill_north_central_texas",
  "rappahannockgoodwill", "goodwillsocalshop", "goodwill_colorado_collectables",
];

const seamsBrandQueries = [
  '"Arizona" (denim,jeans,shirt,jacket)',
  '(USN,"US Navy") (denim,utility,wool,shirt,pants)',
  '("Bernard Altmann","Bemidji","Faribault") (wool,shirt,sweater,jacket,pants)',
  '(Sears,Roebucks,"Saddle King",Pointer) (denim,canvas,work,shirt,jacket,jeans,pants)',
  '(Jordache,"Liz Claiborne") (denim,wool,jeans,trousers,shirt,jacket,skirt,dress)',
  '("Johnson Woolen Mills","Johnson Woolens") (wool,mackinaw,shirt,coat,pants)',
  '("Chippewa Woolen Mill","Chippewa Woolen Mills","Chippewa Woolens") (wool,coat,jacket,pants)',
  '(Duxbak,Drybak,"Kamp-it") (canvas,duck,wool,hunting,shirt,jacket,coat,pants)',
  '("Hirsch-Weis","Hirsch Weis","White Stag") (wool,canvas,ski,anorak,jacket,coat,pants)',
  '("Bradley Knitting",Jersild,Dehen) (wool,sweater,cardigan,knit,letterman,varsity,jacket)',
];

const catalogBrandAliases = ["Big Mac", "Big Yank", "Five Brother", "Fieldmaster", "King Louie", "OshKosh", "Woolrich", "Pendleton", "L.L.Bean", "AmeriCo", "Ralph Lauren", "Eddie Bauer", "Laura Ashley", "Orvis", "Filson", "Carhartt", "Wrangler", "Levi’s", "Lee", "Dickies", "Round House", "Big Smith", "Key Imperial", "Red Kap", "Columbia", "Talbots", "Evan Picone", "London Fog", "Jantzen", "Lands’ End", "Maverick"];

export async function searchSeamsGarment(id: string, fit: ScoutPreferences) {
  const lane = garmentSearches.find((entry) => entry.id === id);
  const client = process.env.EBAY_CLIENT_ID;
  const secret = process.env.EBAY_CLIENT_SECRET;
  if (!lane || !client || !secret) return { runs: 0, totalRuns: 0, listings: [] as LiveListing[] };
  const token = await ebayToken(client, secret);
  const now = Date.now();
  const headers = { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" };
  const sizes = lane.kind === "pants" ? fit.pantsSizes : fit.shirtSizes;
  const queries = garmentSizeQueries(lane, sizes);
  const cap = lane.kind === "pants" ? fit.pantsBudget : fit.shirtBudget;
  const filter = ["conditions:{USED}", "deliveryCountry:US", "buyingOptions:{FIXED_PRICE}", "searchInDescription:true",
    ...(cap != null ? [`price:[0..${cap}]`, "priceCurrency:USD"] : [])].join(",");
  const results = await Promise.allSettled(queries.map(async (q) => {
    const params = new URLSearchParams({ q, filter, limit: "80" });
    // Surplus sellers also list actual utility trousers under collectibles.
    if (lane.id !== "fatigues") params.set("category_ids", lane.category);
    const response = await fetch(`${ebay}/buy/browse/v1/item_summary/search?${params}`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(6500) });
    if (!response.ok) throw new Error(`eBay category status ${response.status}`);
    return ((await response.json()) as { itemSummaries?: EbayItem[] }).itemSummaries ?? [];
  }));
  const candidates = new Map<string, LiveListing>();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const candidate of result.value) {
      const item = mapItem(candidate, now);
      if (item && !candidates.has(item.externalId)) candidates.set(item.externalId, item);
    }
  }
  const inspections = Array.from(candidates.values()).filter((item) => lane.garmentPattern.test(item.title))
    .map((item) => ({ item, fit: sizeMatch({ ...item, garmentKind: lane.kind }, fit), match: garmentSearchMatch(lane, item, fit) }))
    .sort((a, b) => Number(b.fit) - Number(a.fit) || Number(Boolean(b.match?.tall)) - Number(Boolean(a.match?.tall))
      || (b.match?.rank ?? 0) - (a.match?.rank ?? 0));
  const knownFit = inspections.filter((entry) => entry.fit).slice(0, 19);
  const unknownFit = inspections.filter(({ item, fit: known }) => !known && !item.size).slice(0, 6);
  await Promise.allSettled([...knownFit, ...unknownFit].map(async ({ item }) => {
    const params = new URLSearchParams({ legacy_item_id: item.externalId });
    const response = await fetch(`${ebay}/buy/browse/v1/item/get_item_by_legacy_id?${params}`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(4000) });
    if (response.status === 404 || response.status === 410) candidates.delete(item.externalId);
    if (!response.ok) return;
    const detail = await response.json() as EbayItem;
    const availability = detail.estimatedAvailabilities?.map(({ estimatedAvailabilityStatus }) => estimatedAvailabilityStatus);
    if ((detail.itemEndDate && Date.parse(detail.itemEndDate) <= now)
      || availability?.length && availability.every((status) => status === "OUT_OF_STOCK")) {
      candidates.delete(item.externalId);
      return;
    }
    const richer = mapItem(detail, now);
    const aspect = (pattern: RegExp) => detail.localizedAspects?.find(({ name }) => pattern.test(name ?? ""))?.value?.trim();
    const tagged = aspect(/^size$/i);
    const waist = aspect(/^waist size$/i)?.match(/^\d{2}(?=\D|$)/)?.[0];
    const inseam = aspect(/^inseam$/i)?.match(/^\d{2}(?=\D|$)/)?.[0];
    const tall = shirtSizeTokens(item.title).includes("XLT") && tagged && shirtSizeTokens(tagged).includes("XL");
    const description = [richer?.description, detail.conditionDescription, aspect(/^material$/i),
      detail.description?.slice(0, 5000)].filter(Boolean).join("\n").replace(/<[^>]*>/g, " ").slice(0, 2600);
    const dimensions = lane.kind === "pants" ? shopSize(item.title, description, waist && inseam ? `${waist}x${inseam}` : "", "pants") : undefined;
    candidates.set(item.externalId, { ...item, ...richer, description: description || item.description,
      size: dimensions?.size ?? (lane.kind === "shirt" ? (tall ? "XLT" : tagged) : undefined) ?? richer?.size ?? item.size,
      sizeBasis: dimensions?.sizeBasis ?? (lane.kind === "shirt" && tagged ? "seller-fit" : item.sizeBasis),
      shippingCents: richer?.shippingCents ?? item.shippingCents });
  }));
  const listings = Array.from(candidates.values()).flatMap((item) => {
    const match = garmentSearchMatch(lane, item, fit);
    return match ? [match] : [];
  }).sort((a, b) => Number(b.tall) - Number(a.tall) || Number(a.later) - Number(b.later) || b.rank - a.rank || a.price - b.price)
    .slice(0, 120).map(({ item }) => item);
  const runs = results.filter((result) => result.status === "fulfilled").length;
  console.info("Seams garment search", JSON.stringify({ category: id, runs, attempted: queries.length, matches: listings.length }));
  return { runs, totalRuns: queries.length, listings };
}

export async function searchSeamsSleeveShirts() {
  const client = process.env.EBAY_CLIENT_ID;
  const secret = process.env.EBAY_CLIENT_SECRET;
  if (!client || !secret) return { keywordRuns: 0, photoRuns: 0, listings: [] as { item: LiveListing; fromPhoto: boolean }[] };
  const token = await ebayToken(client, secret);
  const now = Date.now();
  const headers = { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" };
  const filter = `conditions:{USED},deliveryCountry:US,buyingOptions:{FIXED_PRICE},price:[0..${sleeveBudgetCents / 100}],priceCurrency:USD`;
  const browse = async (params: URLSearchParams, image?: string) => {
    const method = image ? "search_by_image" : "search";
    const response = await fetch(`${ebay}/buy/browse/v1/item_summary/${method}?${params}`, {
      method: image ? "POST" : "GET",
      headers: image ? { ...headers, "Content-Type": "application/json" } : headers,
      body: image ? JSON.stringify({ image }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(7500),
    });
    if (!response.ok) {
      console.warn("Seams sleeve search failed", method, response.status);
      throw new Error("eBay sleeve search unavailable");
    }
    return ((await response.json()) as { itemSummaries?: EbayItem[] }).itemSummaries ?? [];
  };
  const [keywordResults, photoResults] = await Promise.all([
    Promise.allSettled(sleeveSearchQueries.map(([q, category_ids]) => browse(new URLSearchParams({
      q, category_ids, limit: "65", sort: "price", filter: filter + ",searchInDescription:true",
    })))),
    Promise.allSettled(browningReference.photos.map(async (url) => {
      const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(5000) });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) throw new Error("Reference photo unavailable");
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 3_000_000) throw new Error("Reference photo outside size limit");
      const image = bytes.toString("base64");
      return browse(new URLSearchParams({ category_ids: "1059", filter, limit: "100" }), image);
    })),
  ]);
  const candidates = new Map<string, { item: LiveListing; fromPhoto: boolean }>();
  for (const [results, fromPhoto] of [[keywordResults, false], [photoResults, true]] as const) {
    for (const run of results) {
      if (run.status !== "fulfilled") continue;
      for (const candidate of run.value) {
        const item = mapItem(candidate, now);
        if (!item || item.priceCents == null || item.priceCents >= sleeveBudgetCents) continue;
        const previous = candidates.get(item.externalId);
        if (!previous) candidates.set(item.externalId, { item, fromPhoto });
        else if (fromPhoto) previous.fromPhoto = true;
      }
    }
  }
  const listings = Array.from(candidates.values());
  const sizeClues = /\b(?:TXL|XLT|XL Tall|2XL|XXL)\b/i;
  const patchClues = /\b(?:elbows?|forearms?|reinforced|suede|leather|browning)\b/i;
  const inspect = listings.filter(({ item, fromPhoto }) => patchClues.test(item.title) || (fromPhoto && sizeClues.test(item.title)))
    .sort((a, b) => Number(sizeClues.test(b.item.title)) - Number(sizeClues.test(a.item.title))
      || Number(patchClues.test(b.item.title)) - Number(patchClues.test(a.item.title))).slice(0, 32);
  await Promise.allSettled(inspect.map(async (entry) => {
    const params = new URLSearchParams({ legacy_item_id: entry.item.externalId });
    const response = await fetch(`${ebay}/buy/browse/v1/item/get_item_by_legacy_id?${params}`, {
      headers, cache: "no-store", signal: AbortSignal.timeout(4000),
    });
    if (response.status === 404) candidates.delete(entry.item.externalId);
    if (!response.ok) return;
    const detail = await response.json() as EbayItem;
    const availability = detail.estimatedAvailabilities?.map(({ estimatedAvailabilityStatus }) => estimatedAvailabilityStatus);
    if ((detail.itemEndDate && Date.parse(detail.itemEndDate) <= now)
      || availability?.length && availability.every((status) => status === "OUT_OF_STOCK")) {
      candidates.delete(entry.item.externalId);
      return;
    }
    const richer = mapItem(detail, now);
    const tagged = detail.localizedAspects?.find(({ name }) => /^size$/i.test(name ?? ""))?.value;
    const tall = shirtSizeTokens(entry.item.title).includes("XLT") && tagged && shirtSizeTokens(tagged).includes("XL");
    const size = tall ? "XLT" : tagged || richer?.size || entry.item.size;
    const material = detail.localizedAspects?.find(({ name }) => /^material$/i.test(name ?? ""))?.value;
    const sellerNotes = [richer?.description, detail.conditionDescription, detail.description?.slice(0, 6000), material]
      .filter(Boolean).join("\n").replace(/<[^>]*>/g, " ").replace(/[ \t]+/g, " ").slice(0, 3200);
    entry.item = { ...entry.item, ...richer, size,
      sizeBasis: tagged ? "seller-fit" : entry.item.sizeBasis, description: sellerNotes || entry.item.description,
      shippingCents: richer?.shippingCents ?? entry.item.shippingCents };
  }));
  const keywordRuns = keywordResults.filter(({ status }) => status === "fulfilled").length;
  const photoRuns = photoResults.filter(({ status }) => status === "fulfilled").length;
  console.info("Seams sleeve search", JSON.stringify({ keywordRuns, photoRuns, raw: candidates.size,
    photoCandidates: Array.from(candidates.values()).filter(({ fromPhoto }) => fromPhoto).length }));
  return { keywordRuns, photoRuns, listings: Array.from(candidates.values()) };
}

export async function searchSeamsEbayWardrobe(hunt: WardrobeHunt, photo: Promise<string>, approvedIds: string[], now: number) {
  const client = process.env.EBAY_CLIENT_ID;
  const secret = process.env.EBAY_CLIENT_SECRET;
  if (!client || !secret) return { keywordRuns: 0, photoRuns: 0, listings: [] as LiveListing[] };
  const token = await ebayToken(client, secret);
  const headers = { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" };
  const params = { category_ids: hunt.category, filter: "deliveryCountry:US,buyingOptions:{FIXED_PRICE}", limit: "50" };
  const browse = async (q?: string, image?: string) => {
    const search = new URLSearchParams(q ? { ...params, q } : params);
    const result = await fetch(`${ebay}/buy/browse/v1/item_summary/${image ? "search_by_image" : "search"}?${search}`, {
      method: image ? "POST" : "GET", headers: image ? { ...headers, "Content-Type": "application/json" } : headers,
      body: image ? JSON.stringify({ image }) : undefined, cache: "no-store", signal: AbortSignal.timeout(7500),
    });
    if (!result.ok) throw new Error(`eBay wardrobe ${image ? "photo" : "keyword"} search returned ${result.status}`);
    return ((await result.json()) as { itemSummaries?: EbayItem[] }).itemSummaries ?? [];
  };
  const [keywords, [byPhoto], approved] = await Promise.all([
    Promise.allSettled(hunt.ebay.map((q) => browse(q))),
    Promise.allSettled([photo.then((image) => browse(undefined, image))]),
    Promise.allSettled(approvedIds.filter((id) => /^\d+$/.test(id)).slice(0, 8).map(async (id) => {
      const params = new URLSearchParams({ legacy_item_id: id });
      const result = await fetch(`${ebay}/buy/browse/v1/item/get_item_by_legacy_id?${params}`, {
        headers, cache: "no-store", signal: AbortSignal.timeout(5000),
      });
      if (!result.ok) return [];
      const item = await result.json() as EbayItem;
      return item.estimatedAvailabilities?.length && item.estimatedAvailabilities.every(({ estimatedAvailabilityStatus }) => estimatedAvailabilityStatus === "OUT_OF_STOCK")
        || item.buyingOptions && !item.buyingOptions.includes("FIXED_PRICE") ? [] : [item];
    })),
  ]);
  const confirmedIds = new Set(approved.flatMap((result) => result.status === "fulfilled"
    ? result.value.map((item) => item.legacyItemId ?? item.itemWebUrl?.match(/\/(\d+)(?:[?#]|$)/)?.[1]) : []));
  if (byPhoto.status === "rejected") console.warn("Seams wardrobe photo search", hunt.id, String(byPhoto.reason));
  const listings = [...approved, ...keywords, byPhoto].flatMap((result) => result.status === "fulfilled" ? result.value : [])
    .flatMap((raw) => {
      const item = mapItem(raw, now);
      if (!item || item.priceCents == null || (approvedIds.includes(item.externalId) && !confirmedIds.has(item.externalId))) return [];
      return [{ ...item, catalogCheckedAt: new Date(now).toISOString() }];
    });
  return { keywordRuns: keywords.filter((run) => run.status === "fulfilled").length, photoRuns: Number(byPhoto.status === "fulfilled"), listings };
}

export async function searchSeamsEbayBrands(department: "men" | "women", shopListings: readonly LiveListing[]): Promise<SourceResult> {
  const client = process.env.EBAY_CLIENT_ID;
  const secret = process.env.EBAY_CLIENT_SECRET;
  if (!client || !secret) return { status: "needs-access", listings: [] };
  const token = await ebayToken(client, secret);
  const now = Date.now();
  const titles = shopListings.map((item) => item.title.toLowerCase().replace(/[’‘]/g, "'"));
  const observed = catalogBrandAliases.filter((brand) => {
    const escaped = brand.toLowerCase().replace(/[’‘]/g, "'").replace(/[.]/g, "\\.");
    return titles.some((title) => new RegExp(`\\b${escaped}\\b`, "i").test(title));
  });
  const observedQueries = [];
  for (let index = 0; index < observed.length; index += 5) {
    observedQueries.push(`(${observed.slice(index, index + 5).map((brand) => `"${brand}"`).join(",")}) (wool,cotton,denim,canvas,leather,flannel)`);
  }
  const clothingCategory = department === "men" ? "1059" : "15724";
  const teeCategory = department === "men" ? "15687" : "53159";
  const lanes: { q: string; category: string; casual: boolean; origin?: string; denim?: boolean }[] = [
    ...[...seamsBrandQueries, ...observedQueries].map((q) => ({ q, category: clothingCategory, casual: false })),
    ...(department === "men" ? [
      '(straight,relaxed,bootcut) (jeans,denim)',
      "(Levi's,Levis,Wrangler,Lee) (501,505,550,13MWZ,936,200,Riders)",
      '(Sears,Roebucks,"Saddle King",Pointer,Arizona,Rustler) (jeans,denim)',
      '(38x34,"W38 L34","38W 34L",38x32,40x32,40x34) (jeans,denim)',
    ].map((q) => ({ q, category: "11483", casual: false, denim: true })) : []),
    { q: '(blank,plain,solid,pocket) ("single stitch","made in usa",heavyweight) (tee,"t shirt")', category: teeCategory, casual: true },
    { q: '("crew neck",crewneck) (heavyweight,"100% cotton","single stitch") (tee,"t shirt")', category: teeCategory, casual: true },
    { q: '("v neck","v-neck") (cotton,"single stitch","made in usa",blank) (shirt,tee,"t shirt")', category: teeCategory, casual: true },
    { q: '("v neck","v-neck") ("single stitch","made in usa",80s,90s) (XL,XLT,TXL,"XL Tall",2XL,XXL)', category: teeCategory, casual: true },
    { q: '("crew neck",crewneck) ("single stitch","made in usa",80s,90s) (XL,XLT,TXL,"XL Tall",2XL,XXL)', category: teeCategory, casual: true },
    { q: 'cotton ("v neck","crew neck",crewneck,pocket) (tee,"t shirt")', category: teeCategory, casual: true },
    { q: '(ringer,"pocket tee") ("single stitch","made in usa",1980s,1990s) (tee,"t shirt")', category: teeCategory, casual: true },
    { q: '("Hanes Beefy","Screen Stars","Fruit of the Loom","Russell Athletic",Healthknit) ("single stitch","made in usa") (blank,plain,solid,pocket)', category: teeCategory, casual: true },
    { q: '("v notch","double v","reverse weave",crewneck) (Champion,Russell,Hanes,Jerseys,"Fruit of the Loom") (blank,plain,solid,"made in usa",1980s,1990s) sweatshirt', category: clothingCategory, casual: true },
    ...originSearchLanes(department).map(({ id, q, category }) => ({
      q, category: category === "tee" ? teeCategory : clothingCategory, casual: category === "tee", origin: id,
    })),
  ];
  const searches = await Promise.allSettled(lanes.map(async ({ q, category, origin }) => {
    const params = new URLSearchParams({
      q, category_ids: category, limit: origin ? "30" : "45", ...(origin ? {} : { sort: "newlyListed" }),
      filter: "conditions:{USED},deliveryCountry:US,buyingOptions:{FIXED_PRICE|AUCTION}" + (origin ? ",searchInDescription:true" : ""),
    });
    const response = await fetch(`${ebay}/buy/browse/v1/item_summary/search?${params}`, {
      headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
      cache: "no-store", signal: AbortSignal.timeout(6500),
    });
    if (!response.ok) throw new Error(`Brand catalog eBay search status ${response.status}`);
    return ((await response.json()) as { itemSummaries?: EbayItem[] }).itemSummaries ?? [];
  }));
  const listings = new Map<string, LiveListing>();
  const originMatches = new Map<string, string[]>();
  let completed = 0;
  for (let index = 0; index < searches.length; index++) {
    const result = searches[index];
    const lane = lanes[index];
    if (lane.origin) originMatches.set(lane.origin, []);
    if (result.status !== "fulfilled") continue;
    completed++;
    for (const item of result.value) {
      const listing = mapItem(item, now);
      if (!listing || listing.priceCents == null) continue;
      if (lane.origin) {
        const signals = vintageSignals(listing);
        if (classifyGarment(listing) === "unknown" || signals.build < 0
          || (lane.casual ? !isQualityCasualTop(listing, true) : excluded.test(listing.title))
          || (signals.period <= 0 && signals.build === 0 && !signals.wool && !signals.cotton)) continue;
        originMatches.get(lane.origin)?.push(listing.externalId);
        if (!listings.has(listing.externalId)) listings.set(listing.externalId, { ...listing, originSearch: lane.origin });
        continue;
      }
      if (lane.casual) {
        if (isQualityCasualTop(listing) && classifyGarment(listing) === "shirt") listings.set(listing.externalId, listing);
        continue;
      }
      if (excluded.test(listing.title)) continue;
      const kind = classifyGarment(listing);
      const signals = vintageSignals(listing);
      if (lane.denim && !isDenimPants(listing)) continue;
      if (kind === "unknown" || signals.build < 0 || (signals.period < 0 && !signals.sturdy2000s)
        || (signals.period === 0 && signals.build === 0 && !signals.wool)) continue;
      listings.set(listing.externalId, listing);
    }
  }
  const unavailableIds: string[] = [];
  const newest = Array.from(listings.values()).sort((a, b) => b.listedAt.localeCompare(a.listedAt));
  // Sample across lanes so a high-volume brand can't use the entire detail budget.
  const originCandidates = new Set<string>();
  const matchedLanes = Array.from(originMatches.values());
  for (let round = 0; round < 2; round++) {
    for (const ids of matchedLanes) {
      if (originCandidates.size >= 36) break;
      const id = ids.find((entry) => !originCandidates.has(entry) && !listings.get(entry)?.manufactureOrigin);
      if (id) originCandidates.add(id);
    }
  }
  const detailIds = new Set([...newest.slice(0, 12).map((item) => item.externalId), ...Array.from(originCandidates)]);
  await Promise.allSettled(Array.from(detailIds).map(async (id) => {
    const item = listings.get(id);
    if (!item) return;
    const params = new URLSearchParams({ legacy_item_id: item.externalId });
    const response = await fetch(`${ebay}/buy/browse/v1/item/get_item_by_legacy_id?${params}`, {
      headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
      cache: "no-store", signal: AbortSignal.timeout(3600),
    });
    const details = response.ok ? await response.json() as EbayItem : null;
    const statuses = details?.estimatedAvailabilities?.map((entry) => entry.estimatedAvailabilityStatus);
    if (response.status === 404 || (details?.itemEndDate && Date.parse(details.itemEndDate) <= now)
      || (statuses?.length && statuses.every((status) => status === "OUT_OF_STOCK"))) {
      listings.delete(item.externalId);
      unavailableIds.push(item.externalId);
    } else if (details && (item.originSearch || originCandidates.has(id))) {
      const richer = mapItem(details, now);
      const listingYear = details.localizedAspects?.find(({ name }) => /^year manufactured$/i.test(name ?? ""))?.value;
      const year = /^\d{4}$/.test(listingYear ?? "") ? `Year manufactured: ${listingYear}` : "";
      listings.set(id, { ...item, manufactureOrigin: richer?.manufactureOrigin ?? item.manufactureOrigin,
        imageUrls: richer?.imageUrls?.length ? richer.imageUrls : item.imageUrls,
        description: [richer?.description ?? item.description, year].filter(Boolean).join("\n") || undefined });
    }
  }));
  const originRun = lanes.flatMap((lane, index) => {
    if (!lane.origin) return [];
    const result = searches[index];
    const matched = new Set(originMatches.get(lane.origin)?.filter((id) => listings.has(id))).size;
    return [[lane.origin, result.status === "fulfilled" ? matched : String(result.reason).slice(0, 80)]];
  });
  const additional = Array.from(listings.values()).filter((item) => item.originSearch);
  console.info("Seams eBay origin searches", JSON.stringify({ department, additional: additional.length,
    withoutVintageInTitle: additional.filter((item) => !/\bvintage\b/i.test(item.title)).length, lanes: originRun }));
  return { status: completed === searches.length ? "searched" : completed ? "partial" : "unavailable",
    listings: newest.flatMap((item) => {
      const current = listings.get(item.externalId);
      return current ? [current] : [];
    }), unavailableIds };
}

export async function searchSeamsEbayTourShirts(): Promise<SourceResult> {
  const client = process.env.EBAY_CLIENT_ID;
  const secret = process.env.EBAY_CLIENT_SECRET;
  if (!client || !secret) return { status: "needs-access", listings: [] };
  const token = await ebayToken(client, secret);
  const now = Date.now();
  const lanes = [
    '(1980s,80s,1987,1988,1989) (concert,"world tour","tour shirt") (tee,"t shirt")',
    '(1990s,90s,1991,1992,1993,1994,1995,1996,1997,1998,1999) (concert,"world tour","tour shirt") (tee,"t shirt")',
    '(nirvana,metallica,"rolling stones","grateful dead",aerosmith,queen,ACDC) (concert,"world tour") "single stitch"',
    '(1980s,1990s,80s,90s) (concert,"world tour",festival) (tee,"t shirt")',
  ];
  const outcomes = await Promise.allSettled(lanes.map(async (q, index) => {
    const params = new URLSearchParams({
      q, category_ids: index === lanes.length - 1 ? "53159" : "15687", limit: "55", sort: "newlyListed",
      filter: "conditions:{USED},deliveryCountry:US,buyingOptions:{FIXED_PRICE|AUCTION}",
    });
    const response = await fetch(`${ebay}/buy/browse/v1/item_summary/search?${params}`, {
      headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
      cache: "no-store", signal: AbortSignal.timeout(6500),
    });
    if (!response.ok) throw new Error("eBay tour search failed");
    return ((await response.json()) as { itemSummaries?: EbayItem[] }).itemSummaries ?? [];
  }));
  const available = outcomes.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  const listings = new Map<string, LiveListing>();
  const reviewOrigins = new Set<string>();
  for (const candidate of available.flat()) {
    const item = mapItem(candidate, now);
    if (!item || item.priceCents == null || !isPeriodTourShirt(item.title, item.description) || vintageSignals(item).build < 0) continue;
    listings.set(item.externalId, item);
    // This storefront describes its inventory as specializing in modern-made designs.
    if (candidate.seller?.username?.toLowerCase() === "infinitewaresvintage") reviewOrigins.add(item.externalId);
  }
  // Listings can use a tour year in the title and disclose a modern print only in the seller notes.
  const needsOriginCheck = (item: LiveListing) => reviewOrigins.has(item.externalId)
    || /\b(?:aged heavyweight|aged wash|vintage wash|distressed wash|washed relaxed fit|retro)\b/i.test(item.title);
  const candidates = Array.from(listings.values()).sort((a, b) => Number(needsOriginCheck(b)) - Number(needsOriginCheck(a)) || b.listedAt.localeCompare(a.listedAt));
  const unavailableIds: string[] = [];
  const remove = (id: string) => {
    listings.delete(id);
    unavailableIds.push(id);
  };
  // Send bounded detail requests and keep suspicious titles out when seller notes cannot resolve them.
  const detailChecks = candidates.slice(0, 20).map(async (item) => {
    const params = new URLSearchParams({ legacy_item_id: item.externalId });
    const response = await fetch(`${ebay}/buy/browse/v1/item/get_item_by_legacy_id?${params}`, {
      headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
      cache: "no-store", signal: AbortSignal.timeout(4500),
    });
    if (response.status === 404) return remove(item.externalId);
    if (!response.ok) return needsOriginCheck(item) ? remove(item.externalId) : undefined;
    const details = await response.json() as EbayItem;
    const notes = [details.conditionDescription, details.shortDescription].filter(Boolean).join(" ").replace(/<[^>]*>/g, " ");
    const fullDescription = details.description?.slice(0, 16_000).replace(/<[^>]*>/g, " ") ?? "";
    const statuses = details.estimatedAvailabilities?.map((entry) => entry.estimatedAvailabilityStatus);
    if (!isPeriodTourShirt(item.title, notes) || hasModernTourProductionClaim(fullDescription) || (details.itemEndDate && Date.parse(details.itemEndDate) <= now)
      || (statuses?.length && statuses.every((status) => status === "OUT_OF_STOCK"))) return remove(item.externalId);
    if (needsOriginCheck(item) && !/\b(?:original (?:print|tour|concert)|single[- ]stitch|printed in 19[89]\d)\b/i.test(`${item.title} ${notes}`)) remove(item.externalId);
  });
  const checked = await Promise.allSettled(detailChecks);
  candidates.forEach((item, index) => {
    if (needsOriginCheck(item) && (!checked[index] || checked[index].status === "rejected")) remove(item.externalId);
  });
  return { status: available.length === lanes.length ? "searched" : available.length ? "partial" : "unavailable",
    listings: Array.from(listings.values()), unavailableIds };
}

export async function searchGoodwillEbay(department: "any" | "men" | "women", zip?: string): Promise<SourceResult> {
  const client = process.env.EBAY_CLIENT_ID;
  const secret = process.env.EBAY_CLIENT_SECRET;
  if (!client || !secret) return { status: "needs-access", listings: [] };
  const token = await ebayToken(client, secret);
  const now = Date.now();
  const categories = department === "men" ? ["1059"] : department === "women" ? ["15724"] : ["1059", "15724"];
  const fulfillment = zip
    ? ["deliveryOptions:{SELLER_ARRANGED_LOCAL_PICKUP}", "pickupCountry:US", `pickupPostalCode:${zip}`, "pickupRadius:50", "pickupRadiusUnit:mi"]
    : ["deliveryCountry:US"];
  const lanes = zip ? ["(denim,wool,canvas,cotton,flannel,chamois,workwear,corduroy)"] : ["(denim,canvas,workwear,chore,carpenter)", "(wool,chamois,flannel,corduroy,chambray)", "(cotton,twill,sateen,leather)"];
  const queries = categories.flatMap((category) => [
    ...lanes.map((q) => ({ category, q })),
    ...(zip ? [] : ["(carpenter,canvas,duck,workwear,dungarees)", '(Carhartt,Dickies,Wrangler,"double knee",fatigue)'].map((q) => ({
      category: category === "1059" ? "57989" : "63863", q,
    }))),
  ]);
  const response = await Promise.allSettled(queries.map(async ({ category, q }) => {
    const params = new URLSearchParams({
      q, category_ids: category, limit: zip ? "40" : "100",
      filter: ["conditions:{USED}", `sellers:{${goodwillSellers.join("|")}}`, ...fulfillment].join(","),
    });
    const page = await fetch(`${ebay}/buy/browse/v1/item_summary/search?${params}`, {
      headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
      cache: "no-store", signal: AbortSignal.timeout(7500),
    });
    if (!page.ok) throw new Error(`Goodwill eBay search status ${page.status}`);
    return ((await page.json()) as { itemSummaries?: EbayItem[] }).itemSummaries ?? [];
  }));

  const listings = new Map<string, LiveListing>();
  let completed = 0;
  for (const result of response) {
    if (result.status !== "fulfilled") continue;
    completed++;
    for (const item of result.value) {
      const seller = item.seller?.username?.toLowerCase();
      if (!seller || !goodwillSellers.includes(seller) || (!zip && !item.shippingOptions?.length)) continue;
      if (!zip && /\b(?:local )?pick[- ]?up only\b/i.test(item.title ?? "")) continue;
      const listing = mapItem(item, now);
      if (!listing || listing.priceCents == null || excluded.test(listing.title)) continue;
      const kind = classifyGarment(listing);
      if (kind === "unknown") continue;
      const signals = vintageSignals(listing);
      const sturdyPants = kind === "pants" && isSturdyShopGarment(listing.title, listing.description ?? "", kind);
      if (signals.build < 0 || (signals.build === 0 && signals.period <= 0 && !sturdyPants)) continue;
      listings.set(listing.externalId, { ...listing, seller: "Goodwill on eBay", shippingCents: zip ? null : listing.shippingCents, pickupAvailable: Boolean(zip) });
    }
  }
  return { status: completed === response.length ? "searched" : completed ? "partial" : "unavailable", listings: Array.from(listings.values()) };
}

async function searchEbay(preferences: ScoutPreferences, keywords: string, { now }: { now: number }, hunt?: LookHunt): Promise<SourceResult> {
  const client = process.env.EBAY_CLIENT_ID;
  const secret = process.env.EBAY_CLIENT_SECRET;
  if (!client || !secret) return { status: "needs-access", listings: [] };
  const token = await ebayToken(client, secret);
  const queries = buildQueries(preferences, keywords, hunt);
  const settled = await Promise.allSettled(queries.map(async ({ q, verifySize }) => {
    const fetchPage = async (offset: number) => {
      const params = new URLSearchParams({
        q, limit: verifySize ? "30" : "100", offset: String(offset),
        filter: [
          "conditions:{USED}",
          `buyingOptions:{${hunt ? "FIXED_PRICE" : "FIXED_PRICE|AUCTION"}}`,
          classifyGarment({ title: q }) === "pants" && preferences.pantsBudget != null
            ? `price:[0..${preferences.pantsBudget}],priceCurrency:USD` : "",
        ].filter(Boolean).join(","),
      });
      const response = await fetch(`${ebay}/buy/browse/v1/item_summary/search?${params}`, {
        headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
        cache: "no-store", signal: AbortSignal.timeout(offset === 0 ? 7000 : 4000),
      });
      if (!response.ok) throw new Error(`eBay search status ${response.status}`);
      return response.json() as Promise<{ itemSummaries?: EbayItem[]; next?: string }>;
    };
    const first = await fetchPage(0);
    const second = first.next && !verifySize ? await fetchPage(100).catch(() => null) : undefined;
    const third = !hunt && second?.next ? await fetchPage(200).catch(() => null) : undefined;
    const hits = [...(first.itemSummaries ?? []), ...(second?.itemSummaries ?? []), ...(third?.itemSummaries ?? [])].flatMap((item) => {
      const listing = mapItem(item, now);
      return listing ? [{ listing, itemId: item.itemId, verifySize }] : [];
    });
    return { hits, partial: second === null || third === null };
  }));
  const hits = new Map<string, { listing: LiveListing; itemId?: string; verifySize: boolean }>();
  let succeeded = 0;
  let incomplete = false;
  for (const outcome of settled) {
    if (outcome.status !== "fulfilled") continue;
    succeeded++;
    incomplete ||= outcome.value.partial;
    for (const hit of outcome.value.hits) if (!hits.has(hit.listing.externalId)) hits.set(hit.listing.externalId, hit);
  }
  const candidates = Array.from(hits.values());
  const detailTargets = (hunt ? [hunt.kind] : garmentTypes(preferences)).flatMap((kind) => {
    const rankedHits = candidates
    .filter(({ listing, itemId }) => itemId && !excluded.test(listing.title) && classifyGarment(hunt ? { title: listing.title, size: listing.size } : listing) === kind &&
      withinBudget(listing, kind, preferences))
    .map((hit) => ({ hit, look: hunt ? probeRank(hit.listing, hunt) : 0, ...listingRank(hit.listing, preferences) }))
    .sort((a, b) => b.look - a.look || compareQuality(a, b))
    .map(({ hit }) => hit);
    const matching = rankedHits.filter(({ listing }) => matchesScoutFit({ ...listing, garmentKind: kind }, preferences));
    if (hunt?.profile !== "browning") return [
      ...matching.filter((hit) => !hit.verifySize).slice(0, hunt ? 24 : 10),
      ...rankedHits.filter((hit) => hit.verifySize && (!hit.listing.size || matchesScoutFit({ ...hit.listing, garmentKind: kind }, preferences))).slice(0, 6),
    ];
    const isBrowning = ({ listing }: (typeof rankedHits)[number]) => /\bbrowning\b/i.test(listing.title);
    return [
      ...matching.filter(isBrowning).slice(0, 14),
      ...matching.filter((hit) => !isBrowning(hit)).slice(0, 14),
    ];
  });
  // Details are optional so a slow single-item endpoint cannot stop the catalog.
  await Promise.allSettled(detailTargets.map(async (hit) => {
    const response = await fetch(`${ebay}/buy/browse/v1/item/${encodeURIComponent(hit.itemId!)}`, {
      headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
      cache: "no-store", signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return;
    const detail = await response.json() as EbayItem & { description?: string };
    if (detail.image?.imageUrl && /^https:\/\/(?:[\w-]+\.)*ebayimg\.com\//i.test(detail.image.imageUrl)) {
      hit.listing.imageUrl = detail.image.imageUrl;
    }
    const gallery = ebayGallery(detail);
    if (gallery.length) hit.listing.imageUrls = gallery;
    const facts = detail.localizedAspects ?? [];
    hit.listing.color = facts.find(({ name }) => /^colou?r$/i.test(name ?? ""))?.value?.trim() || undefined;
    if (hunt || hit.verifySize) {
      const size = facts.find(({ name }) => /^size$/i.test(name ?? ""))?.value;
      const kind = hunt?.kind ?? classifyGarment(hit.listing);
      const waist = facts.find(({ name }) => /^waist size$/i.test(name ?? ""))?.value?.match(/^\s*(\d{2}(?:\.\d+)?)(?:\s*(?:in\.?|inches|"))?\s*$/i)?.[1];
      const inseam = facts.find(({ name }) => /^inseam$/i.test(name ?? ""))?.value?.match(/^\s*(\d{2}(?:\.\d+)?)(?:\s*(?:in\.?|inches|"))?\s*$/i)?.[1];
      const sizes = kind === "pants"
        ? waist && inseam ? [`${waist}x${inseam}`] : pantsSizeTokens(size ?? "").filter((value) => value.includes("x"))
        : shirtSizeTokens(size ?? "");
      if (sizes.length) {
        hit.listing.size = sizes.join(" / ");
      }
    }
    const labeled = facts.filter(({ name, value }) => value && /^(?:material|fabric type|decade|year manufactured|country of origin|inseam|chest size|waist size)$/i.test(name ?? ""))
      .map(({ name, value }) => `${name}: ${/^inseam$/i.test(name ?? "") && /^\d{2}(?:\.\d+)?$/.test(value ?? "") ? `${value} in` : value}`);
    const description = detail.description?.replace(/<\/?(?:p|div|li|tr|br)\b[^>]*>/gi, "\n").replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ").replace(/&quot;|&#34;/gi, '"').trim().slice(0, 4200);
    hit.listing.description = [description || hit.listing.description, ...labeled].filter(Boolean).join("\n");
    if (classifyGarment(hit.listing) === "pants") {
      const fit = shopSize(hit.listing.title, description ?? "", "", "pants");
      if (fit.size && (fit.sizeBasis === "measured" || !hit.listing.size)) Object.assign(hit.listing, fit);
    }
  }));
  const listings = candidates.filter(({ listing, verifySize }) => !verifySize ||
    matchesScoutFit({ ...listing, garmentKind: classifyGarment(listing) }, preferences)).map(({ listing }) => listing);
  return { status: succeeded === queries.length && !incomplete ? "searched" : succeeded ? "partial" : "unavailable", listings };
}

function probeRank(listing: LiveListing, hunt: LookHunt) {
  const text = listing.title;
  if (hunt.profile === "browning" && /\bbrowning\b/i.test(text) && !/\bbuck suede\b/i.test(text)) {
    return /\b(?:elbow|leather|suede|patch)\b/i.test(text) ? 150 : 105;
  }
  return matchLook(listing, hunt)?.rank ?? 0;
}

function withinBudget(listing: LiveListing, kind: string, preferences: ScoutPreferences) {
  const budget = kind === "pants" || kind === "skirt" ? preferences.pantsBudget : preferences.shirtBudget;
  return budget == null || listing.priceCents == null || listing.priceCents + (listing.shippingCents ?? 0) <= Math.round(budget * 100);
}

function listingRank(listing: LiveListing, preferences: ScoutPreferences) {
  const signals = vintageSignals(listing);
  return {
    fit: fitPriority({ ...listing, garmentKind: classifyGarment(listing) }, preferences),
    quality: signals.period * 17 + signals.build * 14 + scoreListing(listing, preferences).tasteMatch / 4,
    listing,
  };
}

function compareQuality(a: ReturnType<typeof listingRank>, b: ReturnType<typeof listingRank>) {
  return b.fit - a.fit || b.quality - a.quality || (a.listing.priceCents ?? Infinity) - (b.listing.priceCents ?? Infinity);
}

export async function searchNewListings(preferences: ScoutPreferences, keywords: string, hunt?: LookHunt): Promise<SearchResult> {
  const now = Date.now();
  const window = { now, start: 0 };
  const otherKeywords = hunt ? (hunt.profile === "browning" ? "suede elbow shirt" : hunt.traits.slice(0, 2).join(" ")) : keywords;
  const requests = [
    { source: "ebay", run: searchEbay(preferences, keywords, window, hunt) },
    { source: "etsy", run: searchEtsy(preferences, otherKeywords, window) },
    ...vintageShops.map((shop) => ({ source: shop.source, run: searchVintageShop(shop, preferences, otherKeywords, window) })),
  ];
  const results = await Promise.all(requests.map(async ({ source, run }) => {
    const result = await run.catch((): SourceResult => ({ status: "unavailable", listings: [] }));
    return { source, ...result };
  }));
  const kinds: readonly string[] = garmentTypes(preferences);
  const ranked = results.flatMap(({ listings }) => listings).flatMap((listing) => {
    if (excluded.test(listing.title)) return [];
    const garmentKind = hunt ? classifyGarment({ title: listing.title, size: listing.size }) : classifyGarment(listing);
    const fit = { ...listing, garmentKind };
    if (!kinds.includes(garmentKind) || !departmentMatch(fit, preferences.department)) return [];
    if (preferences.department === "women" && departmentMatch(fit, "women") < 2 && departmentMatch(fit, "unisex") < 2) return [];
    if ((hunt || preferences.matchingOnly || garmentKind === "pants") && !matchesScoutFit(fit, preferences)) return [];
    if (!withinBudget(listing, garmentKind, preferences)) return [];
    if ((garmentKind === "pants" || garmentKind === "skirt") && preferences.pantsBudget != null && listing.priceCents == null) return [];
    if (!hunt && garmentKind === "pants" && !isSturdyShopGarment(listing.title, listing.description ?? "", "pants")) return [];
    if (!hunt && preferences.department === "women") {
      const signals = vintageSignals(listing);
      if (signals.build < 0 || (garmentKind !== "pants" && signals.period <= 0 && signals.build <= 0)) return [];
    }
    const look = hunt ? matchLook(listing, hunt) : undefined;
    if (hunt && (garmentKind !== hunt.kind || !look || listing.priceCents == null)) return [];
    return [{ ...listingRank(listing, preferences), garmentKind, look: look?.rank ?? 0 }];
  }).sort((a, b) => b.look - a.look || compareQuality(a, b));
  const listings = hunt ? ranked.slice(0, 24).map(({ listing }) => listing) : kinds.flatMap((kind) => {
    const candidates = ranked.filter((item) => item.garmentKind === kind);
    const marketplace = candidates.filter(({ listing }) => !isVintageShop(listing.source));
    const represented = results.flatMap(({ source }) => marketplace.filter(({ listing }) => listing.source === source).slice(0, 2));
    const shopListings = vintageShops.flatMap(({ source }) => candidates.filter(({ listing }) => listing.source === source).slice(0, 48));
    const included = new Set([...Array.from(new Set([...represented, ...marketplace])).slice(0, kind === "pants" ? 360 : 120), ...shopListings]);
    return candidates.filter((item) => included.has(item)).map(({ listing }) => listing);
  });
  const succeeded = results.some(({ status }) => status === "searched" || status === "partial");
  const status = succeeded ? (results.some(({ status }) => status === "unavailable" || status === "partial") ? "partial" : "ok") : "unavailable";
  const coverage: NonNullable<SearchResult["coverage"]> = [
    ...results.map(({ source, status }) => ({ source, status })),
    ...["grailed", "mercari", "depop", "poshmark", "vinted", "shopgoodwill", "carharttreworked", "geartrade", "salvationarmy", "wornwear"].map((source) => ({ source, status: "no-feed" as const })),
  ];
  return { searchedAt: new Date(now).toISOString(), keywords, hunt, status, listings, coverage };
}

type SearchScope = LookProfile | "owner" | "daily";
const searchKey = (scope: SearchScope, profile: CatalogProfile) => profile === "women" ? `women:${scope}` : scope;

export async function runAndStoreLiveSearch(preferences: ScoutPreferences, keywords: string, hunt?: LookHunt, profile: CatalogProfile = "owner", daily = false) {
  const result = await searchNewListings(preferences, keywords, hunt);
  if (daily && (!result.listings.length || result.status === "unavailable")) return { count: 0, status: result.status };
  if (daily) {
    const previous = await readLiveSearch(undefined, "daily", profile);
    const key = (item: LiveListing) => `${item.source}:${item.externalId}`;
    const known = new Set(previous?.listings.map(key));
    result.listings.sort((a, b) => Number(known.has(key(a))) - Number(known.has(key(b))));
  }
  const sql = await scoutDatabase();
  await sql`INSERT INTO fieldwear_live_search (profile, settings, searched_at, result)
    VALUES (${searchKey(daily ? "daily" : hunt?.profile ?? "owner", profile)}, ${JSON.stringify(preferences)}::jsonb, ${result.searchedAt}::timestamptz, ${JSON.stringify(result)}::jsonb)
    ON CONFLICT (profile) DO UPDATE SET settings = EXCLUDED.settings, searched_at = EXCLUDED.searched_at, result = EXCLUDED.result
    WHERE fieldwear_live_search.searched_at <= EXCLUDED.searched_at`;
  return { count: result.listings.length, status: result.status };
}

export async function readLiveSearch(preferences?: ScoutPreferences, scope: SearchScope = "owner", profile: CatalogProfile = "owner") {
  const key = searchKey(scope, profile);
  const sql = await scoutDatabase();
  const [row] = preferences
    ? await sql`SELECT result FROM fieldwear_live_search WHERE profile = ${key} AND settings = ${JSON.stringify(preferences)}::jsonb` as { result: SearchResult }[]
    : await sql`SELECT result FROM fieldwear_live_search WHERE profile = ${key}` as { result: SearchResult }[];
  if (!row) return null;
  const now = Date.now();
  const expired = Date.parse(row.result.searchedAt) < now - (scope === "daily" ? day * 2 : day / 4);
  return {
    ...row.result, expired,
    listings: expired ? [] : row.result.listings.filter((item) => !item.endsAt || !(Date.parse(item.endsAt) <= now)),
  };
}
