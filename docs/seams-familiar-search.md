# Seams Familiar search playbook

## Start here

[Garment origin database](../database/seams-garment-origins.json) is the canonical, versioned set of research observations, active origin queries, and documented later releases. Update it whenever a new source changes a search or era decision. Update the Obsidian copy and the research note after review.

The database records brand aliases, separate eBay query strings, country or territory, product line, the date at which the evidence was observed, and source links. Its evidence categories are specific garment or catalog observations, manufacturer production records, and context. An observed date does not establish a first or last year of production. Rows marked context are for research and discovery.

## Discovery

| Surface | Search source and entry point |
| --- | --- |
| Seams Familiar catalog and daily refresh | [Catalog refresh](../lib/seams/catalog.ts) runs the eBay brand and casual-top lanes in [live-search.ts](../lib/fieldwear/live-search.ts) and appends the origin searches from the database. It also pulls Goodwill on eBay, connected shops, and Etsy when authorized. The [daily report](../lib/seams/daily-catalog-report.ts) includes the Shopify pants check. |
| Public catalog search | [Storefront page](../app/seams-familiar/page.tsx) searches the refreshed catalog for the shopper’s terms. It can match seller-reported manufacture origin. [Shopify catalog](../lib/fieldwear/shopify-catalog.ts) also searches on demand through the combined catalog. |
| Tour Tees | eBay concert and festival lanes in [live-search.ts](../lib/fieldwear/live-search.ts). [Tour rules](../lib/seams/tour-shirts.ts) check seller claims about era and reproductions. |
| Field shirts under $35 | [Sleeve search rules](../lib/fieldwear/sleeve-search.ts) combine generic construction terms, alternate categories, and two views of the approved Browning. eBay image search and keyword search run in [live-search.ts](../lib/fieldwear/live-search.ts). The page requires a quoted item and shipping total below $35 before tax. Signed-in shoppers use their saved shirt sizes. The default includes TXL / XL Tall and 2XL. |
| Legacy owner search and Find me more like this | [Live search](../lib/fieldwear/live-search.ts) and [look searches](../lib/fieldwear/look-search.ts) retain the saved-fit construction and reference searches for private Scout. |
| Other shops and Goodwill | [Marketplace directory](../lib/fieldwear/marketplace-directory.ts) and [inventory adapters](../lib/fieldwear/inventory-sources.ts) define shop coverage and intake checks. |

The eBay query groups use garment, brand, label, model, and material terms. Scan the garment without an origin term alongside more specific origin and style queries. The origin queries use the Browse API description filter and existing used condition, availability, and U.S. delivery checks. They do not require the term “vintage.” Each origin query has a bounded result depth. The refresh samples eBay detail responses across queries for seller-reported origin, year, availability, and photos. Listings may appear in multiple searches and are deduplicated by marketplace ID.

The daily Shopify pants pilot searches work trousers, jeans, canvas and fatigues, plus targeted model and construction terms. It sends no shopper size or price cap and does not require “vintage.” Store only summary counts from the Global Catalog daily check. Query its live inventory as shoppers browse and expire those shopping results after nine minutes. Connected shop feeds use the same pants admission rules before entering the daily catalog. Available secondhand pieces must have a photo, price, and exact product link. Strong undated pieces stay in All decades. The storefront defaults to recently added, with size and item-price sorting for pants and optional shipping-inclusive budget filters.

## How to use the evidence

