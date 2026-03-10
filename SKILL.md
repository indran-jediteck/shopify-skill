---
name: shopify
description: >
  Manage a Shopify store via the Admin GraphQL API. Use this skill whenever the user wants to
  interact with their Shopify store — products, orders, customers, collections, inventory,
  discounts, metafields, or any other store data. Trigger on mentions of Shopify, store management,
  e-commerce operations, product catalog, order fulfillment, or anything that involves reading or
  writing data to a Shopify storefront or admin. Even if the user doesn't say "Shopify" explicitly,
  use this skill if they reference their online store, SKUs, variants, fulfillment, or similar
  e-commerce concepts in a context where a Shopify store is involved.
---

# Shopify Admin Skill

This skill lets you connect to a Shopify store and perform admin operations using the GraphQL Admin API.

## Authentication

Before making any API calls, resolve the store credentials using this priority order:

### 1. Check environment variables (preferred)

Run this first:
```bash
echo "SHOPIFY_STORE_URL=${SHOPIFY_STORE_URL:-not set}" && echo "SHOPIFY_ACCESS_TOKEN=${SHOPIFY_ACCESS_TOKEN:-not set}"
```

If both are set, use them directly — no need to ask the user.

### 2. Check if the user provided credentials in their message

Look for a store URL (something like `xxx.myshopify.com`) and a token (starts with `shpat_`) in the user's prompt. If found, use those.

### 3. Ask the user

If neither env vars nor the message contain credentials, ask:

> "I need your Shopify store credentials to proceed. You can either:
>
> **Option A (recommended):** Set environment variables so you don't have to repeat them:
> ```bash
> export SHOPIFY_STORE_URL="your-store.myshopify.com"
> export SHOPIFY_ACCESS_TOKEN="shpat_your_token_here"
> ```
> Add these to your `~/.zshrc` or `~/.bashrc` to make them permanent.
>
> **Option B:** Tell me your store URL and access token and I'll use them for this session."

### Token scopes

The access token determines what you can do — it's scoped to specific permissions (read/write products, orders, etc.). If a request fails with a 403, the token likely lacks the required scope.

### Getting a token

The user creates a custom app in **Settings > Apps and sales channels > Develop apps**, configures the Admin API scopes they need, and copies the access token. For OAuth apps, the user provides the OAuth access token instead.

## Making API Calls

Use `curl` to hit the GraphQL endpoint. The endpoint format is:

```
https://{store}.myshopify.com/admin/api/2025-01/graphql.json
```

Every request needs these headers:
- `X-Shopify-Access-Token: {token}`
- `Content-Type: application/json`

### Basic curl pattern

```bash
curl -s -X POST \
  "https://{store}.myshopify.com/admin/api/2025-01/graphql.json" \
  -H "X-Shopify-Access-Token: {token}" \
  -H "Content-Type: application/json" \
  -d '{"query": "{ shop { name } }"}'
```

Always start with a simple `{ shop { name } }` query to verify the connection works before doing anything complex.

### Helper script

There's a helper script at `scripts/shopify_graphql.sh` that wraps the curl calls and handles the boilerplate. Use it like:

```bash
bash <skill-path>/scripts/shopify_graphql.sh \
  --store "my-store.myshopify.com" \
  --token "shpat_xxxxx" \
  --query '{ shop { name } }'
```

For mutations with variables:

```bash
bash <skill-path>/scripts/shopify_graphql.sh \
  --store "my-store.myshopify.com" \
  --token "shpat_xxxxx" \
  --query 'mutation($input: ProductInput!) { productCreate(input: $input) { product { id title } userErrors { field message } } }' \
  --variables '{"input": {"title": "New Product", "productType": "Accessories"}}'
```

## Rate Limiting

Shopify's GraphQL API uses **cost-based throttling**, not simple request counting. Each query has a calculated cost based on complexity. You get a bucket of 1,000 points that refills at 50 points/second.

Check the `extensions.cost` field in every response:
```json
{
  "extensions": {
    "cost": {
      "requestedQueryCost": 12,
      "actualQueryCost": 10,
      "throttleStatus": {
        "maximumAvailable": 1000,
        "currentlyAvailable": 990,
        "restoreRate": 50
      }
    }
  }
}
```

If you hit the limit, wait a moment and retry. For bulk operations (large data exports/imports), use Shopify's Bulk Operations API instead of paginating through thousands of results.

## Pagination

Shopify uses **cursor-based pagination**. Use `first`/`after` (forward) or `last`/`before` (backward):

```graphql
{
  products(first: 10, after: "cursor_value") {
    edges {
      cursor
      node { id title }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
```

Always check `pageInfo.hasNextPage` and use `pageInfo.endCursor` for the next page.

## Error Handling

GraphQL responses can contain errors at two levels:

1. **Top-level errors** — syntax issues, auth failures, invalid queries
2. **userErrors** in mutation responses — business logic failures (e.g., "Title can't be blank")

Always check both. The `userErrors` array is the most common source of actionable feedback.

## What You Can Do

The skill covers these domains. For detailed GraphQL queries and mutations, read `references/graphql-templates.md` — it has ready-to-use templates for all common operations.

### Products
Create, update, delete products. Manage variants (sizes, colors, etc.), images, pricing, and inventory. Use `productCreate`, `productUpdate`, `productDelete`, `productVariantsBulkCreate`, `productVariantsBulkUpdate`.

### Orders
View orders, track fulfillment status, cancel orders, create refunds. Use `orders` query, `orderCancel`, `refundCreate`, `fulfillmentCreate`.

### Customers
Look up customers, view their order history, create/update customer records. Use `customers` query, `customerCreate`, `customerUpdate`.

### Collections
Create manual or smart collections, add/remove products. Use `collectionCreate`, `collectionAddProducts`.

### Inventory
Adjust stock quantities at specific locations. Use `inventoryAdjustQuantities` (delta-based, not absolute).

### Discounts
Create discount codes (percentage or fixed amount), set conditions and limits. Use `discountCodeBasicCreate`, `discountAutomaticBasicCreate`.

### Metafields
Store custom data on any resource (products, orders, customers, etc.). Use `metafieldsSet` for standalone operations or include metafields inline with resource mutations.

### Store Info
Query shop details, locations, available shipping zones, and configuration with the `shop` query.

## Tips

- **Start small**: verify auth with `{ shop { name } }` before running mutations
- **Use `productSet`** for idempotent product creation/updates — it's a newer mutation that creates or updates based on whether the product exists
- **Prefer bulk operations** for large datasets (1000+ items) — individual queries will be slow and may hit rate limits
- **Always request `userErrors`** in mutations — they tell you exactly what went wrong
- **IDs are global** — Shopify uses GIDs like `gid://shopify/Product/12345`. You'll need these for mutations
- **Test in a development store** first if the user has one available
