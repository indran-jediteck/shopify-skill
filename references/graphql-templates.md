# Shopify GraphQL Templates

Ready-to-use queries and mutations for common Shopify operations. Copy these directly — just fill in the variables.

## Table of Contents

1. [Shop & Auth Check](#shop--auth-check)
2. [Products](#products)
3. [Orders](#orders)
4. [Customers](#customers)
5. [Collections](#collections)
6. [Inventory](#inventory)
7. [Discounts](#discounts)
8. [Metafields](#metafields)
9. [Bulk Operations](#bulk-operations)

---

## Shop & Auth Check

Use this first to verify the connection works.

```graphql
{
  shop {
    name
    email
    myshopifyDomain
    plan { displayName }
    currencyCode
  }
}
```

---

## Products

### List Products

```graphql
query GetProducts($first: Int!, $after: String, $query: String) {
  products(first: $first, after: $after, query: $query, sortKey: TITLE) {
    edges {
      cursor
      node {
        id
        title
        handle
        vendor
        productType
        status
        variants(first: 10) {
          edges {
            node {
              id
              title
              sku
              price
              compareAtPrice
              inventoryQuantity
            }
          }
        }
        images(first: 5) {
          edges {
            node { id src altText }
          }
        }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}
```

**Filter examples for `$query`:**
- `"status:active"` — only active products
- `"vendor:Nike"` — by vendor
- `"product_type:Shoes"` — by type
- `"title:*hoodie*"` — title search
- `"updated_at:>2024-01-01"` — recently updated

### Get Product by ID

```graphql
query GetProduct($id: ID!) {
  product(id: $id) {
    id title description descriptionHtml vendor handle status productType
    variants(first: 100) {
      edges {
        node {
          id title sku price compareAtPrice weight weightUnit barcode
          inventoryItem { id tracked }
        }
      }
    }
    images(first: 50) {
      edges { node { id src altText width height } }
    }
    metafields(first: 20) {
      edges { node { id namespace key value type } }
    }
  }
}
```

### Create Product

```graphql
mutation CreateProduct($input: ProductInput!) {
  productCreate(input: $input) {
    product { id title handle status }
    userErrors { field message }
  }
}
```

Variables:
```json
{
  "input": {
    "title": "New Product",
    "descriptionHtml": "<p>Description here</p>",
    "vendor": "Your Brand",
    "productType": "Accessories",
    "status": "DRAFT"
  }
}
```

### Update Product

```graphql
mutation UpdateProduct($input: ProductInput!) {
  productUpdate(input: $input) {
    product { id title }
    userErrors { field message }
  }
}
```

Variables — include the `id` and only the fields you want to change:
```json
{
  "input": {
    "id": "gid://shopify/Product/123456",
    "title": "Updated Title"
  }
}
```

### Delete Product

```graphql
mutation DeleteProduct($input: ProductDeleteInput!) {
  productDelete(input: $input) {
    deletedProductId
    userErrors { field message }
  }
}
```

### Create Variants (Bulk)

```graphql
mutation CreateVariants($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
  productVariantsBulkCreate(productId: $productId, variants: $variants) {
    productVariants { id title sku price }
    userErrors { field message }
  }
}
```

Variables:
```json
{
  "productId": "gid://shopify/Product/123456",
  "variants": [
    {
      "price": "29.99",
      "sku": "RED-SM",
      "optionValues": [
        { "optionName": "Color", "name": "Red" },
        { "optionName": "Size", "name": "Small" }
      ]
    }
  ]
}
```

### Update Variants (Bulk)

```graphql
mutation UpdateVariants($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
  productVariantsBulkUpdate(productId: $productId, variants: $variants) {
    productVariants { id title sku price }
    userErrors { field message }
  }
}
```

### ProductSet (Idempotent Create/Update)

Newer mutation — creates if the product doesn't exist, updates if it does. Great for syncing from external systems.

```graphql
mutation ProductSet($input: ProductSetInput!) {
  productSet(input: $input) {
    product { id title handle }
    userErrors { field message }
  }
}
```

---

## Orders

### List Orders

```graphql
query GetOrders($first: Int!, $after: String, $query: String) {
  orders(first: $first, after: $after, query: $query, sortKey: PROCESSED_AT, reverse: true) {
    edges {
      cursor
      node {
        id name orderNumber email
        createdAt
        displayFinancialStatus
        displayFulfillmentStatus
        totalPriceSet { shopMoney { amount currencyCode } }
        customer { id firstName lastName email }
        lineItems(first: 10) {
          edges {
            node { id title quantity variantTitle sku }
          }
        }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}
```

**Filter examples for `$query`:**
- `"financial_status:paid"` — paid orders
- `"fulfillment_status:unshipped"` — unfulfilled
- `"status:open"` — open orders
- `"email:customer@example.com"` — by email
- `"created_at:>2024-01-01"` — date range

### Get Order by ID

```graphql
query GetOrder($id: ID!) {
  order(id: $id) {
    id name orderNumber email phone
    createdAt displayFinancialStatus displayFulfillmentStatus
    customer {
      id firstName lastName email
      addresses { address1 city province zip country }
    }
    subtotalPriceSet { shopMoney { amount currencyCode } }
    totalTaxSet { shopMoney { amount currencyCode } }
    totalPriceSet { shopMoney { amount currencyCode } }
    lineItems(first: 50) {
      edges {
        node { id title quantity sku variantTitle product { id title } }
      }
    }
    fulfillments { id status createdAt trackingInfo { number company url } }
    shippingAddress { address1 address2 city province zip country }
  }
}
```

### Cancel Order

```graphql
mutation CancelOrder($input: OrderCancelInput!) {
  orderCancel(input: $input) {
    order { id displayFinancialStatus }
    userErrors { field message }
  }
}
```

Variables:
```json
{
  "input": {
    "id": "gid://shopify/Order/123456",
    "notifyCustomer": true,
    "restock": true,
    "reason": "CUSTOMER",
    "staffNote": "Customer requested cancellation"
  }
}
```

Reason options: `CUSTOMER`, `FRAUD`, `INVENTORY`, `DECLINED`, `OTHER`

### Create Fulfillment

```graphql
mutation CreateFulfillment($input: FulfillmentInput!) {
  fulfillmentCreate(input: $input) {
    fulfillment { id status }
    userErrors { field message }
  }
}
```

### Create Refund

```graphql
mutation CreateRefund($input: RefundInput!) {
  refundCreate(input: $input) {
    refund {
      id
      totalRefundedSet { shopMoney { amount currencyCode } }
    }
    userErrors { field message }
  }
}
```

Variables:
```json
{
  "input": {
    "orderId": "gid://shopify/Order/123456",
    "refundLineItems": [
      { "lineItemId": "gid://shopify/LineItem/789", "quantity": 1, "restockType": "RETURN" }
    ],
    "note": "Defective item returned"
  }
}
```

---

## Customers

### List Customers

```graphql
query GetCustomers($first: Int!, $after: String, $query: String) {
  customers(first: $first, after: $after, query: $query) {
    edges {
      cursor
      node {
        id firstName lastName email phone
        createdAt
        ordersCount
        totalSpent
        addresses { address1 city province zip country isDefault }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}
```

### Get Customer by ID

```graphql
query GetCustomer($id: ID!) {
  customer(id: $id) {
    id firstName lastName email phone
    defaultAddress { address1 address2 city province zip country }
    orders(first: 10) {
      edges {
        node { id name totalPriceSet { shopMoney { amount } } createdAt }
      }
    }
    metafields(first: 10) {
      edges { node { namespace key value type } }
    }
  }
}
```

### Create Customer

```graphql
mutation CreateCustomer($input: CustomerInput!) {
  customerCreate(input: $input) {
    customer { id firstName lastName email }
    userErrors { field message }
  }
}
```

### Update Customer

```graphql
mutation UpdateCustomer($input: CustomerInput!) {
  customerUpdate(input: $input) {
    customer { id firstName lastName email }
    userErrors { field message }
  }
}
```

---

## Collections

### List Collections

```graphql
query GetCollections($first: Int!, $after: String) {
  collections(first: $first, after: $after) {
    edges {
      node {
        id title handle description productsCount
        products(first: 5) { edges { node { id title } } }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}
```

### Create Collection

```graphql
mutation CreateCollection($input: CollectionInput!) {
  collectionCreate(input: $input) {
    collection { id title handle }
    userErrors { field message }
  }
}
```

### Add Products to Collection

```graphql
mutation AddProductsToCollection($id: ID!, $productIds: [ID!]!) {
  collectionAddProducts(id: $id, productIds: $productIds) {
    collection { id title productsCount }
    userErrors { field message }
  }
}
```

Only works with **manual** collections. Smart collections use rules and auto-populate.

---

## Inventory

### Adjust Quantities

Delta-based — add or subtract from current stock. Not absolute values.

```graphql
mutation AdjustInventory($input: InventoryAdjustQuantitiesInput!) {
  inventoryAdjustQuantities(input: $input) {
    inventoryAdjustmentGroup {
      reason
      changes { name delta }
    }
    userErrors { field message }
  }
}
```

Variables:
```json
{
  "input": {
    "reason": "correction",
    "name": "available",
    "referenceDocumentUri": "logistics://warehouse/adj/2024-03",
    "changes": [
      {
        "delta": 10,
        "inventoryItemId": "gid://shopify/InventoryItem/123",
        "locationId": "gid://shopify/Location/456"
      }
    ]
  }
}
```

Reason codes: `correction`, `damage`, `shrinkage`, `promotion`, `received`, `restock_return`

### Get Inventory Levels

```graphql
query GetInventoryLevels($inventoryItemId: ID!) {
  inventoryItem(id: $inventoryItemId) {
    id sku tracked
    inventoryLevels(first: 10) {
      edges {
        node {
          id
          location { id name }
          quantities(names: ["available", "committed", "on_hand"]) {
            name quantity
          }
        }
      }
    }
  }
}
```

---

## Discounts

### Create Discount Code (Fixed Amount)

```graphql
mutation CreateDiscount($input: DiscountCodeBasicInput!) {
  discountCodeBasicCreate(basicCodeDiscount: $input) {
    codeDiscountNode {
      id
      codeDiscount {
        ... on DiscountCodeBasic {
          title
          codes(first: 1) { nodes { code } }
          startsAt endsAt
        }
      }
    }
    userErrors { field message }
  }
}
```

Variables (fixed amount off):
```json
{
  "input": {
    "title": "$20 Off",
    "code": "SAVE20",
    "startsAt": "2024-06-01T00:00:00Z",
    "endsAt": "2024-12-31T23:59:59Z",
    "customerSelection": { "all": true },
    "customerGets": {
      "value": { "discountAmount": { "amount": "20", "appliesOnEachItem": false } },
      "items": { "all": true }
    },
    "appliesOncePerCustomer": true
  }
}
```

Variables (percentage off):
```json
{
  "input": {
    "title": "15% Off",
    "code": "WINTER15",
    "startsAt": "2024-12-01T00:00:00Z",
    "customerSelection": { "all": true },
    "customerGets": {
      "value": { "percentage": 0.15 },
      "items": { "all": true }
    }
  }
}
```

### Create Automatic Discount

```graphql
mutation CreateAutoDiscount($input: DiscountAutomaticBasicInput!) {
  discountAutomaticBasicCreate(automaticBasicDiscount: $input) {
    automaticDiscountNode { id }
    userErrors { field message }
  }
}
```

---

## Metafields

### Set Metafields (create or update)

Works on any resource — products, orders, customers, collections, etc.

```graphql
mutation SetMetafields($metafields: [MetafieldsSetInput!]!) {
  metafieldsSet(metafields: $metafields) {
    metafields { id namespace key value type }
    userErrors { field message }
  }
}
```

Variables:
```json
{
  "metafields": [
    {
      "ownerId": "gid://shopify/Product/123456",
      "namespace": "custom",
      "key": "material",
      "type": "single_line_text_field",
      "value": "Cotton"
    }
  ]
}
```

Common types: `single_line_text_field`, `multi_line_text_field`, `number_integer`, `number_decimal`, `boolean`, `json`, `date`, `url`, `color`

### Read Metafields

Query them as part of any resource:
```graphql
{
  product(id: "gid://shopify/Product/123") {
    metafields(first: 20, namespace: "custom") {
      edges { node { namespace key value type } }
    }
  }
}
```

---

## Bulk Operations

For large exports (1000+ items), use bulk operations instead of pagination.

### Start Bulk Query

```graphql
mutation {
  bulkOperationRunQuery(query: """
    {
      products {
        edges {
          node {
            id title vendor
            variants { edges { node { id sku price inventoryQuantity } } }
          }
        }
      }
    }
  """) {
    bulkOperation { id status }
    userErrors { field message }
  }
}
```

### Check Status

```graphql
{
  currentBulkOperation {
    id status errorCode objectCount fileSize url
  }
}
```

When `status` is `COMPLETED`, download the JSONL file from `url`.
