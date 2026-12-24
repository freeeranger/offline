#!/bin/sh
# Builds the app and publishes it to the phones that have it: `npm run nightly`, or scripts/publish.sh for Stable.
# Raise versionCode in android/app/build.gradle.kts first. Options go on to ~/dev/app-updates/publish.py.
set -e
cd "$(dirname "$0")/.."
if [ "$(uname -m)" = aarch64 ]; then
    # Android's compilers only come for x86: they run in an emulator, with these libraries.
    export QEMU_LD_PREFIX="$HOME/.local/share/aapt2-x86/root"
fi
exec python3 -I ~/dev/app-updates/publish.py android "$@"
