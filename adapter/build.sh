#!/bin/bash
# Run on a clean, isolated checkout of Foundation. No changes to checker crates.
set -euo pipefail
here=$(dirname "$(realpath "$0")")
cd "$1/antt"
test "$(git rev-parse HEAD)" = 369fe0d6fa0ca1d858adbf821e4839b42611d758
git diff --exit-code HEAD -- Cargo.toml Cargo.lock crates kernels
mkdir wasm
cp "$here"/{lib.rs,Cargo.toml} wasm/
sed -i 's/members = \[/members = ["wasm", /' Cargo.toml
export CARGO_PROFILE_RELEASE_STRIP=symbols
if [ "${2:-size}" = fast ]; then
    export CARGO_PROFILE_RELEASE_OPT_LEVEL=1 CARGO_PROFILE_RELEASE_CODEGEN_UNITS=32 CARGO_PROFILE_RELEASE_LTO=false
else
    export CARGO_PROFILE_RELEASE_OPT_LEVEL=s
fi
cargo build --release -p antt-wasm --target wasm32-wasip1 -Zbuild-std=std,panic_unwind --config tools/cfg/wasm.toml
mkdir -p "$here/../build"
cp "${CARGO_TARGET_DIR:-target}"/wasm32-wasip1/release/antt_wasm.wasm "$here/../build/antt.wasm"
