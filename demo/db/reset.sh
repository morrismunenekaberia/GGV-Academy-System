#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DATABASE_URL="${DATABASE_URL:-postgresql://ggv_demo:ggv_demo@localhost:5432/ggv_demo}"

echo "Resetting GGV Academy demo database..."
if ! psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$SCRIPT_DIR/schema.sql" -f "$SCRIPT_DIR/seed.sql"; then
  echo ""
  echo "Failed to connect or load seed. If you haven't created the local DB yet, run:"
  echo "  sudo -u postgres psql -c \"CREATE USER ggv_demo WITH PASSWORD 'ggv_demo';\""
  echo "  sudo -u postgres psql -c \"CREATE DATABASE ggv_demo OWNER ggv_demo;\""
  exit 1
fi

echo "Done! Demo database reset to clean synthetic seed."
