set -euo pipefail
: "${SEO_SECRET:?Missing callback secret}"
curl --fail --silent --show-error --max-time 30 --retry 2 \
  -H "x-seo-callback: $SEO_SECRET" -H 'Content-Type: application/json' \
  --data "$(jq -nc --arg action "$1" --arg ticket "$2" '{action:$action,ticket:$ticket}')" \
  "${SEO_URL%/}/functions/v1/catalog-seo"
