#!/usr/bin/env bash
# verify-release.sh - Mandatory release verification gate
#
# Simulates what a user gets: scaffold a project with the packed create-okcms,
# install the packed @oktis-works/okcms, run `dev:all` and check that
# migrations run, the database has tables and the server answers /health.
# Both packages are packed locally, so the check covers the current code.

set -euo pipefail

echo "🔍 Starting release verification..."
echo "=================================="

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

PACK_DIR="$(mktemp -d)"
TEST_ROOT="$(mktemp -d)"
PROJECT_NAME="verify-test"
PROJECT_DIR="$TEST_ROOT/$PROJECT_NAME"
DEV_PID=""
SERVER_READY=0
# A dedicated port keeps the gate independent from a dev server the user may
# already have running on 3000.
GATE_PORT="${GATE_PORT:-3311}"
BASE_URL="http://localhost:$GATE_PORT"

cleanup() {
    echo "🧹 Cleaning up test artifacts..."
    if [ -n "$DEV_PID" ]; then
        kill -TERM "-$DEV_PID" 2>/dev/null || true
        wait "$DEV_PID" 2>/dev/null || true
    fi
    if [ -d "$PROJECT_DIR" ]; then
        (cd "$PROJECT_DIR" && docker compose down -v --remove-orphans >/dev/null 2>&1 || true)
    fi
    rm -rf "$PACK_DIR" "$TEST_ROOT"
}
trap cleanup EXIT

echo "🔨 Building packages..."
(cd "$REPO_ROOT/packages/cms" && bun run build >/dev/null)
(cd "$REPO_ROOT/packages/create-okcms" && bun run build >/dev/null)

# A bundle that embeds the build path works on this machine and fails for
# users, so reject it before packing.
echo "🔎 Checking the bundle for absolute build paths..."
if grep -qF "$REPO_ROOT" "$REPO_ROOT/packages/create-okcms/dist/index.js"; then
    echo "❌ FAIL: create-okcms dist embeds the build path $REPO_ROOT"
    exit 1
fi

echo "📦 Packing packages..."
CMS_TGZ="$PACK_DIR/$(cd "$REPO_ROOT/packages/cms" && npm pack --pack-destination "$PACK_DIR" | tail -1)"
CREATE_TGZ="$PACK_DIR/$(cd "$REPO_ROOT/packages/create-okcms" && npm pack --pack-destination "$PACK_DIR" | tail -1)"

# The published CLI is installed from a tarball, like bunx does.
echo "🏗️  Creating project with the packed create-okcms..."
mkdir -p "$TEST_ROOT/harness"
cd "$TEST_ROOT/harness"
printf '{"name":"harness","private":true}\n' > package.json
bun add "$CREATE_TGZ" >/dev/null 2>&1
cd "$TEST_ROOT"
"$TEST_ROOT/harness/node_modules/.bin/create-okcms" "$PROJECT_NAME" --template=default --skip-install --no-git

if [ ! -f "$PROJECT_DIR/package.json" ]; then
    echo "❌ FAIL: scaffold did not create package.json"
    exit 1
fi

if [ ! -f "$PROJECT_DIR/themes/default/theme.json" ]; then
    echo "❌ FAIL: scaffold did not copy the default theme"
    exit 1
fi

CURRENT_VERSION="$(node -p "require('$REPO_ROOT/packages/cms/package.json').version")"
SCAFFOLD_OKCMS_SPEC="$(node -p "require('$PROJECT_DIR/package.json').dependencies['@oktis-works/okcms']")"
SCAFFOLD_PROJECT_VERSION="$(node -p "require('$PROJECT_DIR/package.json').version")"
if [ "$SCAFFOLD_OKCMS_SPEC" != "^$CURRENT_VERSION" ]; then
    echo "❌ FAIL: scaffold okcms spec is \"$SCAFFOLD_OKCMS_SPEC\" (expected \"^$CURRENT_VERSION\")"
    exit 1
fi
if [ "$SCAFFOLD_PROJECT_VERSION" != "$CURRENT_VERSION" ]; then
    echo "❌ FAIL: scaffold project version is \"$SCAFFOLD_PROJECT_VERSION\" (expected \"$CURRENT_VERSION\")"
    exit 1
fi
echo "✅ Scaffold pins okcms to ^$CURRENT_VERSION and tracks project version"

cd "$PROJECT_DIR"

