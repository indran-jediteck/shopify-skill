# Shopify Admin Skill for Claude Code

A Claude Code skill that lets you manage your Shopify store directly from the terminal. Connect with your Admin API credentials and use natural language to handle products, orders, customers, inventory, discounts, and more — all powered by Shopify's GraphQL Admin API.

## Installation

```bash
claude install github:indran-jediteck/shopify-skill
```

## Prerequisites

Before using this skill, you'll need:

1. **A Shopify store** — any plan works (including development stores)
2. **An Admin API access token** — here's how to get one:

### Getting Your Access Token

1. Log in to your Shopify admin (`your-store.myshopify.com/admin`)
2. Go to **Settings** → **Apps and sales channels** → **Develop apps**
3. Click **Create an app** and give it a name (e.g., "Claude Code")
4. Click **Configure Admin API scopes** and enable the scopes you need:

| Scope | What it allows |
|-------|---------------|
| `read_products`, `write_products` | View and manage products, variants, images |
| `read_orders`, `write_orders` | View and manage orders, fulfillments, refunds |
| `read_customers`, `write_customers` | View and manage customer records |
| `read_inventory`, `write_inventory` | View and adjust stock levels |
| `read_discounts`, `write_discounts` | View and create discount codes |
| `read_content`, `write_content` | Manage metafields and custom data |

5. Click **Install app** and copy the **Admin API access token** (starts with `shpat_`)

> **Important:** The token is only shown once. Save it somewhere safe.

### Connecting Your Store

**Option A: Environment variables (recommended)**

Set these once and never think about it again:

```bash
export SHOPIFY_STORE_URL="your-store.myshopify.com"
export SHOPIFY_ACCESS_TOKEN="shpat_your_token_here"
```

Add them to your `~/.zshrc` or `~/.bashrc` to make them permanent:

```bash
echo 'export SHOPIFY_STORE_URL="your-store.myshopify.com"' >> ~/.zshrc
echo 'export SHOPIFY_ACCESS_TOKEN="shpat_your_token_here"' >> ~/.zshrc
source ~/.zshrc
```

**Option B: Pass in your prompt**

Include your store URL and token directly in your message. The skill will pick them up automatically:

```
List all products on my-store.myshopify.com (token: shpat_xxxxx)
```

**Option C: Let Claude ask you**

Just describe what you want. If no credentials are found, Claude will ask you for them.

## Usage

Once installed, just talk to Claude naturally about your Shopify store. The skill activates automatically when it detects Shopify-related requests.

### Example Prompts

**Products:**
```
Add a new product called "Summer Hoodie" with sizes S/M/L/XL in Black and Navy,
priced at $49.99.
```

```
List all active products in my store and show me their prices and stock levels.
```

```
Update the price of all products with vendor "OldBrand" to have a 20% compare-at markup.
```

**Orders:**
```
Show me all unfulfilled orders from the past week with customer details.
```

```
Cancel order #1042 and notify the customer. Reason: customer request.
```

```
Create a refund for order #1038 — the customer returned the blue hoodie (quantity 1).
```

**Customers:**
```
Look up the customer with email john@example.com and show me their order history.
```

```
Create a new customer: Jane Smith, jane@example.com, 555-0123,
address: 42 Main St, Springfield, IL 62701.
```

**Inventory:**
```
Add 50 units of SKU "HOODIE-BLK-M" at the main warehouse location.
```

```
Show me all products that are low on stock (less than 10 units).
```

**Discounts:**
```
Create a 15% off discount code SUMMER15 valid until August 31,
limited to one use per customer.
```

```
Set up an automatic 10% discount on all orders over $100.
```

**Collections:**
```
Create a "New Arrivals" collection and add the 5 most recently created products to it.
```

**Metafields:**
```
Add a "care_instructions" metafield to product ID 123456 with value "Machine wash cold".
```

## What's Included

```
shopify-skill/
├── SKILL.md                      # Main skill instructions
├── references/
│   └── graphql-templates.md      # 30+ ready-to-use GraphQL queries & mutations
└── scripts/
    └── shopify_graphql.sh        # Helper script for API calls
```

- **SKILL.md** — The core skill file. Covers authentication, the API endpoint format, rate limiting, pagination, error handling, and what operations are supported across all domains.
- **graphql-templates.md** — Copy-paste GraphQL templates for every common operation: CRUD for products/orders/customers, variant management, inventory adjustments, discount creation, metafield operations, and bulk operations.
- **shopify_graphql.sh** — A bash helper that wraps `curl` calls with proper headers, JSON body construction (via `jq`), and error handling. The skill uses this automatically so you don't have to write raw curl commands.

## How It Works

When you describe a Shopify task, Claude will:

1. **Verify the connection** — runs a quick `{ shop { name } }` query to confirm your credentials work
2. **Choose the right approach** — picks the appropriate GraphQL query or mutation from the templates
3. **Execute via the helper script** — constructs and runs the API call with proper auth headers
4. **Handle errors** — checks for both HTTP errors and Shopify `userErrors` in mutation responses
5. **Paginate if needed** — uses cursor-based pagination for large result sets

All API calls go through Shopify's **GraphQL Admin API** (version 2025-01), which is Shopify's recommended and most efficient API.

## Requirements

- **Claude Code** — install from [claude.ai/claude-code](https://claude.ai/claude-code)
- **`jq`** — the helper script uses `jq` for JSON processing. Install with:
  - macOS: `brew install jq`
  - Ubuntu/Debian: `sudo apt install jq`
  - Windows (WSL): `sudo apt install jq`
- **`curl`** — pre-installed on most systems

## Security Notes

- **Never commit your access token** to version control. Pass it directly in your prompts or set it as an environment variable.
- **Use the minimum scopes needed** — only enable the API scopes your tasks require.
- **Test on a development store first** if you're experimenting with write operations (creating/updating/deleting products, orders, etc.).
- The skill never stores your credentials. They're used only for the duration of the API call.

## Rate Limits

Shopify's GraphQL API uses cost-based throttling (not simple request limits). You get 1,000 cost points that refill at 50 points/second. Most queries cost 5-20 points, so normal usage won't hit limits. For bulk operations (1000+ items), the skill uses Shopify's dedicated Bulk Operations API.

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `403 Forbidden` | Your access token doesn't have the required scope. Go to your app settings and enable the missing scope. |
| `401 Unauthorized` | Token is invalid or expired. Generate a new one from your app settings. |
| `404 Not Found` | Check your store URL — it should be `your-store.myshopify.com` (not the custom domain). |
| `THROTTLED` error | You've hit the rate limit. Wait a few seconds and retry. |
| `jq: command not found` | Install jq: `brew install jq` (macOS) or `sudo apt install jq` (Linux). |

## Contributing

Issues and PRs welcome at [github.com/indran-jediteck/shopify-skill](https://github.com/indran-jediteck/shopify-skill).

## License

MIT
