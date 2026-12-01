const sharksArchive = "https://propstoreauction.com/lot-details/index/catalog/525/lot/208795/116-Monica-Geller-s-Courteney-Cox-The-One-with-the-Sharks-Shirt-with-Pants-FRIENDS-T-V-SERIES-1994-2004";
const sharksPhoto = "https://propstoreauction.com/images/lot/7166/716692_xl.jpg?ts=1746215594";

export const wardrobeHunts = [
  {
    id: "monica-marni", name: "Monica Geller", context: "Friends · Season 9 · The One with the Sharks",
    garment: "Marni striped tie-neck blouse",
    description: "The screen-worn blouse has narrow vertical stripes in turquoise and gray on a light ground, a tied keyhole neckline, and long sleeves.",
    source: sharksArchive, credit: "Propstore auction archive",
    reference: { url: sharksPhoto, crop: [0.33, 0.068, 0.658, 0.43] },
    department: "women", category: "15724", scope: "shirt", brand: /\bmarni\b/i,
    exclude: /\b(?:halter|sleeveless|short sleeve|reproduction|replica)\b/i,
    ebay: ["Marni striped blouse", 'Marni ("tie neck",keyhole,"lace up") blouse'],
    shop: "Marni striped blouse",
  },
  {
    id: "monica-juicy", name: "Monica Geller", context: "Friends · Warner Bros. wardrobe archive",
    garment: "Juicy Couture olive cotton twill pants",
    description: "The archive pair has a slim thigh, flared hem, plain front and no thigh cargo pockets. The episode in which these pants appeared is unconfirmed.",
    source: sharksArchive, credit: "Propstore auction archive",
    reference: { url: sharksPhoto, crop: [0.38, 0.402, 0.63, 0.98] },
    department: "women", category: "63863", scope: "pants", brand: /\bjuicy couture\b/i,
    exclude: /\b(?:cargo|corduroy|velou?r|terry|satin|track pants|sweats?|reproduction|replica)\b/i,
    ebay: ['"Juicy Couture" (olive,green) (twill,chino,flare,bootcut)', '"Juicy Couture" (olive,green,khaki) pants -cargo -velour -corduroy'],
    shop: "Juicy Couture olive flared pants",
  },
  {
    id: "joey-striped", name: "Joey Tribbiani", context: "Friends · Season 10 · The One After Joey and Rachel Kiss",
    garment: "Ben Sherman striped button-down",
    description: "Short sleeves, brown buttons, brown, burgundy and tan vertical stripes, and a chevron back yoke. The archive tag reads MJ136SHF, color 945.",
    source: "https://www.juliensauctions.com/en/lots/323289/friends-joey-tribbiani-striped-shirt",
    reference: {
      url: "https://fsn1.your-objectstorage.com/juliens-images/240990/725441.jpg", crop: [0.10, 0.10, 0.90, 0.92],
      labelUrl: "https://fsn1.your-objectstorage.com/juliens-images/240990/725626.jpg",
    },
    department: "men", category: "57990", scope: "shirt", brand: /\b(?:ben sherman|mj136shf)\b/i,
    exclude: /\b(?:long[- ]sleeve|polo|plaid|gingham|reproduction|replica)\b/i,
    ebay: ['"Ben Sherman" MJ136SHF', '"Ben Sherman" (brown,burgundy) striped short sleeve shirt', '"Ben Sherman" (brown,rust,bordeaux) stripe button shirt'],
    shop: "Ben Sherman MJ136SHF brown burgundy striped short sleeve shirt",
  },
  {
    id: "chandler-cashmere", name: "Chandler Bing", context: "Friends · Season 7 · The One with the Holiday Armadillo",
    garment: "Autumn Cashmere teal polo sweater",
    description: "Deep heathered teal, long sleeves, two buttons and a ribbed hem. The archived label reads 100% pure cashmere.",
    source: "https://www.juliensauctions.com/en/lots/323288/friends-chandler-bing-sweater",
    reference: {
      url: "https://fsn1.your-objectstorage.com/juliens-images/240989/725440.jpg", crop: [0.10, 0.09, 0.90, 0.93],
      labelUrl: "https://fsn1.your-objectstorage.com/juliens-images/240989/725479.jpg",
    },
    department: "men", category: "11484", scope: "shirt", brand: /\bautumn cashmere\b/i,
    exclude: /\b(?:short[- ]sleeve|crew[- ]?neck|cardigan|hoodie|full[- ]zip|camel|reproduction|replica)\b/i,
    ebay: ['"Autumn Cashmere" polo sweater', '"Autumn Cashmere" (teal,green,blue) (collared,polo)'],
    shop: "Autumn Cashmere teal long sleeve polo sweater two button",
  },
] as const;

