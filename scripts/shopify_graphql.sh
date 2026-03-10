#!/usr/bin/env bash
#
# Helper script for making Shopify Admin GraphQL API calls.
#
# Usage:
#   bash shopify_graphql.sh --query '<graphql>'                          # uses env vars
#   bash shopify_graphql.sh --store <store> --token <token> --query '<graphql>'
#   bash shopify_graphql.sh --query '<graphql>' --variables '<json>'
#
# Environment variables (used as defaults when --store/--token are not passed):
#   SHOPIFY_STORE_URL      - e.g., my-store.myshopify.com
#   SHOPIFY_ACCESS_TOKEN   - e.g., shpat_xxxxx
#
# Examples:
#   # With env vars set:
#   bash shopify_graphql.sh --query '{ shop { name } }'
#
#   # With explicit credentials:
#   bash shopify_graphql.sh --store my-store.myshopify.com --token shpat_xxx --query '{ shop { name } }'
#
#   # With variables:
#   bash shopify_graphql.sh --query 'mutation($input: ProductInput!) { productCreate(input: $input) { product { id title } userErrors { field message } } }' \
#     --variables '{"input": {"title": "New Product"}}'

set -euo pipefail

API_VERSION="2025-01"
STORE="${SHOPIFY_STORE_URL:-}"
TOKEN="${SHOPIFY_ACCESS_TOKEN:-}"
QUERY=""
VARIABLES=""

while [[ $# -gt 0 ]]; do
  case $1 in
    --store) STORE="$2"; shift 2 ;;
    --token) TOKEN="$2"; shift 2 ;;
    --query) QUERY="$2"; shift 2 ;;
    --variables) VARIABLES="$2"; shift 2 ;;
    --api-version) API_VERSION="$2"; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

if [[ -z "$STORE" ]]; then
  echo "Error: Store URL required. Pass --store or set SHOPIFY_STORE_URL env var." >&2
  exit 1
fi
if [[ -z "$TOKEN" ]]; then
  echo "Error: Access token required. Pass --token or set SHOPIFY_ACCESS_TOKEN env var." >&2
  exit 1
fi
if [[ -z "$QUERY" ]]; then
  echo "Error: --query is required." >&2
  exit 1
fi

# Strip protocol if provided
STORE="${STORE#https://}"
STORE="${STORE#http://}"
# Strip trailing slash
STORE="${STORE%/}"

ENDPOINT="https://${STORE}/admin/api/${API_VERSION}/graphql.json"

# Build the JSON body
if [[ -n "$VARIABLES" ]]; then
  BODY=$(jq -n --arg q "$QUERY" --argjson v "$VARIABLES" '{"query": $q, "variables": $v}')
else
  BODY=$(jq -n --arg q "$QUERY" '{"query": $q}')
fi

# Make the request
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$ENDPOINT" \
  -H "X-Shopify-Access-Token: ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d "$BODY")

# Split response body and status code
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
RESPONSE_BODY=$(echo "$RESPONSE" | sed '$d')

if [[ "$HTTP_CODE" -ge 400 ]]; then
  echo "HTTP Error $HTTP_CODE:" >&2
  echo "$RESPONSE_BODY" >&2
  exit 1
fi

# Pretty-print if jq is available
if command -v jq &>/dev/null; then
  echo "$RESPONSE_BODY" | jq .
else
  echo "$RESPONSE_BODY"
fi
