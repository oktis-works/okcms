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
setsid timeout 240 bun run dev:all > "$LOG" 2>&1 &
DEV_PID=$!

DEADLINE=$((SECONDS + 240))
while [ "$SECONDS" -lt "$DEADLINE" ]; do
    if grep -q "Server running on" "$LOG" 2>/dev/null && curl -fsS http://localhost:3000/health >/dev/null 2>&1; then
        SERVER_READY=1
        break
    fi
    if grep -qE "Migration failed|Failed to start server|exited with code [1-9]|Dev:all falhou|error:" "$LOG" 2>/dev/null; then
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

TABLES="$(docker compose exec -T postgres psql -U postgres -d "$PROJECT_NAME" -tAc "select count(*) from information_schema.tables where table_schema = 'public'")"
if [ "${TABLES:-0}" -lt 10 ]; then
    echo "❌ FAIL: expected migrated tables, found ${TABLES:-0}"
    exit 1
fi
echo "✅ Database migrated ($TABLES tables)"

echo "✅ SUCCESS: release verification passed"
