#!/bin/bash
set -eu
node tests/highlight.mjs
node tests/gallery.mjs
work=$(mktemp -d "$PWD/build/bundle.XXXXXX")
trap 'rm -rf "$work"' EXIT
python3 -m zipfile -e build/public/playground/agents.zip "$work"
cd "$work"
node --test checker/test.mjs
node compare.mjs
node repair.mjs
uv run test_server.py
