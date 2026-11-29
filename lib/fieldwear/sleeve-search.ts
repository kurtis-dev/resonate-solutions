import type { LiveListing } from "./inventory-sources";
import { classifyGarment } from "./listing-model";
import { sizeMatch, type ScoutPreferences } from "./preferences";
import { vintageSignals } from "./vintage-signals";

export const sleeveBudgetCents = 3500;
export const browningReference = {
  url: "https://www.mercari.com/us/item/m87772369781/",
  photos: [
    "https://u-mercari-images.mercdn.net/photos/m87772369781_1.jpg?width=768&quality=75",
    "https://u-mercari-images.mercdn.net/photos/m87772369781_4.jpg?width=768&quality=75",
  ],
};
export const sleeveSearchQueries = [
  ['(reinforced,contrast,"two tone") (sleeves,elbows,forearm) (shirt,shacket)', "1059"],
  ['(suede,leather) ("elbow patches",forearm,"reinforced sleeves") (shirt,shacket)', "1059"],
  ['("elbow patch","elbow patches","reinforced arms") (shirt,overshirt) (XLT,TXL,"XL tall",2XL,XXL)', "1059"],
  ['(khaki,tan,brown) (snap,"button front") (field,upland,hunting) shirt (XLT,TXL,2XL,XXL)', "1059"],
  ['(Browning,Orvis,Woolrich,"LL Bean",Cabelas) (elbow,forearm,"two tone") shirt', "1059"],
  ['Browning ("super naturals","super natural") (shirt,shacket) (2XL,XXL,XLT,TXL)', "1059"],
  ['(reinforced,contrast,suede,leather) (elbow,forearm,sleeves) shirt', "177874"],
  ['Browning (shirt,"shirt jacket") (2XL,XXL,XLT,TXL)', "177874"],
] as const;

export function sleeveShirtMatch(item: LiveListing, preferences: ScoutPreferences, fromPhoto: boolean) {
  const text = `${item.title}\n${item.description ?? ""}`;
  const title = item.title;
  if (item.priceCents == null || item.shippingCents == null || item.priceKind === "bid"
    || item.priceCents + item.shippingCents >= sleeveBudgetCents || !item.imageUrl
    || !sizeMatch({ ...item, garmentKind: "shirt" }, preferences)
    || /\b(?:women|youth|kids|boys|girls)(?:['’]s)?\b/i.test(title)
    || /\b(?:short[- ]sleeve|polo|t[- ]?shirt|vest|hoodie|camouflage|camo|costume|reproduction|lot of)\b/i.test(title)) return null;
  const kind = classifyGarment(item);
  if (kind !== "shirt" && !(kind === "outerwear" && /\b(?:shirt|shacket)\b/i.test(title))) return null;
  const quality = vintageSignals(item);
  if (quality.build < 0 || quality.period < 0) return null;
  const panels = /\b(?:(?:elbow|forearm|sleeve)[- ](?:patch(?:es)?|panels?|reinforcement)|(?:reinforced|patched|contrasting|contrast|padded)[- ](?:elbows?|forearms?|sleeves?)|(?:elbow|forearm|sleeve)s? (?:are )?reinforced)\b/i.test(text);
  const field = /\b(?:field|workwear|work shirt|upland|hunting|shooting|super naturals|shirt[ -]jacket|chamois|canvas|cotton twill)\b/i.test(text);
  const shell = quality.cotton || quality.wool || quality.sturdyBlend || /\b(?:canvas|chamois|denim|twill|heavyweight)\b/i.test(text);
  const browning = /\bbrowning\b/i.test(title);
  if (!panels && !(field && (shell || browning) && (fromPhoto || browning))) return null;
  const notes = panels ? (fromPhoto ? "Found by photo. Seller describes elbow, forearm or sleeve reinforcement."
    : "Seller describes elbow, forearm or sleeve reinforcement.")
    : fromPhoto ? "eBay found this similar field shirt by photo. Check the sleeves."
    : "Similar Browning field shirt. Sleeve panels unconfirmed.";
  return { item, panels, notes, rank: (panels ? 25 : 0) + (fromPhoto ? 8 : 0) + (browning ? 6 : 0) + quality.build * 2 + quality.period };
}
