---
name: draft-to-active
description: >
  Take JCS Fashions (jcsfashions.com) draft products live: audit each draft against the
  activation checklist, fill every required field (vendor, category/taxonomy, SEO, structured
  description, tags, media + alt, variant pricing/weight/COGS/inventory, Google Shopping
  metafields, collections), sort images so the main shot is first, check for duplicates,
  then set the product Active and publish to all sales channels. Use whenever the user wants
  to activate, publish, or "bring to life" draft products, or asks to run the draft-to-active
  workflow. Works through the Shopify Admin GraphQL API (shopify MCP tools).
---

# Draft → Active

Bring draft products live the JCS way. Reference "known-good" product: **Men-206**
(Angavastram) — a correctly activated product to diff new drafts against.

> This is a rebuilt, documented version of the original workflow. The heavy field-filling on
> *new* uploads is done by the `eliya_shopify_new_uploader` pipeline; this skill is the
> **activation + audit + cleanup** pass for products already in Draft.

## 0. Find the drafts
```graphql
{ products(first: 100, query: "status:draft created_at:>=YYYY-MM-DD", sortKey: CREATED_AT, reverse: true){
    edges{ node{ id title createdAt variants(first:1){ edges{ node{ sku } } } } } } }
```
Group by type from the SKU prefix: `JEWL-NS` = necklace sets, `JEWL-E` = earrings,
`MEN-` = men's kurta, saree SKUs, etc. Report the count + SKUs before changing anything.

## 1. Audit each draft (the checklist)
Pull these fields and compare to Men-206. Anything missing/wrong gets fixed in step 2.
- `status` (DRAFT), `vendor` = **JCS Fashions**, `productType`
- `category { id fullName }` — the Shopify **taxonomy** category (see §Category)
- `seo { title description }` — BOTH must be set
- `descriptionHtml` — structured (headings/bullets), not empty
- `tags` — includes the type/collection tags (see §Tags)
- `media(first:…)` — images present, each with **alt** text; main image first (see §Images)
- `variants` — `sku`, `price`, `compareAtPrice`, `inventoryQuantity`, `inventoryPolicy` (DENY),
  `inventoryItem { tracked, unitCost{amount} (COGS), measurement{weight{value}} }`
- Google Shopping metafields: `metafields(namespace:"mm-google-shopping")`
- `collections` — Indian Jewelry, etc.

## 2. Fill the required fields

### Category (Shopify taxonomy)
Deterministic by SKU/type — do **not** rely on AI guesses:
- `JEWL-NS` (necklace sets) → **Necklaces** `gid://shopify/TaxonomyCategory/aa-6-8`
- `JEWL-E` (earrings) → **Earrings** `gid://shopify/TaxonomyCategory/aa-6-6`
- Necklace **+ earring** combo sets → treat as **Necklaces** (aa-6-8)
```graphql
mutation { productUpdate(product:{id:"gid://…", category:"gid://shopify/TaxonomyCategory/aa-6-8"}){ product{ id category{fullName} } userErrors{field message} } }
```

### SEO — pass title AND description together
`SEOInput` **replaces** the whole object. Setting only `description` **blanks the title**.
Always send both:
```graphql
productUpdate(product:{id:"…", seo:{title:"…", description:"…"}}){ … }
```

