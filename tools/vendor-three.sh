#!/bin/sh
# Rebuilds vendor/three/three.bundle.js (tree-shaken, minified). Needs npm. The site itself has no build step.
set -e
here=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d); cd "$work"; npm init -y >/dev/null; npm i three@0.188.0 esbuild@0.25 >/dev/null
cp "$here/tools/three-entry.js" entry.js
npx esbuild entry.js --bundle --minify --format=esm --outfile="$here/vendor/three/three.bundle.js"
