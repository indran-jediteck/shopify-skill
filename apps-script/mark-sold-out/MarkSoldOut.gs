/**
 * MarkSoldOut.gs — JCS Fashions inventory helper (Google Apps Script)
 * ------------------------------------------------------------------
 * Rebuild of the "mark sold-out rows + highlight green" sheet script,
 * now version-controlled. Paste this into the spreadsheet's Apps Script
 * editor (Extensions > Apps Script) and reload the sheet.
 *
 * What it does:
 *   - Reads live inventory from Shopify (Admin GraphQL API).
 *   - Any product whose TOTAL on-hand inventory is 0 is "sold out".
 *   - For every row on the target tab whose SKU matches a sold-out SKU,
 *     it sets the "Sale Status" column to "Sold" and paints that row green.
 *   - A custom "JCS Tools" menu runs it; a second item clears the green.
 *
 * Setup (one time):
 *   1. Extensions > Apps Script, paste this file, Save.
 *   2. Project Settings > Script properties, add:
 *        SHOPIFY_STORE  = jediteck.myshopify.com   (your *.myshopify.com domain)
 *        SHOPIFY_TOKEN  = shpat_xxxxxxxx           (Admin API access token)
 *      The token is NOT stored in this file, so it is safe to commit.
 *   3. Reload the spreadsheet. Use the "JCS Tools" menu.
 *
 * Token scopes needed: read_products, read_inventory.
 */

// ---- Config: adjust to match the sheet, no code changes needed elsewhere ----
var CONFIG = {
  SHEET_NAME: 'Jewelry',   // tab to update
  HEADER_ROW: 1,           // row number of the header
  SKU_HEADER: 'SKU',       // header text of the SKU column
  STATUS_HEADER: 'Sale Status', // header text of the status column
  SOLD_VALUE: 'Sold',      // value written to the status column
  GREEN: '#d9ead3',        // highlight colour (light green)
  SHOPIFY_API_VERSION: '2026-10',
  PRODUCT_STATUS: 'active' // only check active products ('active'|'any')
};

/** Adds the custom menu when the spreadsheet opens. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('JCS Tools')
    .addItem('Mark sold-out rows (from Shopify)', 'markSoldOut')
    .addItem('Clear sold-out highlights', 'clearSoldHighlights')
    .addToUi();
}

/** Main entry: mark Sold + highlight green for sold-out SKUs. */
function markSoldOut() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) {
    SpreadsheetApp.getUi().alert('Sheet "' + CONFIG.SHEET_NAME + '" not found.');
    return;
  }

  var soldOut = fetchSoldOutSkus_(); // Set-like object { SKU: true }
  var soldCount = Object.keys(soldOut).length;
  if (soldCount === 0) {
    ss.toast('No sold-out products found in Shopify. Nothing changed.', 'JCS Tools', 5);
    return;
  }

  var cols = resolveColumns_(sheet);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  var firstDataRow = CONFIG.HEADER_ROW + 1;
  if (lastRow < firstDataRow) {
    ss.toast('No data rows to scan.', 'JCS Tools', 5);
    return;
  }

  // Read the SKU column once.
  var numRows = lastRow - firstDataRow + 1;
  var skuValues = sheet.getRange(firstDataRow, cols.sku, numRows, 1).getValues();

  var rowsTouched = 0;
  for (var i = 0; i < skuValues.length; i++) {
    var sku = String(skuValues[i][0] || '').trim().toUpperCase();
    if (!sku) continue;
    if (soldOut[sku]) {
      var rowNum = firstDataRow + i;
      sheet.getRange(rowNum, cols.status).setValue(CONFIG.SOLD_VALUE);
      sheet.getRange(rowNum, 1, 1, lastCol).setBackground(CONFIG.GREEN);
      rowsTouched++;
    }
  }

  ss.toast(rowsTouched + ' row(s) marked "' + CONFIG.SOLD_VALUE + '" and highlighted. '
           + soldCount + ' sold-out SKU(s) found in Shopify.', 'JCS Tools', 8);
}

/** Removes the green highlight (and only that colour) from the data area. */
function clearSoldHighlights() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) return;
  var firstDataRow = CONFIG.HEADER_ROW + 1;
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < firstDataRow) return;

  var range = sheet.getRange(firstDataRow, 1, lastRow - firstDataRow + 1, lastCol);
  var bgs = range.getBackgrounds();
  var green = CONFIG.GREEN.toLowerCase();
  var cleared = 0;
  for (var r = 0; r < bgs.length; r++) {
    for (var c = 0; c < bgs[r].length; c++) {
      if (String(bgs[r][c]).toLowerCase() === green) { bgs[r][c] = null; cleared++; }
    }
  }
  range.setBackgrounds(bgs);
  ss.toast('Cleared green highlight from ' + cleared + ' cell(s).', 'JCS Tools', 5);
}

/** Maps the configured header text to 1-based column numbers. */
function resolveColumns_(sheet) {
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(CONFIG.HEADER_ROW, 1, 1, lastCol).getValues()[0];
  var find = function (name) {
    for (var i = 0; i < headers.length; i++) {
      if (String(headers[i]).trim().toLowerCase() === name.trim().toLowerCase()) return i + 1;
    }
    throw new Error('Column "' + name + '" not found in row ' + CONFIG.HEADER_ROW + '.');
  };
  return { sku: find(CONFIG.SKU_HEADER), status: find(CONFIG.STATUS_HEADER) };
}

/**
 * Queries Shopify for products whose total inventory is 0 and returns
 * an object keyed by upper-cased SKU for O(1) lookup.
 */
function fetchSoldOutSkus_() {
  var props = PropertiesService.getScriptProperties();
  var store = props.getProperty('SHOPIFY_STORE');
  var token = props.getProperty('SHOPIFY_TOKEN');
  if (!store || !token) {
    throw new Error('Set SHOPIFY_STORE and SHOPIFY_TOKEN in Project Settings > Script properties.');
  }
  var url = 'https://' + store + '/admin/api/' + CONFIG.SHOPIFY_API_VERSION + '/graphql.json';

  var query =
    'query($first:Int!,$after:String,$q:String!){' +
    '  products(first:$first, after:$after, query:$q){' +
    '    pageInfo{ hasNextPage endCursor }' +
    '    nodes{ totalInventory tracksInventory' +
    '      variants(first:100){ nodes{ sku } } } } }';

  var soldOut = {};
  var after = null;
  var guard = 0;
  do {
    var payload = {
      query: query,
      variables: {
        first: 100,
        after: after,
        q: (CONFIG.PRODUCT_STATUS === 'any') ? '' : ('status:' + CONFIG.PRODUCT_STATUS)
      }
    };
    var res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: { 'X-Shopify-Access-Token': token },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    var code = res.getResponseCode();
    var body = JSON.parse(res.getContentText() || '{}');
    if (code !== 200 || body.errors) {
      throw new Error('Shopify API error (' + code + '): ' + res.getContentText());
    }
    var conn = body.data.products;
    conn.nodes.forEach(function (p) {
      // Only treat inventory-tracked products with 0 total on-hand as sold out.
      if (p.tracksInventory && Number(p.totalInventory) <= 0) {
        p.variants.nodes.forEach(function (v) {
          if (v.sku) soldOut[String(v.sku).trim().toUpperCase()] = true;
        });
      }
    });
    after = conn.pageInfo.hasNextPage ? conn.pageInfo.endCursor : null;
    guard++;
  } while (after && guard < 200); // safety cap ~20k products

  return soldOut;
}
