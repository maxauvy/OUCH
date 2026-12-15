# Flyer et plaquette pour les patients

Un flyer A5 (1 page) et une plaquette A4 (2 pages) qui présentent OUCH aux utilisateurs, en français et en anglais, en deux palettes (menthe eucalyptus, bleu ciel). Le texte est le même d'une palette à l'autre ; seules quatre couleurs changent.

- `flyer.fr.html`, `flyer.en.html`, `plaquette.fr.html`, `plaquette.en.html` : textes et mise en page.
- `flyer-a4.fr.html`, `flyer-a4.en.html` : un flyer A4 d'une page dans le style du flyer A4 pour les soignants (`docs/lire-un-rapport/flyer-a4.html`), pour donner envie de l'essayer : la journée en quatre repères sur une capture, les pistes, les essais, le rapport et les proches. Il garde ses propres couleurs (pas de palettes) et s'imprime à part :

  ```bash
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer \
    --allow-file-access-from-files --virtual-time-budget=6000 \
    --print-to-pdf=OUCH-flyer-A4-fr.pdf communication/flyer-plaquette-patients/flyer-a4.fr.html
  ```

  Les repères numérotés sont placés en pourcentage de la hauteur de `assets/today.png` : à replacer si cette capture change.
- `base.css` : styles communs (A5, A4, mise en page des captures).
- `flyer-a4-aube.fr.html`, `flyer-a4-aube.en.html` : un flyer A4 plus punchy (« Ta douleur a une météo. »), aux couleurs de l'aube : peu d'encre, une grande accroche, le téléphone incliné, trois pastilles, puis la carte des pistes et quatre étapes (Note, Essaie, Montre, Partage). Il s'imprime comme `flyer-a4.fr.html`.
- `flyer-aube.fr.html`, `flyer-aube.en.html` (A5) et `plaquette-aube.fr.html`, `plaquette-aube.en.html` (A4, deux pages) : le flyer et la plaquette dans la même famille « Aube », avec les mêmes textes que le flyer A4 Aube et que la plaquette. Hors palettes de `build.py`, ils s'impriment comme `flyer-a4.fr.html`. Le mot en couleur du titre a une couleur par lettre (un dégradé découpé dans le texte s'imprime en bloc dans Aperçu). Les captures sont recadrées à hauteur fixe (`.c1`, `.c2`, `.pic`) : à vérifier quand elles changent.
- `assets/` : logo, QR codes vers la page de présentation (`qr-info.fr.svg` et `qr-info.en.svg`, vers `maxauvy.github.io/OUCH/info/?lang=…`, refaits par `node communication/flyer-plaquette-patients/qr.mjs`), police Public Sans, captures de l'app en mode démo (français : `today.png`, `piste.png`, `allege.png` ; anglais : `en-*.png`). Les données sont fictives, les documents le disent. À refaire quand un écran change : `node scripts/capture-docs.mjs`. Les captures n'ont ni ombre portée, ni dalle sombre, ni cadre noir derrière elles : un liseré clair les sépare du fond.
- `build.py` : fabrique `build/` (un HTML par palette) et `pdf/` (les 8 PDF). `--previews` ajoute des PNG dans `apercus/`.

```bash
python3 communication/flyer-plaquette-patients/build.py            # les PDF
python3 communication/flyer-plaquette-patients/build.py --previews # + aperçus (npm i --no-save playwright)
```

Il faut Google Chrome et `npm install` : les versions « Aube » prennent leurs polices dans `node_modules` (`docs/fonts.css`), sans connexion. Les versions classiques (`flyer`, `plaquette`) demandent encore une connexion (Material Symbols sur Google Fonts). `build/`, `pdf/` et `apercus/` ne sont pas versionnés : on les régénère.

Pour ajouter une palette, ajouter une entrée à `PALETTES` dans `build.py` (`y` surlignage, `lav` pastille, `ink` texte et fonds sombres, `paper` fond clair).

Les affirmations viennent du README et de PRIVACY.md (sauvegarde Dropbox « en essai », pistes présentées comme des rapprochements). À relire si l'un des deux change.

Pas encore fait : fond perdu et traits de coupe pour l'impression.
