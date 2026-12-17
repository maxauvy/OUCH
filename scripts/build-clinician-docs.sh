#!/bin/sh
# Rebuilds the PDFs the app offers to healthcare professionals (public/soignants/) from their HTML sources in docs/.
# Needs Google Chrome and `npm install` (the Public Sans font is read from node_modules). Run from the repo root.
set -e
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
OUT="$PWD/public/soignants"
mkdir -p "$OUT"
pdf() { "$CHROME" --headless=new --no-pdf-header-footer --allow-file-access-from-files --virtual-time-budget=6000 --print-to-pdf="$OUT/$2" "$PWD/docs/$1" >/dev/null 2>&1; echo "$2"; }
pdf lire-un-rapport/index.html lire-un-rapport.fr.pdf
pdf lire-un-rapport/index.en.html lire-un-rapport.en.pdf
# The first page of the doctor report, when the person adds it (DoctorReportPage): only there, not offered on its own.
# Its captures go in as JPEG at about 300 dpi for their printed size (68 and 42 mm wide), made from the PNGs: the page is
# downloaded when the person exports, so it is kept light (macOS sips).
for s in "" .en; do
  sips --resampleWidth 800 -s format jpeg -s formatOptions 85 "docs/lire-un-rapport/rapport$s.png" --out "docs/lire-un-rapport/rapport$s.jpg" >/dev/null
  sips --resampleWidth 600 -s format jpeg -s formatOptions 85 "docs/lire-un-rapport/rapport-page1$s.png" --out "docs/lire-un-rapport/rapport-page1$s.jpg" >/dev/null
done
pdf lire-un-rapport/couverture.html couverture-rapport.fr.pdf
pdf lire-un-rapport/couverture.en.html couverture-rapport.en.pdf
# The first page of the sheet for the physio, when the person adds it (PhysioPage): only there too. Its captures (fiche*.png, from
# scripts/capture-docs.mjs --only kine) go in as JPEG: the whole sheet (56 mm wide) and its top half (68 mm wide).
for s in "" .en; do
  sips --resampleWidth 700 -s format jpeg -s formatOptions 85 "docs/lire-une-fiche-kine/fiche$s.png" --out "docs/lire-une-fiche-kine/fiche$s.jpg" >/dev/null
  sips --resampleWidth 800 -s format jpeg -s formatOptions 85 "docs/lire-une-fiche-kine/fiche-haut$s.png" --out "docs/lire-une-fiche-kine/fiche-haut$s.jpg" >/dev/null
done
pdf lire-une-fiche-kine/couverture.html couverture-kine.fr.pdf
pdf lire-une-fiche-kine/couverture.en.html couverture-kine.en.pdf
pdf plaquette-soignants/index.html plaquette.fr.pdf
pdf plaquette-soignants/index.en.html plaquette.en.pdf
pdf note-methodologique/index.html note-methodologique.fr.pdf
pdf note-methodologique/index.en.html note-methodologique.en.pdf
# For recommending OUCH: written for French GPs, in French only. The card's QR code (docs/carte-medecin/qr.svg) is made by its build.mjs.
pdf medecins-traitants/pourquoi.html pourquoi-recommander.fr.pdf
pdf carte-medecin/carte.html carte-medecin.fr.pdf
