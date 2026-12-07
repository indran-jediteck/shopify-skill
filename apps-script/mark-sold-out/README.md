# Mark Sold-Out Rows (Google Apps Script)

Version-controlled rebuild of the spreadsheet script that marks sold-out
products as **"Sold"** and highlights their rows **green** on the JCS
Fashions inventory sheet.

> This is a clean rebuild of the described behaviour, not a copy of the
> original bound script (that source lived only inside the sheet). Review the
> `CONFIG` block and the sold-out rule below and adjust if your original
> differed.

## Files
- `MarkSoldOut.gs` — the Apps Script.

## What it does
1. Reads **live inventory from Shopify** (Admin GraphQL API).
2. A product is "sold out" when it is inventory-tracked and its **total
   on-hand = 0**.
3. For each row on the target tab whose **SKU** matches a sold-out SKU, it
   sets the **Sale Status** column to `Sold` and paints the whole row green.
4. Adds a **JCS Tools** menu: *Mark sold-out rows* and *Clear sold-out
   highlights*.

## Install
1. Open the spreadsheet → **Extensions → Apps Script**.
2. Paste the contents of `MarkSoldOut.gs`, **Save**.
3. **Project Settings → Script properties**, add:
   | Property | Value |
   |---|---|
   | `SHOPIFY_STORE` | `jediteck.myshopify.com` (your `*.myshopify.com` domain) |
   | `SHOPIFY_TOKEN` | `shpat_…` (Admin API access token) |
   The token is **not** in the committed file, so this repo stays secret-free.
4. Reload the spreadsheet; run from the **JCS Tools** menu (authorize on first run).

Token scopes required: `read_products`, `read_inventory`.

## Configuration (top of `MarkSoldOut.gs`)
| Setting | Default | Meaning |
|---|---|---|
| `SHEET_NAME` | `Jewelry` | Tab to update |
| `SKU_HEADER` | `SKU` | Header text of the SKU column |
| `STATUS_HEADER` | `Sale Status` | Header text of the status column |
| `SOLD_VALUE` | `Sold` | Value written when sold out |
| `GREEN` | `#d9ead3` | Highlight colour |
| `PRODUCT_STATUS` | `active` | `active` or `any` |

Columns are matched by **header text**, so column order can change without
breaking the script.

## Keeping it in sync (optional)
To push changes from this repo straight into the sheet's Apps Script project
without copy/paste, use [`clasp`](https://github.com/google/clasp):

```bash
npm i -g @google/clasp
clasp login
clasp clone <SCRIPT_ID>   # from the Apps Script project's Project Settings
# commit the generated .clasp.json + appsscript.json, then:
clasp push
```