Facebook Marketplace uses an authorized inventory feed when one is configured. The daily report records **Access needed** until an endpoint is configured. Meta’s [Marketplace Partnerships](https://developers.facebook.com/docs/marketplace/partnerships) publishes partner inventory on Facebook. Its [Content Library API](https://developers.facebook.com/documentation/meta-content-library/content-library-api/overview) handles research in a secure environment.

Set `FACEBOOK_MARKETPLACE_FEED_URL` and, when required by the feed provider, `FACEBOOK_MARKETPLACE_FEED_TOKEN` server-side. The adapter expects a complete JSON snapshot with `version: 1`, an ISO timestamp in `checkedAt`, and up to 1,000 `listings`. Each listing carries a unique Facebook Marketplace item URL, title, image URL, department, condition, availability, U.S. shipping eligibility, currency, and item price in cents. The adapter accepts current used USD listings with a photo and known U.S. shipping eligibility. The photo URL must use the provider’s origin or Facebook’s CDN. Items leave the catalog when omitted from a successful snapshot, when marked unavailable, or when the snapshot reaches 36 hours. The [adapter](../lib/fieldwear/facebook-marketplace.ts) defines the schema. Confirm the provider’s display and freshness terms before connecting a feed.

Men’s jeans searches surface denim pants with a separate waist and inseam filter. eBay uses the jeans category for broad fits, established brands and model numbers, plus alternate waist and inseam spellings. Shopify keeps broad denim queries alongside size-specific searches. When seller measurements are given, use them ahead of the tagged dimensions.

- The code recognizes manufacture wording and the seller’s structured manufacture origin. Seller location, brand addresses, and country of fabric production do not establish where the garment was assembled. Use exact historical territory wording when it helps.
- A known origin and matching garment line raise the item’s priority. A documented later model or explicit modern evidence goes lower and cannot move onto an early decade shelf based on a contradictory sales title. Well-made older-looking garments with an open date remain eligible in All decades.
- For an ’80s or ’90s shelf, require seller wording or a manufacture year pointing to one decade. Earlier-era evidence such as a WWII title or a 1940s label, a range spanning both decades, or contradictory date wording sends the item to All decades for review. A style reference alone does not date the garment.
- Keep fit, shell material, construction, measurements, condition, and total delivered cost separate. A sturdy blend can be worthwhile. Tag size and measurements both matter. Keep marketplace photos and exact listing URLs.
- A search query proves what we asked eBay to find. Check the actual label or seller item specifics before attributing an origin. An original garment with corroborating evidence and a later lookalike may share the same country.
- Wearable older styles with poor seller descriptions are a priority. For example, pair a broad Woolrich chamois query with U.S. chamois, China wool sweaters, Hong Kong wool crewnecks, and Taiwan cotton shaker knits. A 1981 Woolrich letter records orders from mainland China and Hong Kong, so mainland China is a valid discovery term for the company’s sweaters.

## Review an update

For As Seen On, start with an episode and a wardrobe artifact documented by the studio, costume designer, museum, or an auction house with credited provenance. Use label and style codes when available, then compare pattern, colorway, closures, pockets, cut and fabric in the actual listing photos. Publish a buy link for a current exact item URL only after verifying provenance for the screen-worn piece, or verifying the same commercial model and colorway and labeling it as such. Keep archived and sold originals as references and omit similarity results from this shelf.

Chris Stevens's Carhartt vest is a brown 6SV identification based on comparison. [The Fall 1992 Michigan Farm News order form](https://archive.lib.msu.edu/DMC/MFN/1992/1992-fall.pdf#page=9) lists 6SV in Brown only, with a 12 oz cotton duck shell, pile lining, inset pockets and an extended back. [The wardrobe archive](https://iconsofpopculture.com/lots/northern-exposure-chris-stevens-john-corbett-vest-a16-251) shows the Carhartt tag and matching construction. [Mercari item m94000541313](https://www.mercari.com/us/item/m94000541313/) shows 6SV and Large on the care tag in photo 3. As Seen On displays this manually reviewed listing for up to six hours after the verified availability check. The wardrobe reference remains after that window.

The [wardrobe registry](../lib/seams/wardrobe.ts) records references and active watches across Friends, Home Improvement, and Northern Exposure. Each uses its own archive photo crop for eBay Browse image search, separate eBay keywords, Shopify Catalog keywords, and the current connected shop catalog. Image search surfaces candidates. The [owner wardrobe review](https://www.resonate.solutions/seams-familiar/owner/wardrobe) is where an exact model and colorway is approved. Sizes may differ from the archive piece. Approved eBay IDs are checked by exact ID on refresh, and stale listings drop from the public shelf. The daily catalog job refreshes the watches. The public page also starts a background check when the previous run is older than six hours.

Julien’s shows Joey’s Ben Sherman style MJ136SHF in color 945. Use the code as its own eBay lane, then compare the short sleeves, recurring stripes and chevron back yoke. Chandler’s archive labels show Autumn Cashmere and 100% pure cashmere, with a deep heathered teal knit, two-button placket, and ribbed hem as the photo checks.

For Al Borland’s Lands’ End shirt, use the exact plaid repeat and cotton long-sleeve construction. Propstore identifies the maker but the available archive image does not show a retail style tag. For Chris Stevens’s Carhartt vest, compare the V-neck, cream pile lining, zip, horizontal chest seam, angled inset pockets and extended back hem. Search 6SV and V03 BRN as leads. The original label photo confirms the maker but does not establish either style code.

The Propstore record confirms the Marni blouse in Season 9, episode 4. The Juicy Couture pants came from the Warner Bros. archive, but that lot's notes say they are unseen in episode 4. The waistband, fly, leg flare and pocket layout matter more than a marketplace listing's brand, size, or "olive" label alone.

1. Use a museum garment, period catalog, company record, trade filing, or dated label photo. Record the garment type, model, exact label wording when available, origin, date or range, and evidence scope. Keep an overlap or later counterexample beside strong period clues.
2. Put new runnable queries into the database. Check the eBay operator syntax and the U.S. department or category scope. Run current tests without “vintage.” Verify with real results with photos, exact listing links, and seller wording in the live catalog.
3. Compare the ordinary search results with the additional origin-query finds. Under **Seams eBay origin searches** in deployment logs, additions are deduplicated against regular eBay lanes per department before the storefront’s rules. [Origin finds](https://www.resonate.solutions/seams-familiar/daily-finds?view=origin) applies the public catalog rules and removes IDs also found in regular feeds in either department.
4. Keep a copy in Obsidian under **05 Website / Fieldwear Scout**, alongside **Garment origin and era index** and **Vintage workwear search research**. Keep personal sizes, account information, keys, and private notes in the vault.

## Shirt and pants search paths

[Garment searches](https://www.resonate.solutions/seams-familiar/searches) runs the [category query database](../database/seams-garment-searches.json) alongside the dedicated Browning-inspired field-shirt search. Each category runs broad garment searches and fit-specific variations, then checks marketplace fit, construction, quoted shipping and saved budget. TXL / XLT / XL Tall is searched and ranked ahead of the alternate shirt sizes. Pants use saved waist and inseam where a member is signed in, and show the fallback fit explicitly on the public page.

Avoid relying on the word vintage, brand and country alone, a strict tag-size keyword, one catch-all search, and an item-only price cap. Each of those loses useful candidates or obscures the real delivered cost.

| Garment | Separate discovery paths and what to check |
| --- | --- |
| Reinforced-sleeve field shirts | `two tone snap shirt` and `reinforced forearm cotton`. Compare full-garment and sleeve reference photos. |
| Heavy chamois and flannel | `brushed cotton shirt` and `chamois button front`. Look for substantial cloth and inspect the care tag. |
| Chambray and uniform work shirts | `blue work shirt two pocket` and `chambray button work shirt`. Inspect pocket shape, side seams and labels. |
| Lined shirt-jackets | `denim plaid lined shirt` and `snap front overshirt` across shirts and jackets. Check a photo of the interior. |
| Wool outdoor shirts | `virgin wool plaid button` and `wool snap overshirt`. Check the shell and its fiber percentage. |
| Plain tees | Search `pocket tee`, `blank crew neck` and `cotton v neck` independently. Inspect hem and neck-label photos. |
| Carpenter and double-knee pants | `hammer loop duck pants`, `canvas dungarees` and model codes. Verify knee panels and actual waist/inseam. |
| Fatigues and field pants | `olive sateen utility trousers` and `OG-107`. Compare pockets, fabric and contract tags where present. |
| Straight work denim | `13MWZ`, `505` and `straight leg seven belt loops`. Compare model, care tag, and actual measurements. |
| Painter and shop trousers | `white drill painters` and `pleated work trousers cotton twill`. Verify fabric and wear at knees, seat and hems. |
