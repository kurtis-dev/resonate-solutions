# Seams Familiar search playbook

## Start here

[Garment origin database](../database/seams-garment-origins.json) is the canonical, versioned set of research observations, active origin queries, and documented later releases. Update it whenever a new source changes a search or era decision. Update the Obsidian copy and the research note after review.

The database records brand aliases, separate eBay query strings, country or territory, product line, the date at which the evidence was observed, and source links. Its evidence categories are specific garment or catalog observations, manufacturer production records, and context. An observed date does not establish a first or last year of production. Rows marked context are for research and discovery.

## Discovery

| Surface | Search source and entry point |
| --- | --- |
| Seams Familiar catalog and daily refresh | [Catalog refresh and ranking](../lib/seams/catalog.ts) runs the eBay brand and casual-top lanes in [live-search.ts](../lib/fieldwear/live-search.ts) and appends the origin searches from the database. It also pulls Goodwill on eBay, connected shops and Etsy when authorized. |
| Public catalog search | [Storefront page](../app/seams-familiar/page.tsx) searches the refreshed catalog for the shopper’s terms. It can match seller-reported manufacture origin. [Shopify catalog](../lib/fieldwear/shopify-catalog.ts) also searches on demand through the combined catalog. |
| Tour Tees | eBay concert and festival lanes in [live-search.ts](../lib/fieldwear/live-search.ts). [Tour rules](../lib/seams/tour-shirts.ts) check seller claims about era and reproductions. |
| Legacy owner search and Find me more like this | [Live search](../lib/fieldwear/live-search.ts) and [look searches](../lib/fieldwear/look-search.ts) retain the saved-fit construction and reference searches for private Scout. |
| Other shops and Goodwill | [Marketplace directory](../lib/fieldwear/marketplace-directory.ts) and [inventory adapters](../lib/fieldwear/inventory-sources.ts) define shop coverage and intake checks. |

The eBay query groups use garment, brand, label, model, and material terms. Scan the garment without an origin term alongside more specific origin and style queries. The origin queries use the Browse API description filter and existing used condition, availability, and U.S. delivery checks. They do not require the term “vintage.” Each origin query has a bounded result depth. The refresh samples eBay detail responses across queries for seller-reported origin, year, availability, and photos. Listings may appear in multiple searches and are deduplicated by marketplace ID.

## How to use the evidence

- The code recognizes manufacture wording and the seller’s structured manufacture origin. Seller location, brand addresses, and country of fabric production do not establish where the garment was assembled. Use exact historical territory wording when it helps.
- A known origin and matching garment line raise the item’s priority. A documented later model or explicit modern evidence goes lower and cannot move onto an early decade shelf based on a contradictory sales title. Well-made older-looking garments with an open date remain eligible in All decades.
- Keep fit, shell material, construction, measurements, condition, and total delivered cost separate. A sturdy blend can be worthwhile. Tag size and measurements both matter. Keep marketplace photos and exact listing URLs.
- A search query proves what we asked eBay to find. Check the actual label or seller item specifics before attributing an origin. An original garment with corroborating evidence and a later lookalike may share the same country.
- Wearable older styles with poor seller descriptions are a priority. For example, pair a broad Woolrich chamois query with U.S. chamois, China wool sweaters, Hong Kong wool crewnecks, and Taiwan cotton shaker knits. A 1981 Woolrich letter records orders from mainland China and Hong Kong, so mainland China is a valid discovery term for the company’s sweaters.

## Review an update

1. Use a museum garment, period catalog, company record, trade filing, or dated label photo. Record the garment type, model, exact label wording when available, origin, date or range, and evidence scope. Keep an overlap or later counterexample beside strong period clues.
2. Put new runnable queries into the database. Check the eBay operator syntax and the U.S. department or category scope. Run current tests without “vintage.” Verify with real results with photos, exact listing links, and seller wording in the live catalog.
3. Compare the ordinary search results with the additional origin-query finds. Under **Seams eBay origin searches** in deployment logs, additions are deduplicated against regular eBay lanes per department before the storefront’s rules. [Origin finds](https://www.resonate.solutions/seams-familiar/daily-finds?view=origin) applies the public catalog rules and removes IDs also found in regular feeds in either department.
4. Keep a copy in Obsidian under **05 Website / Fieldwear Scout**, alongside **Garment origin and era index** and **Vintage workwear search research**. Keep personal sizes, account information, keys, and private notes in the vault.
