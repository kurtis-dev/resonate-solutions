import type { ListingInput } from "./listing-model";
import { garmentOriginSignal } from "./garment-origins";

const modern = /\b(?:reissue|reproduction|replica|vintage[- ]style|retro[- ]inspired|reprint|repro|lvc|levi'?s vintage clothing|ll bean signature|unite here)\b/i;
const old = /\b(?:pre[- ]?1999|(?:19)?[4-8]0'?s|(?:early|mid)[ -](?:19)?90'?s|(?:year manufactured:|from|dated|made in|circa|c\.)\s*(?:19[4-8]\d|199[0-8])|(?:tag|label)\s+dated\s+(?:0?[1-9]|1[0-2])[/.-](?:19)?(?:[4-8]\d|9[0-8]))\b/i;
const eighties = /\b(?:19)?80'?s\b|(?:^|\b(?:from|made in|manufactured in|dated|circa|year manufactured:)\s+)(?:19)8\d\b/i;
const titledEighties = /^(?:vintage\s+)?198\d\b|\b198\d\s+(?:world\s+)?(?:tour|concert)\b/i;
const sometime90s = /\b(?:19)?90'?s\b/i;
const postNineties = /\b(?:(?:year manufactured:|from|dated|made in|circa)\s*20[0-2]\d|(?:20)?00s|2010s|2020s|y2k)\b/i;
const from2000s = /\b(?:2000[’']?s|early 2000s|(?:from|made in|manufactured in|dated|circa|year manufactured:)\s*200\d)\b|^(?:vintage\s+)?200\d\b/i;
const yearManufactured = /\byear manufactured\s*:\s*((?:19|20)\d{2})\b/gi;
const sellerDateClaim = /\b(?:decade\s*:|from|dated|made in|manufactured in|circa)\s*((?:19)?[89]0'?s|19[89]\d)\b/gi;
const competingEra = /\b(?:19[2-7]0'?s|[2-7]0's|(?:vintage|decade:|from|circa|early|mid|late)\s+[2-7]0s|(?:(?:dated|from|made in|manufactured in|circa|c\.)\s+|^\s*(?:vintage\s+)?)(?:19[2-7]\d)|(?:tag|label)\s+dated\s+(?:0?[1-9]|1[0-2])[/.-](?:19)?[2-7]\d)\b/im;
const crossDecadeRange = /\b(?:19[2-7]\d\s*[-–—/]\s*19[89]\d|198\d\s*[-–—/]\s*(?:19)?9\d|199\d\s*[-–—/]\s*20\d{2})\b/;
const historicMilitary = /\b(?:ww\s*(?:ii|2|i|1)|world war\s*(?:ii|2|two|i|1|one)|second world war|first world war)\b/i;
const historicLabels = /\b(?:actwu|acwa|i\.?l\.?g\.?w\.?u|international ladies'? garment workers(?:'|’)? union|amalgamated clothing (?:and textile )?workers|gimbels|(?:made in|country of origin:)\s*(?:west germany|czechoslovakia|u\.?s\.?s\.?r\.?))\b/i;
const archivalMillLabels = [
  { pattern: /\bchippewa falls woolen (?:and textile )?mill(?:s| company| co\b)?\b/i, note: "The listing mentions the Chippewa Falls Woolen Mill name. Compare the actual tag with the museum examples from before the mill closed in 1962." },
  { pattern: /\bhirsch[- ]weis (?:mfg\.?|manufacturing)(?: company| co\b)?\b/i, note: "The listing mentions the Hirsch-Weis Manufacturing name. Compare the tag with period records from before its 1956 name change." },
];
const durableFabric = /\b(?:duck(?: canvas)?|canvas|denim|chamois|sateen|moleskin|melton|twill|herringbone|wool whipcord|heavy[- ]?weight|heavy cotton|heavy flannel)\b/i;
const constructionClues = [
  { pattern: /\b(?:double[- ]knees?|double[- ]layer(?:ed)? (?:knees|shoulders|back)|reinforced (?:knees|elbows|seams)|(?:leather|suede|deerskin)[- ]+elbow[- ]+patch(?:es)?)\b/i, label: "reinforced wear points" },
  { pattern: /\b(?:bar[- ]?tacks?|flat[- ]?fell(?:ed)?|felled seams|triple[- ]stitched|riveted)\b/i, label: "reinforced stitching or rivets" },
  { pattern: /\b(?:gussets?|gusseted)\b/i, label: "gussets" },
  { pattern: /\b(?:blanket[- ]lined|flannel[- ]lined)\b/i, label: "a blanket or flannel lining" },
];
const synthetic = /\b(?:polyester|poly[- ]?cotton|cotton[- ]poly|poly blend|nylon|acrylic|spandex|elastane|synthetic)\b/i;
const light = /\b(?:light[- ]?weight|thin fabric|sheer|performance|moisture[- ]wicking|quick[- ]dry)\b/i;
const lining = /\b(?:lining|liner|fill|padding|insulation)\s*[:=-]\s*(?:(?!\b(?:shell|outer(?: fabric| material)?|body)\s*[:=-])[^\n;])*/gi;
const liningMaterial = /\b(?:\d{1,3}\s*%\s*)?(?:cotton|wool|polyester|nylon|acrylic|synthetic)(?:[- ](?:blend|flannel|fleece|twill))?[- ](?:lining|liner|fill|padding|insulation|lined)\b|\b(?:lined|padded)\s+with\s+(?:\d{1,3}\s*%\s*)?(?:cotton|wool|polyester|nylon|acrylic|synthetic)\b/gi;
const canvas = /\b(?:canvas|duck(?!\s+head\b|\s+camo\b))\b/i;

export function vintageSignals({ title, description, manufactureOrigin }: Pick<ListingInput, "title" | "description" | "manufactureOrigin">) {
  const text = [title, description].filter(Boolean).join("\n").replace(/[’‘]/g, "'");
  const withoutStyleDates = (value: string) => value
    .replace(/\b(?:(?:19|20)?[2-9]0'?s|(?:20)?00'?s|(?:19|20)\d{2})[- ]+(?:style|inspired|look|aesthetic|revival|throwback)\b/gi, "")
    .replace(/\b(?:inspired by|throwback to|(?:the )?(?:style|look|aesthetic) of)\s+(?:the\s+)?(?:(?:19|20)?[2-9]0'?s|(?:20)?00'?s|(?:19|20)\d{2})\b/gi, "");
  const eraText = withoutStyleDates(text);
  const eraTitle = withoutStyleDates(title);
  const shell = text.replace(lining, "").replace(liningMaterial, "").replace(/\b(?:lining|liner|fill|padding|insulation)\s+(?:\d{1,3}\s*%\s*)?(?:cotton|wool|polyester|nylon|acrylic|synthetic)\b/gi, "");
  const construction = constructionClues.filter(({ pattern }) => pattern.test(text));
  const reinforced = /\breinforced\b/i.test(text) || construction.some(({ pattern }) => pattern.test(shell));
  const substantial = durableFabric.test(shell) || reinforced || construction.length > 0;
  const blend = synthetic.test(shell);
  const pureSynthetic = /\b100\s*%\s*(?:polyester|nylon|acrylic)\b/i.test(shell);
  const mixedFibers = blend || /\b(?:blend(?:ed)?|mixed[- ]fiber)\b/i.test(shell);
  const natural = /\b(?:100\s*%\s*(?:cotton|wool)|pure wool|all wool)\b/i.test(shell) && !mixedFibers;
  const cotton = !mixedFibers && /\bcotton\b/i.test(shell);
  const wool = !mixedFibers && /\bwool\b/i.test(shell);
  const statedYears = Array.from(eraText.matchAll(yearManufactured), ([, year]) => Number(year));
  const sellerDates = Array.from(eraText.matchAll(sellerDateClaim), ([, date]) => date.replace(/^19/, "").charAt(0));
  const fromEighties = statedYears.some((year) => year >= 1980 && year <= 1989) || sellerDates.includes("8") || eighties.test(eraTitle) || titledEighties.test(eraTitle);
  const fromNineties = statedYears.some((year) => year >= 1990 && year <= 1999) || sellerDates.includes("9") || sometime90s.test(eraTitle) || /^(?:vintage\s+)?199\d\b|\b199\d\s+(?:world\s+)?(?:tour|concert)\b/i.test(eraTitle);
  const earlierEra = competingEra.test(eraText) || historicMilitary.test(eraTitle);
  const before1999 = old.test(eraText) || earlierEra || fromEighties || /^(?:vintage\s+)?199[0-8]\b|\b199[0-8]\s+(?:world\s+)?(?:tour|concert)\b/i.test(eraTitle);
  const originEvidence = garmentOriginSignal({ title, description, manufactureOrigin });
  const isModern = originEvidence.later || modern.test(text);
  const archivalMill = archivalMillLabels.find(({ pattern }) => pattern.test(text));
  const mentionsArchivalTag = archivalMill && text.split(/[\n;!?]/).some((part) =>
    archivalMill.pattern.test(part) && /\b(?:tag|label|stamp)\b/i.test(part));
  const dated2000s = from2000s.test(eraText);
  const afterNineties = dated2000s || postNineties.test(eraText) || statedYears.some((year) => year >= 2000);
  const conflictingDecade = crossDecadeRange.test(eraText) || ((fromEighties || fromNineties) &&
    (fromEighties && fromNineties || earlierEra || mentionsArchivalTag || statedYears.some((year) => year < 1980)));
  const period = isModern || afterNineties ? -2
    : before1999 || historicLabels.test(text) || mentionsArchivalTag || statedYears.some((year) => year < 1999) ? 2 : fromNineties ? 1 : 0;
  const build = pureSynthetic || (blend && (light.test(shell) || !substantial)) ? -2 : substantial && (natural || reinforced) ? 2 : substantial || natural ? 1 : 0;
  const eraNote = originEvidence.later ? originEvidence.note ?? "The named line points to a later release."
    : conflictingDecade && !isModern ? "The listing mentions conflicting periods. Check the garment tag for a date."
    : dated2000s && !isModern ? "Seller date language points to the 2000s. Check the label photos."
    : period < 0 ? "Listing wording points to a newer garment or reissue."
    : period === 2 ? (archivalMill?.note ?? (before1999 ? "Seller date language points to before 1999. Check the label photos." : "A period label or origin is mentioned. Check the actual tag and garment."))
    : period === 1 ? "Seller mentions the 1990s. The exact year is open."
    : originEvidence.note ?? archivalMill?.note ?? "Garment date is open.";
  const fabricNote = natural ? "Listing states 100% cotton or wool."
    : mixedFibers && substantial && build > 0 ? "Listing describes a blend with a substantial fabric or reinforced build."
    : cotton || wool ? `Listing mentions ${cotton && wool ? "cotton and wool" : cotton ? "cotton" : "wool"} in the shell. Check the fiber tag for percentages.`
    : substantial ? "Listing mentions a substantial fabric or reinforced construction."
    : null;
  const eraDecade = fromEighties === fromNineties ? null : fromEighties ? "80s" : "90s";
  const decade = !isModern && !conflictingDecade && (dated2000s || /\b(?:00[’']?s|y2k)\b/i.test(eraText)) ? "y2k"
    : !isModern && !afterNineties && !conflictingDecade ? eraDecade : null;
  const sturdy2000s = decade === "y2k" && build > 0 && substantial && !light.test(shell);
  const constructionNote = construction.length ? `The listing mentions ${construction.map(({ label }) => label).join(", ")}. Check the detail photos.` : null;
  return { decade, period, build, isModern, originBoost: isModern ? 0 : originEvidence.boost, sturdy2000s, natural, eraNote, fabricNote, constructionNote, cotton, wool, sturdyBlend: mixedFibers && substantial && !pureSynthetic && !light.test(shell), canvas: canvas.test(shell) };
}

export function listingMeasurements(description = "") {
  return Array.from(description.matchAll(/\b(chest\s*\(pit[- ]to[- ]pit\)|pit[- ]to[- ]pit|chest(?: width| size)?|(?:back |body )?length\s*\(shoulder[- ]to[- ]hem\)|back length|body length|sleeve(?: length)?|shoulder(?: width)?|(?:flat )?waist(?: laid flat| size)?|inseam|front rise|leg opening)\s*(?::|=|-|is)?\s*(\d{1,3}(?:\.\d+|[ ]+\d\/\d|[½¼¾])?)\s*(inches|inch|in\b|cm\b|["″])(?=$|[\s,.;)])/gi), ([, part, value, unit]) =>
    `${part[0].toUpperCase()}${part.slice(1).toLowerCase()} ${value} ${unit.toLowerCase() === "cm" ? "cm" : "in"}`,
  ).filter((value, index, values) => values.indexOf(value) === index).slice(0, 8);
}
