# Ce qu'OUCH est, et n'est pas : cadre réglementaire

*Version 0.1, brouillon de travail. Établi le 9 octobre 2026 d'après la v0.3.0 ; les points sur les envois facultatifs (sauvegarde automatique) et le verrou par code ont été ajoutés le 14 octobre 2026, pour la v0.5.0, puis les pistes de Tendances et les essais d'une semaine le 15 octobre 2026, pour la v0.6.0. **Ce document n'est pas un avis juridique ni une analyse de conformité** : il expose un raisonnement et ses points faibles, pour qu'un professionnel du droit ou de la réglementation puisse le contester. Les nouveaux indicateurs sont proposés à tous depuis la v0.9.0 (2 novembre 2026), après une relecture rapide par trois professionnels de santé ; cela ne change pas la position. Mis à jour le 17 décembre 2026 pour la v0.27.0 : l'essai tiré au sort sur dix jours, quatre fonctions ajoutées à la section 2 (points 8 à 11), la version simple et l'image de la météo pour un proche (section 3).*

## En bref

OUCH se présente comme un **carnet** que le patient tient, et un **résumé descriptif** de ce carnet. Il ne se présente pas comme un dispositif médical, et ses textes sont écrits pour ne pas lui en attribuer l'usage : pas de diagnostic, pas de conseil de traitement, pas de prédiction. Ce positionnement est un choix de conception. Il n'a **pas** reçu de confirmation extérieure, et deux fonctions s'en approchent (voir plus bas).

## 1. Le raisonnement sur les dispositifs médicaux

**Principe.** Dans l'Union européenne, c'est la **destination prévue** annoncée par le fabricant qui fait d'un logiciel un dispositif médical (règlement (UE) 2017/745, dit MDR) : un logiciel destiné à des fins médicales, comme le diagnostic, le suivi (« monitoring »), la prédiction, le pronostic ou le traitement d'une maladie, en relève. Le document d'orientation européen sur la qualification des logiciels (MDCG 2019-11) précise qu'un logiciel qui se borne à stocker, archiver ou transmettre des données, sans les transformer, n'en est pas un.

**Ce qu'OUCH affiche comme destination.** Tenir un journal de douleur personnel, et préparer une consultation en résumant ce journal. Les textes visibles disent : « données auto-déclarées », « ce rapport décrit ces données : il ne formule ni diagnostic ni recommandation thérapeutique », « OUCH ne remplace pas un avis médical ». Le README, la plaquette et la note méthodologique tiennent le même discours.

**Les garde-fous déjà en place.**
- Le rapport décrit et ne conclut pas : aucun verdict (« le traitement marche »), aucune association présentée comme une cause.
- Chaque seuil cite une source, et signale quand il est extrapolé ou propre à OUCH.
- Aucun conseil de traitement adressé au patient. Le seul message déclenché par ses valeurs est le mot des jours difficiles, bienveillant : il ne renvoie qu'à ce que le patient a lui-même noté, se ferme d'un geste et se désactive (voir section 2).
- Les limites sont écrites en clair (échelles non validées, poussées non comparées à un repère extérieur).
- Le rapport porte la mention « données auto-déclarées, non vérifiées par un soignant ».

## 2. Là où le raisonnement est le plus exposé

OUCH ne se contente pas de stocker : il **calcule**. Onze fonctions peuvent se lire comme du suivi de maladie ou une aide à la décision, ce qui est le critère à discuter :