### Tags (drive the smart collections)
Add (tagsAdd) the ones the collections key on — these are case/spacing-exact:
- `Jewelry` → Indian Jewelry collection (tag `Jewelry`)
- `jewlry` → Complete Jewelry Collection (**misspelled on purpose** — that's the rule)
- `2026 Arrivals` → Jewelry New Arrivals (also needs productType = Jewelry)
- `earring` → Earring collection (earrings, incl. combo sets)
- `neck set` → Neck Set collection (necklace sets, incl. combo sets)
Smart collections recalculate asynchronously (minutes) after tagging.

### Variants: price / compare-at / inventory / COGS / weight
- **Clear junk compare-at**: if `compareAtPrice == price` (or `< price`), set it to `null`.
  A compare-at should only exist when it is **greater** than price (a real markdown).
- Inventory: set from the intake sheet (see §Inventory). `inventoryPolicy` = **DENY**.
- Keep COGS (`unitCost`) and weight as the uploader set them.
```graphql
productVariantsBulkUpdate(productId:"…", variants:[{id:"…", price:"…", compareAtPrice:null}]){ userErrors{field message} }
```

### Google Shopping metafields
Namespace `mm-google-shopping`. New uploads carry `custom_product` etc. If absent, set the
condition/age_group/gender variant metafields the Google channel needs (match Men-206).

## 3. Sort images (main first) + alt text
- The **main image** is the clear front / full-spread shot (for sarees, the fully-open
  spread; for jewelry, the straight-on product shot). It must be **media position 1**.
- Reorder with `productReorderMedia(id, moves:[{id, newPosition}])`.
- Set/refresh alt text with **`fileUpdate(files:[{id, alt}])`** — note `productUpdateMedia`
  is deprecated.
- Requires `cdn.shopify.com` reachable if you need to fetch/compare the actual pixels; if the
  environment blocks it, reorder by the media's existing alt/filename hints instead and flag it.

## 4. Duplicate checks (before activating)
- **Duplicate SKUs**: `productVariants(query:"sku:<SKU>")` — more than one product on a SKU is a
  dup; confirm with the user before merging/activating.
- **Duplicate handle/title**: search `products(query:"title:…")`; near-identical titles often
  mean a re-upload.
- **Duplicate images**: same CDN filename across products; drop the dup before activating.
Report dups; never auto-delete.

## 5. Inventory from the intake sheet
Read quantities from the "JCS- Incoming Inventory" / Jewelry tab (Google Sheets). Header keys
are **lowercase** (`no`, `size`) — the uploader does `row["no"]`, so a `No`/`Size` header
throws `Error: 'no'` and leaves 0 inventory. Fix the header casing if you see that.
Set with `inventorySetQuantities` (needs `changeFromQuantity` per item and the
`@idempotent(key:"…")` directive); location `gid://shopify/Location/64651985073`.

## 6. Activate + publish
```text
bulk-update-product-status(status: ACTIVE, productIds: [... up to 50 ...])
```
Then publish each to **all 10 channels** with `publishablePublish(id, input:[{publicationId}…])`.
The 10 publication IDs (catalog titles are cryptic; Online Store is among the generic ones):
```
74983866545, 75920244913, 76115542193 (Pinterest), 76115673265, 76335775921,
77951434929, 79611920561, 84317831345 (TikTok), 143554445489 (Amazon),
144394780849 (Shopify Collective)
```
Re-pull them with `{ publications(first:25){ edges{ node{ id catalog{title} } } } }` if unsure.

## 7. Verify
Re-query the batch: every product `status: ACTIVE`, `onlineStoreUrl` non-null,
`totalInventory ≥ 1`, and (for a sample) `resourcePublicationsV2` shows isPublished=true on all
channels. Report the counts.

## Gotchas (learned the hard way)
- `SEOInput` replaces the object → always send title **and** description.
- `inventoryAdjustQuantities` is gone → use `inventorySetQuantities` with `changeFromQuantity`
  + `@idempotent`.
- `productUpdateMedia` deprecated → use `fileUpdate` for alt text.
- `Publication.name` / `ProductVariant.barcode` deprecated → use `catalog.title` / drop barcode.
- `Collection.ruleSet` deprecated → use `sources { … inclusion { conditions … } }`.
- Smart-collection membership and storefront search update **asynchronously** after tagging.
- Do a confirmation read before any bulk write that overwrites price/status/inventory on
  products the user didn't individually name.

## Related
- `../../apps-script/mark-sold-out/MarkSoldOut.gs` — marks sold-out SKUs "Sold" + green in the sheet.
- `eliya_shopify_new_uploader/store_maintenance.py` — Python zero-inventory finder.
