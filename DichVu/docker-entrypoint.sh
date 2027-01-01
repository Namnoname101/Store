#!/bin/sh
set -e

mkdir -p /data
export DATABASE_URL="file:/data/dev.db"

# 1. Fresh Database Initialization Guard
if [ ! -f /data/dev.db ]; then
  echo "[Entrypoint] No existing database found at /data/dev.db. Initializing fresh volume..."
  if [ -f ./prisma/dev.db ]; then
    echo "[Entrypoint] Copying baseline schema from ./prisma/dev.db..."
    cp ./prisma/dev.db /data/dev.db
  else
    touch /data/dev.db
    echo "[Entrypoint] Applying initial Prisma schema..."
    npx prisma db push --skip-generate || true
  fi

  # Run initial seed once only if explicitly requested on first setup
  if [ "$INITIAL_SEED" = "true" ] && [ ! -f /data/.seeded ]; then
    echo "[Entrypoint] Running one-time initial catalog seeds..."
    node prisma/seed-hacktim.js || true
    node prisma/seed-telegram.js || true
    node prisma/seed-genzshop.js || true
    touch /data/.seeded
  fi
  touch /data/.initialized
else
  echo "[Entrypoint] Existing database detected at /data/dev.db (Size: $(wc -c < /data/dev.db) bytes). Preserving real data."
  # Never blindly re-seed or push schema on existing production database unless explicitly opted in
  if [ "$PRISMA_AUTO_MIGRATE" = "true" ]; then
    echo "[Entrypoint] PRISMA_AUTO_MIGRATE=true: applying schema updates..."
    npx prisma db push --skip-generate || true
    if [ "$FORCE_SEED" = "true" ]; then
      echo "[Entrypoint] FORCE_SEED=true: Running Shop Xoai Non seed updates..."
      node prisma/seed-xoainon.js || true
    fi
  fi

  # Run cleanup of inactive products once
  if [ ! -f /data/.cleaned_inactive_products ] && [ -f scripts/cleanup-inactive-products.js ]; then
    echo "[Entrypoint] Cleaning up inactive products from database..."
    node scripts/cleanup-inactive-products.js || true
    touch /data/.cleaned_inactive_products
  fi
fi

# Enable SQLite WAL pragmas at boot
if [ -f /data/dev.db ]; then
  node -e "const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); (async () => { await p.\$executeRawUnsafe('PRAGMA journal_mode = WAL;'); await p.\$executeRawUnsafe('PRAGMA busy_timeout = 5000;'); await p.\$executeRawUnsafe('PRAGMA synchronous = NORMAL;'); await p.\$disconnect(); })().catch(() => process.exit(0));" || true
fi

# Run one-time boot content/mapping migrations once (or when RUN_BOOT_MIGRATIONS=true)
if [ ! -f /data/.boot_migrations_v1 ] || [ "$RUN_BOOT_MIGRATIONS" = "true" ]; then
# Ensure Claude API products are activated
if [ -f scripts/activate-claude-products.js ]; then
  echo "[Entrypoint] Ensuring Claude API products are activated..."
  node scripts/activate-claude-products.js || true
fi

# Ensure product banners and failover mappings are up to date
if [ -f scripts/sync-banners-and-failover.js ]; then
  echo "[Entrypoint] Ensuring product banners and failover mappings are up to date..."
  node scripts/sync-banners-and-failover.js || true
fi

# Standardize all product descriptions and realistic original prices
if [ -f scripts/standardize-all-product-content.js ]; then
  echo "[Entrypoint] Standardizing all product descriptions..."
  node scripts/standardize-all-product-content.js || true
fi

# Sanitize all products in database to guarantee 100% white-label customer storefront
if [ -f scripts/sanitize-db-white-label.js ]; then
  echo "[Entrypoint] Sanitizing database records for strict white-label storefront..."
  node scripts/sanitize-db-white-label.js || true
fi

# Self-heal any legacy *_TELE mappings to active HTTP API suppliers (preserves live admin prices)
if [ -f scripts/migrate-tele-to-api-mappings.js ]; then
  echo "[Entrypoint] Ensuring all product supplier mappings use active HTTP APIs..."
  node scripts/migrate-tele-to-api-mappings.js --heal-only || true
fi
  touch /data/.boot_migrations_v1
fi

# 2. Process Management & Signal Trap
SWEEP_PID=""
ASSISTANT_PID=""
NEXT_PID=""

cleanup() {
  echo "[Entrypoint] Received termination signal. Shutting down gracefully..."
  if [ -n "$SWEEP_PID" ]; then
    kill -TERM "$SWEEP_PID" 2>/dev/null || true
  fi
  if [ -n "$ASSISTANT_PID" ]; then
    kill -TERM "$ASSISTANT_PID" 2>/dev/null || true
  fi
  if [ -n "$NEXT_PID" ]; then
    kill -TERM "$NEXT_PID" 2>/dev/null || true
  fi
  wait
  echo "[Entrypoint] All processes stopped. Exiting."
  exit 0
}

trap cleanup SIGTERM SIGINT

# 3. Start Payment Sweep Background Worker Daemon
if [ -f scripts/payment-sweep-daemon.js ]; then
  echo "[Entrypoint] Starting background Payment Sweep Daemon..."
  (while true; do node scripts/payment-sweep-daemon.js || true; sleep 5; done) &
  SWEEP_PID=$!
  echo "[Entrypoint] Payment Sweep Daemon supervisor started with PID $SWEEP_PID."
else
  echo "[Entrypoint] Warning: scripts/payment-sweep-daemon.js not found. Skipping daemon startup."
fi

# 3.1 Start 24/7 Telegram Admin Assistant Daemon
if [ -f scripts/telegram-assistant-daemon.js ]; then
  echo "[Entrypoint] Starting 24/7 Telegram Admin Assistant Daemon..."
  (while true; do node scripts/telegram-assistant-daemon.js || true; sleep 5; done) &
  ASSISTANT_PID=$!
  echo "[Entrypoint] Telegram Admin Assistant Daemon supervisor started with PID $ASSISTANT_PID."
fi

# 4. Sync GenzShop Catalog (only if explicitly enabled to prevent rate-limit spam)
if [ "$SYNC_ON_BOOT" = "true" ] && [ -f prisma/seed-genzshop.js ]; then
  echo "[Entrypoint] SYNC_ON_BOOT=true: Syncing GenzShop products & thumbnails..."
  node prisma/seed-genzshop.js || true
fi

# 5. Start Next.js Standalone Server
echo "[Entrypoint] Starting Next.js Production Server on port $PORT..."
node server.js &
NEXT_PID=$!
echo "[Entrypoint] Next.js server started with PID $NEXT_PID."

# Wait for Next.js to exit
wait "$NEXT_PID"
EXIT_CODE=$?

# Cleanup background daemon if Next.js stops
if [ -n "$SWEEP_PID" ]; then
  kill -TERM "$SWEEP_PID" 2>/dev/null || true
fi
if [ -n "$ASSISTANT_PID" ]; then
  kill -TERM "$ASSISTANT_PID" 2>/dev/null || true
fi

exit $EXIT_CODE