1. **Le repérage des poussées** : un algorithme qualifie des périodes comme « poussée » à partir des notes du patient.
2. **La comparaison avant et après un changement de traitement**, présenté au soignant : même descriptif et accompagné de réserves, il porte sur l'effet apparent d'un traitement.
3. **Le rapport destiné au médecin**, lu pour informer une prise en charge, par un tiers qui n'est pas l'utilisateur.
4. **Le mot des jours difficiles et l'écran allégé**, qui se déclenchent quand l'algorithme repère une poussée en cours : l'application adapte son comportement à l'état supposé du patient, même sans lui donner de conseil.
5. **Les pistes du Journal** (« Ce que tes notes racontent »), et les cartes qui les amènent (page du jour, point sur l'onglet Journal, phrase du dimanche) : l'application relève des associations dans les notes et les met en avant, avec des mots qui évitent la cause (« ça va peut-être dans les deux sens ») mais qui orientent le regard du patient.
6. **L'essai tiré au sort** : pendant dix jours, l'application tire au sort cinq jours avec et cinq jours sans une action que le patient a lui-même notée, lui dit chaque soir si le lendemain est un jour avec ou sans, puis compare ses jours avec et sans. L'action vient du patient et le résultat est décrit sans conclure, mais le geste ressemble à une intervention : c'est la raison des garde-fous du [protocole de test](protocole-de-test.md) (pas de suggestion d'action, rien pendant une poussée, texte libre qui peut contenir une modification de traitement). **Écart à signaler :** depuis la carte « Bouger, ce que disent les études » (point 7), l'essai peut aussi partir d'une action proposée par l'application (une marche courte), ce qui s'écarte du principe « l'action vient du patient ».

7. **Trois cartes d'information de la page du jour** : « Bouger, ce que disent les études » (pour chaque maladie suivie qui a une source lue, ce que disent des recommandations et des revues sur l'exercice, avec un renvoi au kiné ou au médecin), « Tes prises » (au moins trois prises oubliées notées en deux semaines sur un traitement de fond) et la ligne de la prévision de pression (voir plus haut). Elles décrivent, citent leurs sources (Réglages › Sources scientifiques) et ne prescrivent ni dose ni geste ; mais « Bouger » parle d'exercice à des personnes douloureuses et propose un essai, ce qui est exactement ce qu'un expert regardera. Rien n'est affiché pendant une poussée, et tout se coupe avec « Suggestions ». À côté, l'onglet Soulager garde ce que le patient écrit ou choisit lui-même (« Mon plan des jours difficiles », « Mes gestes » et leurs minuteurs, dont la durée est la sienne et que l'application ne recommande pas) : ce n'est pas du contenu de l'application.
8. **Les décisions du médecin, suivies, et l'essai qu'il propose.** Après un rendez-vous, le patient note ce qui a été décidé (« Ce qu'on a décidé » : un traitement, une habitude, un essai, un examen). Le rapport suivant reprend chaque décision avec ce que le journal a vu depuis : la douleur des 28 jours avant et après un changement de traitement (après ses jours d'adaptation), les effets indésirables notés, une habitude tenue contre les fois prévues. Le médecin peut proposer un essai : une action de « ce qui a aidé », jamais un médicament, tirée au sort comme les autres. Rien n'est présenté comme l'effet de la décision (« une évolution peut venir d'autre chose »), mais le rapport suit une décision thérapeutique dans le temps, ce qui se rapproche du suivi (« monitoring ») au sens du MDR.
9. **« Ce qui ressort »**, en haut du Journal, pour tous depuis la v0.27.0 : au plus trois constats sur la période, chacun avec une suite. Une mesure sortie de l'habitude du patient (la moitié centrale de ses valeurs des trois mois d'avant), une piste avec « Essayer 10 jours », des prises oubliées, et un traitement pris au besoin un jour noté sur trois ou plus (au moins sept jours), avec « Voir mes traitements ». La phrase est descriptive (« pris 14 jours sur 28 »), sans mot d'alerte, mais ce seuil a été choisi près du repère habituel d'un antalgique pris trop souvent (une dizaine de jours par mois) : c'est un signal déclenché par les valeurs du patient, et un expert le lira comme tel.
10. **Le suivi kiné, après les séances.** En fin de série, un bilan compare la douleur du début et de la fin, avec une mise en garde. Six semaines après le début du programme à la maison, une carte demande « Ton programme te sert toujours ? » et propose « Oui, je continue », « Je l'allège » (une fois de moins par semaine, ou la version douce prévue par le kiné), « J'arrête », ou « En parler d'abord avec mon kiné ». La décision reste au patient, une seule fois et jamais un jour difficile, mais l'application lui propose de modifier un programme donné par un professionnel.
11. **Les écrans pour d'autres soignants et les papiers MDPH.** L'écran pour le pharmacien (les prises des quatre dernières semaines en pilulier ; il dit qu'OUCH ne vérifie ni les interactions ni les doses), celui pour le psychologue (la douleur avec l'humeur, le stress ou le sommeil, « aller ensemble ne veut pas dire que l'un cause l'autre ») et la fiche A4 pour le kiné sont descriptifs, montrés par le patient. Le dossier MDPH propose, pour les cases du formulaire, des phrases tirées du journal que le patient copie et modifie, et remplit sur le certificat médical officiel la seule case de la page 1 réservée au patient, modifiable avant le PDF ; le médecin remplit et signe le reste. Ce sont des documents administratifs où des chiffres du journal entrent, sous le contrôle du patient et du médecin.

Ce sont ces points qu'un expert réglementaire regardera d'abord, et c'est la **destination prévue** (ce que le fabricant dit, écrit et promet) qui comptera, davantage que la sobriété des textes. Si une qualification de dispositif médical était retenue, elle imposerait un tout autre cadre (système de qualité, évaluation clinique, marquage CE, classification selon la règle applicable aux logiciels).

**Ce que ce document ne conclut pas** : que OUCH est hors du champ du MDR. Il dit seulement que le projet a été conçu pour tenter de l'être, et que rien ne l'a confirmé.

## 3. Données de santé

- **Verrou par code.** Facultatif, c'est un verrou d'affichage et non un chiffrement : il cache le journal à quelqu'un qui regarde un appareil déverrouillé, mais les données restent lisibles dans le stockage du navigateur, et sur iPhone l'aperçu du sélecteur d'applications peut montrer le dernier écran (voir [`PRIVACY.md`](../../PRIVACY.md)). Il ne doit donc pas être présenté comme une mesure de sécurité des données.
- **Nature.** Le journal est une donnée de santé, catégorie particulière de données personnelles au sens du RGPD.
- **Qui traite quoi.** Les données restent sur l'appareil du patient ; le développeur n'y a pas accès et n'exploite ni serveur ni compte (voir [`PRIVACY.md`](../../PRIVACY.md)). Un usage purement personnel est en principe hors du champ du RGPD, mais la qualification du développeur, qui ne reçoit rien, et celle d'un professionnel qui recommande OUCH ou en recueille des extraits, sont des **questions ouvertes**.
- **Hébergement.** OUCH n'héberge pas de données de santé : la certification d'hébergeur de données de santé (HDS) n'est en principe pas en jeu, à confirmer si une fonction d'envoi vers un serveur d'OUCH était un jour ajoutée. La sauvegarde automatique, facultative, n'en est pas une : elle envoie des copies **déjà chiffrées sur l'appareil** (mot de passe que seule la personne connaît) vers le compte Dropbox de la personne, dans un dossier réservé à OUCH. L'hébergeur est alors celui que la personne a choisi, et il ne peut pas lire les copies ; la qualification de ce cas reste une question ouverte.
- **Données plus sensibles, facultatives.** Les nouveaux indicateurs (v0.7.0, proposés à tous depuis la v0.9.0) comprennent des données intimes : règles et saignements hors règles, douleur à la selle, troubles urinaires, fièvre ou infection. Elles sont facultatives, **présélectionnées selon la maladie à l'accueil** mais décochables d'un tap, et restent sur l'appareil comme le reste ; elles sont dans la sauvegarde chiffrée et dans l'export CSV (qui, lui, n'est pas chiffré : la personne en est prévenue). Le « nouveau symptôme depuis plus de 24 h » est une case que la personne coche : aucun algorithme ne la lit, elle n'est pas une poussée ni un diagnostic.
- **Ce que le patient écrit.** Les questions pour un rendez-vous, le nom du soignant, la note sur ce que le médecin a dit, la date de naissance tapée pour le rapport, les périodes plus difficiles et leur petit mot sont du texte libre du patient, gardé sur l'appareil, repris tel quel dans le rapport (la note peut en être écartée) et dans les sauvegardes. Les lectures ajoutées en v0.10.0 (comparaison de deux périodes, jours après les plus actifs) sont descriptives, sans score ni seuil clinique, et le texte dit qu'elles ne montrent pas de cause : elles restent du côté du carnet, pas de l'aide au diagnostic ou à la décision de traitement. Le rappel d'ordonnance repose sur une durée donnée par le patient, sans lien avec un médicament. La ligne « Demain, la pression baisse » (facultative, éteinte par défaut) compare la prévision de la pression au carnet de la personne, avec la bande du hasard, et dit « ça ne dit pas ce que sera ta journée » : elle décrit, ne prévoit pas la douleur et ne conseille rien. La fiche pour un soignant reprend des informations déclarées par le patient (maladies, traitements, effets qu'il a notés, allergies, personnes à joindre, un mot) et quelques repères descriptifs du journal ; elle dit qu'elles sont déclaratives et ne remplace pas un avis médical.
- **La version simple.** Elle s'adresse aussi à des personnes qui ont des difficultés à lire ou un handicap intellectuel, souvent avec l'aide d'un proche ou d'un soignant : trois questions par jour avec des images, la douleur en cinq visages (enregistrée 0, 2, 5, 7 ou 9). Le rapport dit combien de jours ont été notés ainsi et que ces valeurs sont moins fines qu'une échelle de 0 à 10. Les données restent sur l'appareil comme le reste ; le public, plus vulnérable, est un point à signaler à un relecteur.
- **Appels extérieurs.** Les services contactés (météo, nom de ville) ne reçoivent pas de donnée du journal, et la sauvegarde automatique vers Dropbox, si la personne l'active, n'en reçoit que sous forme chiffrée ; ils reçoivent une position et une adresse IP, ce que [`PRIVACY.md`](../../PRIVACY.md) détaille. Avec cette sauvegarde, la personne peut aussi partager l'image de sa météo du jour avec un proche (« Partager ma météo », lue dans OUCH Duo) : une image chiffrée sur l'appareil, derrière un lien public, que seul celui qui a aussi la clé peut voir. S'y ajoute une mesure d'audience hebdomadaire (GoatCounter) : un signal anonyme « actif cette semaine » (une semaine ISO et le mode d'ouverture, sans identifiant, cookie ni donnée de santé), activé par défaut, coupé par une case de Réglages, par Do Not Track ou par Global Privacy Control.

## 4. Cadre des essais

Tester OUCH avec des soignants ou des patients est un autre sujet : voir la section 7 du [protocole de test](protocole-de-test.md) (comité de protection des personnes, DPO, consentement).

## 5. Ce qui est communiqué

La destination prévue ressort de tout ce qui est publié. Quelques règles pour la plaquette, le site, les réseaux, les vidéos et les échanges :

| À préférer | À éviter |
|---|---|
| « Carnet de douleur », « journal » | « Suivi médical », « dispositif de surveillance » |
| « Résume le journal du patient » | « Détecte », « diagnostique », « prédit », « alerte » |
| « Repère les jours nettement au-dessus de son niveau habituel » | « Détecte les crises » |
| « Décrit ce qui a changé autour d'un traitement » | « Mesure l'efficacité d'un traitement » |
| « Montre ce que les notes du patient laissent voir, comme une piste » ; « un essai de dix jours que le patient mène lui-même, avec ses propres actions » | « Trouve ce qui soulage », « recommande », « personnalise votre prise en charge » |
| « Un support de discussion en consultation » | « Une aide à la décision » ; « améliore la prise en charge » |
| « Données auto-déclarées » | « Données fiables », « données cliniques » |

La même vigilance vaut pour les vidéos de présentation et les textes du magasin d'applications, le cas échéant.

## 6. Ce qui reste à faire

1. **Faire relire ce raisonnement** par une personne compétente en réglementation des dispositifs médicaux (consultant, juriste, ou un premier contact avec l'ANSM), en lui soumettant les points de la section 2. Je ne peux pas le faire à sa place.
2. **Décider de la position** : maintenir un périmètre strictement descriptif, ou assumer une trajectoire dispositif médical (ce qui change l'organisation du projet).
3. **Revoir ce document** si une fonction est ajoutée qui interprète (alerte, prédiction, suggestion de traitement, envoi de données). Une telle fonction demande une revue préalable.
4. **Vérifier la qualification RGPD** du développeur et d'un éventuel usage en établissement, avec un DPO.

## Références de cadrage

- Règlement (UE) 2017/745 du 5 avril 2017 relatif aux dispositifs médicaux (MDR).
- MDCG 2019-11, *Guidance on Qualification and Classification of Software in Regulation (EU) 2017/745 and 2017/746*, octobre 2019.
- Règlement (UE) 2016/679 (RGPD), article 9 sur les catégories particulières de données.

*Ces références sont citées de mémoire d'après leur intitulé : les numéros et dates sont à vérifier à la source avant toute utilisation.*
