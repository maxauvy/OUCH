# Note méthodologique pour les soignants

Source HTML de la note « Comment OUCH calcule ses chiffres » (20 pages A4, en français ; `index.en.html` est sa version anglaise, au même plan : modifier les deux ensemble), décrite d'après le code de la v0.28.1.

## Le plan

- **Entrée** : ce que fait la note, ce qui est solide ou fragile, les données et les jours comptés (§ 1), les trois repères utilisés partout (§ 2 : niveau habituel, écart habituel, bande du hasard).
- **Partie A** (§ 3 à 9) : ce que le soignant lit dans le rapport, dans l'ordre du rapport.
- **Partie B** (§ 10 à 12) : ce que seul le patient voit, en bref.
- **Partie C** (§ 13, § 14, références) : tous les seuils avec leur origine, les questions aux soignants, les études.

## La mettre à jour

Quand un calcul, un seuil ou une référence change :

- corriger **la section concernée**, puis la ligne du tableau des seuils (§ 13). Jamais d'annexe « ajouts de la version x » ni d'historique : la note décrit OUCH tel qu'il est, le `CHANGELOG` raconte ce qui a changé ;
- une notion est définie une fois (§ 2 pour les repères communs), puis rappelée par un renvoi « § n » ;
- pour chaque calcul : ce qu'on lit, la formule, un exemple chiffré si elle n'est pas évidente, les limites ;
- un réglage d'affichage sans effet sur un chiffre n'a pas sa place ici ;
- les numéros [1] à [23] sont ceux de `src/lib/references.ts` et du rapport : ne pas les décaler ;
- la version d'OUCH n'est écrite que dans le pied de page.

Fichiers à surveiller dans `src/lib` : `report.ts`, `dayMix.ts`, `trend.ts`, `periodComparison.ts`, `flares.ts`, `flareContext.ts`, `beforeFlares.ts`, `beforeGoodDays.ts`, `pacing.ts`, `forecast.ts`, `treatmentReview.ts`, `decisions.ts`, `weekdays.ts`, `leads.ts`, `leadTrial.ts`, `physio.ts`, `indicatorSummaries.ts`, `ownSummary.ts`, `zoneTrends.ts`, `dashboard.ts`, `careSheet.ts`, `mdph.ts`, `references.ts`. Le tableau de simulation du § 8 vient de `scripts/simulate-trial-designs.ts`.

## Mise en page et impression

Le texte est écrit d'un seul tenant dans `<main id="flow">`. Le script en fin de fichier le découpe en pages A4, reprend l'en-tête d'un tableau coupé, garde un titre avec ce qui le suit et remplit les numéros du sommaire (`data-toc`). `data-new` commence une page. Après une modification, relire le rendu : un bloc trop haut pour une page porte `data-overflow`. La police Public Sans est lue dans `node_modules` (`npm install`).

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer \
  --allow-file-access-from-files --virtual-time-budget=4000 \
  --print-to-pdf=OUCH-note-methodologique.pdf docs/note-methodologique/index.html
```