# Install the local build, not the last npm release, so this gate tests the
# code that is about to be published.
echo "🔗 Using local @oktis-works/okcms build..."
CMS_TGZ="$CMS_TGZ" bun -e "const fs = require('fs'); const p = JSON.parse(fs.readFileSync('package.json', 'utf8')); p.dependencies['@oktis-works/okcms'] = 'file:' + process.env.CMS_TGZ; fs.writeFileSync('package.json', JSON.stringify(p, null, 2) + '\n');"

echo "📦 Installing dependencies..."
bun install

echo "🧹 Resetting docker volumes..."
docker compose down -v --remove-orphans >/dev/null 2>&1 || true

LOG="$TEST_ROOT/devall.log"
echo "🐳 Running dev:all (timeout 240s)..."
setsid timeout 240 bun run dev:all --port "$GATE_PORT" > "$LOG" 2>&1 &
DEV_PID=$!

DEADLINE=$((SECONDS + 240))
while [ "$SECONDS" -lt "$DEADLINE" ]; do
    if grep -q "Server running on" "$LOG" 2>/dev/null && curl -fsS "$BASE_URL/health" >/dev/null 2>&1; then
        SERVER_READY=1
        break
    fi
    if grep -qE "Migration failed|Failed to start server|exited with code [1-9]|Dev:all falhou|^error: |Error: " "$LOG" 2>/dev/null; then
        break
    fi
    if ! kill -0 "$DEV_PID" 2>/dev/null; then
        break
    fi
    sleep 2
done

echo "📜 Last dev:all output:"
tail -40 "$LOG"

if [ "$SERVER_READY" -ne 1 ]; then
    echo "❌ FAIL: dev server did not start"
    exit 1
fi

echo "✅ Dev server started"

READY_STATUS="$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/health/ready")"
if [ "$READY_STATUS" != "200" ]; then
    echo "❌ FAIL: /health/ready returned $READY_STATUS (expected 200)"
    exit 1
fi
OPENAPI_STATUS="$(curl -s -o "$TEST_ROOT/openapi.json" -w '%{http_code}' "$BASE_URL/api/openapi.json")"
if [ "$OPENAPI_STATUS" != "200" ] || ! grep -q '"/api/v1/content"' "$TEST_ROOT/openapi.json"; then
    echo "❌ FAIL: OpenAPI contract is unavailable or missing the content resource"
    exit 1
fi
echo "✅ Readiness and OpenAPI contract respond"

TABLES="$(docker compose exec -T postgres psql -U postgres -d "$PROJECT_NAME" -tAc "select count(*) from information_schema.tables where table_schema = 'public'")"
if [ "${TABLES:-0}" -lt 10 ]; then
    echo "❌ FAIL: expected migrated tables, found ${TABLES:-0}"
    exit 1
fi
echo "✅ Database migrated ($TABLES tables)"

echo "🌱 Checking seed data..."
POST_PAGE_COUNT="$(docker compose exec -T postgres psql -U postgres -d "$PROJECT_NAME" -tAc "select count(*) from content_types where slug in ('post','page')")"
if [ "${POST_PAGE_COUNT:-0}" -ne 2 ]; then
    echo "❌ FAIL: expected content types post and page, found ${POST_PAGE_COUNT:-0}"
    exit 1
fi
ADMIN_COUNT="$(docker compose exec -T postgres psql -U postgres -d "$PROJECT_NAME" -tAc "select count(*) from users where email = 'admin@okcms.local'")"
if [ "${ADMIN_COUNT:-0}" -ne 1 ]; then
    echo "❌ FAIL: expected the seeded admin user, found ${ADMIN_COUNT:-0}"
    exit 1
fi
SEED_MARKER="$(docker compose exec -T postgres psql -U postgres -d "$PROJECT_NAME" -tAc "select option_value from options where option_key = 'seed.version'")"
if [ -z "${SEED_MARKER:-}" ]; then
    echo "❌ FAIL: seed.version marker is missing"
    exit 1
fi
if grep -q "Could not import translations" "$LOG" 2>/dev/null; then
    echo "❌ FAIL: seed reported translation catalog import errors"
    exit 1
fi
echo "✅ Seed data present (post, page, admin user, seed $SEED_MARKER)"

# i18n catalog regressions: migration seed rows and the
# CSRF-exempt public webhook/catalog endpoints.
echo "🌐 Checking i18n catalogs..."
CMS_STRINGS="$(docker compose exec -T postgres psql -U postgres -d "$PROJECT_NAME" -tAc "select count(*) from locale_strings where namespace = 'cms' and locale = 'en'")"
if [ "${CMS_STRINGS:-0}" -lt 980 ]; then
    echo "❌ FAIL: expected at least 980 cms/en strings, found ${CMS_STRINGS:-0}"
    exit 1
