#!/bin/sh
# Rebuilds design/MacAntPod.fig from the scripts in this folder, then renders page previews into out/preview.
# The file is built in out/ first, so a failed build never replaces the committed one.
set -eu
cd "$(dirname "$0")"
mkdir -p out/preview
printf '<html><body></body></html>' >out/seed.html
openpencil import out/seed.html -o out/MacAntPod.fig --pageName Cover --no-icon-names >/dev/null
# Order matters: later scripts use what earlier ones define, and main.js builds the pages.
cat icons.js lib.js tokens.js foundations.js components.js components-more.js patterns.js \
  screens-kit.js screens-pages.js screens-adaptive.js main.js >out/kit.js
openpencil eval out/MacAntPod.fig --stdin -w <out/kit.js
cp out/MacAntPod.fig ../MacAntPod.fig
echo "Wrote design/MacAntPod.fig"
for page in ${PAGES:-Cover Foundations Components Patterns}; do
  if openpencil export out/MacAntPod.fig -f png -s "${SCALE:-0.5}" --page "$page" -o "out/preview/$page.png" >/dev/null 2>&1; then
    echo "Preview: design/kit/out/preview/$page.png"
  fi
done