export const wardrobeArchive = [
  {
    id: "rachel-beach", name: "Rachel Green", context: "Friends · Season 3 · The One at the Beach",
    garment: "Blue Hawaiian-print maxi dress",
    description: "The Warner Bros. lot documents a blue cotton-blend dress with a Hawaiian print and back half-zip.",
    source: "https://usm.propstoreauction.com/lot-details/index/catalog/228/lot/57003/Lot-19-FRIENDS-Rachel-Green-s-Hawaiian-Print-Dress",
    credit: "Propstore auction archive",
  },
  {
    id: "rachel-elevator", name: "Rachel Green", context: "Friends · Season 6 · The One with Ross’s Teeth",
    garment: "Paul & Joe shirt and Katayone Adeli trousers",
    description: "Rachel wore a white gathered-cuff shirt and black pinstriped wool trousers in the elevator scene with Ralph Lauren.",
    source: "https://usm.propstoreauction.com/lot-details/index/catalog/228/lot/57019/Lot-35-FRIENDS-Rachel-Green-s-Elevator-with-Ralph-Lauren-Costume",
    credit: "Propstore auction archive",
  },
  {
    id: "phoebe-dots", name: "Phoebe Buffay", context: "Friends · Season 7 · The One with Joey’s New Brain",
    garment: "Purple polka-dot cashmere sweater",
    description: "The studio lot shows a purple cashmere sweater with white, blue, and burgundy dots and a brown suede skirt with purple stitching.",
    source: "https://usm.propstoreauction.com/lot-details/index/catalog/228/lot/57032/Lot-48-FRIENDS-Phoebe-Buffay-s-Cute-Guy-s-Cell-Phone-Discovery-Costume",
    credit: "Propstore auction archive",
  },
  {
    id: "chandler-tea-leaves", name: "Chandler Bing", context: "Friends · Season 8 · The One with the Tea Leaves",
    garment: "Fruit of the Loom tee and Tommy Bahama pants",
    description: "The Warner Bros. lot includes a white cotton tee and olive silk trousers from the CD-sorting scene.",
    source: "https://usm.propstoreauction.com/lot-details/index/catalog/228/lot/57015/Lot-31-FRIENDS-Chandler-Bing-s-CD-Sorting-Costume",
    credit: "Propstore auction archive",
  },
  {
    id: "monica-knit", name: "Monica Geller", context: "Friends · Season 9 · The One with the Mugging",
    garment: "Brown and tan asymmetrical striped knit top",
    description: "Julien’s documents the knit with flared sleeves worn in the opening Central Perk scene. The archive garment has no maker label.",
    source: "https://www.juliensauctions.com/en/lots/323290/friends-monica-geller-knit-top",
    credit: "Julien’s auction archive",
  },
  {
    id: "monica-mugging", name: "Monica Geller", context: "Friends · Season 9 · The One with the Mugging",
    garment: "Striped floral blouse and slit-hem corduroys",
    description: "A separate look from the same episode. The cream blouse alternates brown stripes and florals. The brown pants have slit hems and brass eyelets at the ankle.",
    source: "https://usm.propstoreauction.com/lot-details/index/catalog/228/lot/57065/Lot-81-FRIENDS-Monica-Geller-s-Shoe-Advertising-and-Confession-Costume",
    credit: "Propstore auction archive",
  },
  {
    id: "diana-sheep", name: "Princess Diana", context: "Windsor polo · 1981",
    garment: "Warm & Wonderful red sheep jumper",
    description: "The 1981 knit can be distinguished from the 1983 replacement by the position of the black sheep. Later reissues also exist.",
    source: "https://www.sothebys.com/en/buy/auction/2023/fashion-icons/warm-and-wonderful-1981",
    credit: "Sotheby’s auction archive",
  },
  {
    id: "selena-north-beach", name: "Selena", context: "Tejano Music Awards · 1994",
    garment: "North Beach leather jacket",
    description: "The Smithsonian identifies North Beach as the maker of the beaded black leather stage jacket Selena wore at the Alamodome.",
    source: "https://www.si.edu/object/nmah_1289214",
    credit: "Smithsonian collection",
  },
  {
    id: "prince-satin", name: "Prince", context: "Stage wardrobe · Circa 1998",
    garment: "Domenico Serio lavender satin ensemble",
    description: "The museum records the designer label, folded front of the shirt, and notched back waistband of the trousers.",
    source: "https://www.si.edu/object/nmaahc_2020.27.3.1-.2",
    credit: "Smithsonian collection",
  },
  {
    id: "fonzie-leather", name: "Fonzie", context: "Happy Days",
    garment: "Western Costume Co. leather jacket",
    description: "The Smithsonian holds the jacket worn by Henry Winkler and names Western Costume Co. as its maker.",
    source: "https://americanhistory.si.edu/collections/object/nmah_670110",
    credit: "Smithsonian collection",
  },
  {
    id: "cher-kokin", name: "Cher Horowitz", context: "Clueless TV series · 1996 pilot",
    garment: "Kokin pink striped sunhat",
    description: "Propstore documents the hat worn by Rachel Blanchard in the TV pilot and credits the Planet Hollywood collection.",
    source: "https://propstoreauction.com/lot-details/index/catalog/538/lot/202440/109-Cher-Horowitz-s-Rachel-Blanchard-As-If-a-Girl-s-Reach-Should-Exceed-Her-Grasp-Hat-CLUELESS-T-V-SERIES-1996-1999",
    credit: "Propstore auction archive",
  },
] as const;

export type WardrobeHunt = (typeof wardrobeHunts)[number];