fi
I18N_STATUS="$(curl -s -o "$TEST_ROOT/i18n.json" -w '%{http_code}' "$BASE_URL/api/v1/i18n/translations/en?namespaces=cms")"
if [ "$I18N_STATUS" != "200" ] || ! grep -q '"cms.nav.translations"' "$TEST_ROOT/i18n.json"; then
    echo "❌ FAIL: public merged catalog is unavailable or missing cms keys"
    exit 1
fi
WEBHOOK_STATUS="$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' "$BASE_URL/api/v1/i18n/webhooks/weblate")"
if [ "$WEBHOOK_STATUS" = "403" ] || [ "$WEBHOOK_STATUS" = "404" ]; then
    echo "❌ FAIL: Weblate webhook returned $WEBHOOK_STATUS (expected CSRF exemption)"
    exit 1
fi
echo "✅ i18n catalogs and webhook route respond (cms=$CMS_STRINGS)"

# Every t() key the admin uses must exist in the catalog this gate migrated
# and seeded; missing keys or invalid ICU strings fail the release.
echo "🔍 Validating translation keys against the catalog..."
GATE_DB_URL="$(grep -E '^DATABASE_URL=' "$PROJECT_DIR/.env" | tail -1 | cut -d= -f2- | tr -d '"' || true)"
if [ -z "$GATE_DB_URL" ]; then
    echo "❌ FAIL: could not read DATABASE_URL from the scaffolded project"
    exit 1
fi
if ! (cd "$REPO_ROOT/packages/cms" && DATABASE_URL="$GATE_DB_URL" bun run src/cli/index.ts i18n:validate --namespace cms); then
    echo "❌ FAIL: i18n:validate reported missing or invalid keys"
    exit 1
fi
echo "✅ All admin translation keys exist in the catalog"

# Theme + admin regressions (2.1.30). These were invisible to the old gate,
# which only checked /health and the table count.
echo "🎨 Checking theme assets..."
CSS_STATUS="$(curl -s -o "$TEST_ROOT/theme.css" -w '%{http_code}' "$BASE_URL"/themes/default/theme.css)"
if [ "$CSS_STATUS" != "200" ]; then
    echo "❌ FAIL: /themes/default/theme.css returned $CSS_STATUS (expected 200)"
    exit 1
fi
if grep -qE '@import "tailwindcss"|@apply ' "$TEST_ROOT/theme.css"; then
    echo "❌ FAIL: /themes/default/theme.css returned raw Tailwind source instead of compiled CSS"
    exit 1
fi

# In dev the main server proxies /themes/* to the Vite dev server, so the
# browser receives transformed modules (no bare react import).
curl -s "$BASE_URL"/themes/default/src/main.tsx -o "$TEST_ROOT/client-entry.js"
if grep -qE "from ?[\"']react[\"']" "$TEST_ROOT/client-entry.js"; then
    echo "❌ FAIL: theme client entry keeps a bare react import; the browser cannot resolve it"
    exit 1
fi

MISSING_ASSET="$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL"/themes/default/missing.css)"
if [ "$MISSING_ASSET" != "404" ]; then
    echo "❌ FAIL: missing theme asset returned $MISSING_ASSET (expected 404)"
    exit 1
fi

echo "📄 Checking the 404 page..."
NOT_FOUND_STATUS="$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL"/nao-existe-verify)"
if [ "$NOT_FOUND_STATUS" != "200" ]; then
    echo "❌ FAIL: 404 page returned $NOT_FOUND_STATUS (expected 200)"
    exit 1
fi

ADMIN_STATUS="$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL"/admin/)"
if [ "$ADMIN_STATUS" != "200" ]; then
    echo "❌ FAIL: /admin/ returned $ADMIN_STATUS (expected 200)"
    exit 1
fi

echo "✅ Theme, 404 page and admin shell respond"

# Real browser check (theme hydration + admin sign-in) when Playwright is set up.
if [ -d "$REPO_ROOT/node_modules/@playwright/test" ]; then
    echo "🌐 Seeding demo data for the browser check..."
    (cd "$PROJECT_DIR" && bunx okcms db:seed >/dev/null 2>&1) || echo "⚠️  Could not seed demo data; the browser check only verifies the sign-in form"

    echo "🌐 Running browser e2e..."
    if ! (cd "$REPO_ROOT" && bun scripts/e2e-browser.mjs "$BASE_URL"); then
        echo "❌ FAIL: browser e2e failed"
        exit 1
    fi
else
    echo "⚠️  @playwright/test not installed; skipping browser e2e"
fi

echo "✅ SUCCESS: release verification passed"
