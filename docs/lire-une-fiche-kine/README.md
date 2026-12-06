# Lire une fiche OUCH pour le kiné

La page pour le kiné (`couverture.html`, anglais `couverture.en.html`) est une variante de la couverture du rapport médecin (`docs/lire-un-rapport/couverture.html`, même style « Aube »), écrite pour le kinésithérapeute qui reçoit la fiche A4 de « Pour ton kiné » : « Votre patient vous confie sa fiche OUCH. », puis comment la lire. Elle n’est pas distribuée seule : l’application la met en première page du PDF quand la personne coche « Commencer par une page pour le kiné ». Si la couverture du rapport change de style, la reporter ici.

Les PDF (`public/soignants/couverture-kine.fr.pdf` et `.en.pdf`) sont produits par `scripts/build-clinician-docs.sh`.

Les captures (`fiche*.png` : la fiche entière, et sa moitié haute pour l’image en biais) viennent de la démo, avec l’accès anticipé : `node scripts/capture-docs.mjs --only kine` les refait. Le script de construction en tire des JPEG plus légers (`fiche*.jpg`). Les repères numérotés sont placés en pourcentage de la hauteur de `fiche*.png`, à gauche pour la colonne de gauche et la série, à droite (`num r`) pour la colonne de droite : à replacer si la fiche change.
