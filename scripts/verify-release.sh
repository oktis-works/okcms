#!/usr/bin/env bash
# verify-release.sh - Mandatory release verification gate
# Runs full e2e test: create project, install, dev:all
# Must pass before any version bump or merge to main

set -euo pipefail

echo "🔍 Starting release verification..."
echo "=================================="

# Cleanup function
cleanup() {
    echo "🧹 Cleaning up test artifacts..."
    rm -rf /tmp/okcms-verify-test 2>/dev/null || true
    docker ps -aq --filter "name=test-" | xargs -r docker rm -f 2>/dev/null || true
    docker ps -aq --filter "name=postgres" --filter "name=redis" | xargs -r docker rm -f 2>/dev/null || true
}

trap cleanup EXIT

# Get the repository root - use script location as reference
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Build create-okcms locally
echo "🔨 Building create-okcms locally..."
cd "$REPO_ROOT/packages/create-okcms"
bun run build 2>&1 | tail -3

# Create test project using local CLI directly
TEST_DIR="/tmp/okcms-verify-$(date +%s)"
echo "📦 Creating test project in $TEST_DIR..."

bun "$REPO_ROOT/packages/create-okcms/dist/index.js" verify-test --template=default --skip-install --no-git 2>&1 | tail -5

if [ ! -d "$TEST_DIR" ]; then
    echo "❌ FAIL: Project creation failed"
    exit 1
fi

cd "$TEST_DIR"

echo "📦 Installing dependencies..."
bun install 2>&1 | tail -3

echo "🐳 Running dev:all (with timeout 180s)..."
# Run dev:all with timeout, capture output
timeout 180 bun run dev:all 2>&1 | while IFS= read -r line; do
    echo "$line"
    # Check for success indicators
    if [[ "$line" == *"server running"* ]] || [[ "$line" == *"dev server running"* ]] || [[ "$line" == *"server started"* ]]; then
        echo "✅ SUCCESS: Dev server started successfully"
        exit 0
    fi
    # Check for migration success
    if [[ "$line" == *"Migrations applied"* ]] || [[ "$line" == *"No pending migrations"* ]]; then
        echo "✅ Migrations successful"
    fi
    # Check for failures
    if [[ "$line" == *"Migration failed"* ]] || [[ "$line" == *"Migration failed:"* ]]; then
        echo "❌ FAIL: Migration failed"
        exit 1
    fi
done

# If we get here without explicit success, check exit code
echo "⚠️  dev:all completed without clear success indicator"
exit 1