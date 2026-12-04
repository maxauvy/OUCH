# Lire un rapport OUCH

Une fiche d'une page (A4, `index.html`, anglais `index.en.html`) un flyer A5 (`flyer.html`, `flyer.en.html`) et un flyer A4 plus complet (`flyer-a4.html`, `flyer-a4.en.html`), chacun aussi en version « Aube », aux couleurs du flyer patients Aube (`flyer-aube.html`, `flyer-a4-aube.html` et leurs `.en.html`), pour un soignant qui reçoit un rapport OUCH pour la première fois : ce que c'est, comment lire la première page, les deux versions, ce que le rapport ne dit pas. Décrits d'après la v0.23.0.

La couverture du rapport (`couverture.html`, `couverture.en.html`) est une variante du flyer A4 Aube, écrite pour le médecin qui reçoit le rapport : « Votre patient vous confie son rapport OUCH. », puis comment le lire. Elle n’est pas distribuée seule : l’application la met en première page du PDF quand la personne coche « Commencer par une page pour le médecin ». Si le flyer A4 Aube change, la reporter ici.

Les PDF sont produits par `scripts/build-clinician-docs.sh` (fiche A4, plaquette et note méthodologique, dans `public/soignants/`, offerts par l'application aux soignants) ; le flyer A5 s'imprime de la même façon :

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer \
  --allow-file-access-from-files --virtual-time-budget=6000 \
  --print-to-pdf=OUCH-flyer-lire-un-rapport-A5.pdf docs/lire-un-rapport/flyer.html
```

Les polices viennent de `node_modules` (`docs/fonts.css` : Public Sans, et Bricolage avec sa taille optique), sans rien demander à Google ; seuls les anciens flyers classiques (`flyer`, `flyer-a4`) prennent encore Instrument Serif sur Google Fonts. Les pages sont explicites : si un texte s'allonge, vérifier qu'il tient avant d'imprimer.

Les flyers n'ont pas d'ombre portée (Chrome les imprime en voiles gris) : un fin liseré tient lieu de relief. Les captures du rapport (`rapport*.png`) viennent de la démo (données fictives) : `node scripts/capture-docs.mjs` les refait (la période est fixée à un mois pour que les comparaisons s'affichent). Les repères numérotés des flyers A4 sont placés en pourcentage de la hauteur de `rapport-page1*.png` : à replacer si la page 1 change. La page pour le médecin en tête du rapport (`couverture*.html`) prend les mêmes captures en JPEG plus légers (`rapport*.jpg`), que `scripts/build-clinician-docs.sh` refait à partir des PNG.
