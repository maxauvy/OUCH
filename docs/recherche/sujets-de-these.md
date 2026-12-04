# OUCH, terrain de thèse ou de mémoire : cinq sujets proposés

*À l’attention des départements de médecine générale, des responsables de DU et DIU douleur, des instituts de formation (masso-kinésithérapie, pratique avancée) et des étudiants. Version du 4 décembre 2026.*

## Présentation

OUCH est un carnet de douleur numérique, libre (licence CeCILL) et gratuit, destiné aux personnes atteintes de fibromyalgie ou d’une autre douleur chronique. Le patient y renseigne sa journée en moins d’une minute : l’intensité de la douleur de 0 à 10, et, s’il le souhaite, la fatigue, le sommeil, les zones douloureuses, ses traitements et ce qui l’a soulagé. Avant une consultation, il génère un rapport de 3 à 10 pages qui décrit l’évolution de la période écoulée, sans poser de diagnostic ni formuler de recommandation thérapeutique.

Les données sont conservées sur le téléphone du patient. Le projet ne dispose d’aucun serveur, ne crée aucun compte et ne reçoit aucune donnée de santé. L’application est en service, en français et en anglais, et fait l’objet de mises à jour régulières.

Démonstration sans saisie : <https://maxauvy.github.io/OUCH/?demo> (90 jours de données fictives, avec une visite guidée).

## Genèse du projet

Je vis moi-même avec une douleur chronique. Lors de mon diagnostic dans un centre d’évaluation et de traitement de la douleur (CETD), l’équipe m’a recommandé de suivre quelques indicateurs au quotidien. Je n’ai pas trouvé d’outil adapté à ce suivi, et j’ai donc conçu OUCH, d’abord pour mon usage personnel, puis pour d’autres patients et pour les professionnels qui les accompagnent. C’est la raison pour laquelle l’application propose, en plus d’une synthèse pour le médecin traitant, un rapport détaillé à l’intention des structures douleur.

Je ne suis pas professionnel de santé, mais je porte un intérêt réel au domaine médical. Cet intérêt oriente la conception de l’outil : s’appuyer sur la littérature et les recommandations lorsqu’elles existent, et indiquer explicitement les points où elles font défaut.

## Une conception fondée sur les données de la littérature

- **Mesure de la douleur.** L’intensité est recueillie sur l’échelle numérique de 0 à 10, recommandée par les consensus IMMPACT et par la HAS pour l’évaluation de la douleur chronique. Le recueil est quotidien, en fin de journée, afin de limiter le biais de mémoire, qui tend à majorer la douleur rapportée sur plusieurs jours (Broderick et al., 2008).
- **Interprétation des variations.** Le rapport qualifie l’évolution de la douleur à l’aide des seuils publiés : environ 30 % ou 2 points (Farrar et al., 2001), 30 % et 50 % (IMMPACT, 2008). Les seuils propres à OUCH, comme la définition d’une poussée, sont signalés comme tels, et la note rappelle que ces repères sont issus d’études de groupe.
- **Sources.** La [note méthodologique](../note-methodologique/) détaille chaque calcul et cite plus de vingt références, en précisant pour chacune ce qu’elle établit et l’usage qu’en fait OUCH. Le patient y a également accès dans l’application. Les informations relatives à l’activité physique reposent sur des revues Cochrane et des recommandations (EULAR, HAS, NICE), avec leur niveau de preuve ([note sur la kinésithérapie](../soignants/kinesitherapie.md)).
- **Essais individuels.** Le patient peut évaluer une mesure non médicamenteuse sur 10 jours : 5 jours avec et 5 jours sans, répartis par tirage au sort, selon le principe des essais individuels (*n-of-1*).
- **Limites explicites.** Les échelles de fatigue, de sommeil, d’humeur et de brouillard mental sont des échelles simples, non validées, et aucune association n’est présentée comme causale. Le [statut de validation](../soignants/statut-de-validation.md) précise ce qui a été vérifié et ce qui reste à évaluer ; le [dictionnaire des données](../soignants/dictionnaire-des-donnees.md) définit chaque variable.

Il manque aujourd’hui une évaluation de terrain, conduite de manière indépendante. C’est l’objet des travaux proposés ci-dessous.

## Intérêt pour un travail de recherche

- **Un outil en usage réel**, et non un prototype : le travail porte sur des pratiques effectives de patients et de soignants.
- **Une question peu explorée.** Les carnets de douleur numériques sont nombreux, mais leur usage en consultation de médecine générale et leur intérêt pour le patient au long cours restent peu documentés.
- **Un fonctionnement entièrement documenté**, ce qui dispense l’étudiant de reconstituer le fonctionnement de l’outil évalué.
- **Un porteur de projet disponible**, en mesure d’expliquer le fonctionnement de l’application, de préparer des jeux de démonstration et d’adapter des libellés si l’étude le requiert.

## Ce que le projet peut apporter

- l’accès à l’application et au mode démonstration, ainsi que des explications détaillées sur son fonctionnement ;
- la documentation existante : plaquette à destination des soignants, guide « Lire un rapport OUCH », note méthodologique, carte A6 à remettre aux patients, [protocole de pilote](../medecins-traitants/pilote.md) ;
- la diffusion d’un appel à participation auprès des utilisateurs, dans la rubrique « Nouveautés » de l’application, une fois l’étude validée par le comité compétent ;
- un appui technique tout au long du travail.

Le projet ne peut en revanche pas assurer :

- **la direction du travail**, qui relève d’un enseignant de la filière ;
- **la fourniture de données issues de l’application** : OUCH ne collecte aucune donnée, et le projet n’a accès à aucun journal. Les sujets proposés reposent donc sur des entretiens, des questionnaires ou des mesures réalisées en consultation ;
- un financement.

N’étant pas soignant, et étant moi-même utilisateur de l’application, je n’interviens pas dans le recueil des données, sauf si la méthode le prévoit et que la direction du travail le juge pertinent.

## Sujets proposés

Chaque sujet peut être adapté, restreint ou réorienté par l’étudiant et sa direction. Les effectifs indiqués sont donnés à titre indicatif.

### 1. Perception, par les médecins généralistes, d’un rapport issu d’un carnet de douleur tenu par le patient

- **Question de recherche.** Comment les médecins généralistes reçoivent-ils un rapport de suivi de la douleur produit par le patient : quelles informations retiennent-ils, quel usage en font-ils, quels freins identifient-ils ?
- **Méthode.** Étude qualitative par entretiens semi-dirigés auprès de 12 à 15 médecins généralistes environ, jusqu’à saturation des données, avec analyse thématique. Les entretiens s’appuient sur un rapport de démonstration, ou sur le rapport d’un patient du médecin lorsque celui-ci l’a déjà reçu.
- **Filière.** Thèse d’exercice de médecine générale.
- **Faisabilité.** Bonne : aucune donnée de patient n’est recueillie, et le recrutement peut passer par le réseau de la faculté ou par une CPTS.

### 2. Vécu des patients douloureux chroniques utilisant un carnet de douleur numérique

- **Question de recherche.** Qu’apporte la tenue quotidienne d’un carnet de douleur, et quelle charge représente-t-elle : sentiment de maîtrise, effet sur la relation de soin, motifs d’abandon ?
- **Méthode.** Étude qualitative par entretiens semi-dirigés auprès de 12 à 20 patients utilisant OUCH depuis au moins un mois, recrutés par un appel dans l’application ou par l’intermédiaire de leur médecin.
- **Filières.** Thèse de médecine générale, mémoire de DU ou DIU douleur, mémoire d’IPA, master de santé publique.
- **Faisabilité.** Bonne, sous réserve d’un examen attentif du cadre éthique, les participants étant des patients (voir ci-dessous).

### 3. Faisabilité de l’utilisation du rapport OUCH en consultation de médecine générale

- **Question de recherche.** Le rapport modifie-t-il la durée ou le contenu de la consultation d’un patient douloureux chronique ? La synthèse de première page est-elle lue, et jugée utile ?
- **Méthode.** Étude descriptive de faisabilité sur deux mois, selon le [protocole de pilote](../medecins-traitants/pilote.md) déjà rédigé : 3 à 5 médecins généralistes proposent OUCH à quelques patients, puis relèvent pour chaque consultation sa durée, la présentation ou non d’un rapport, et trois appréciations sur une échelle de 1 à 5. Un entretien de clôture est mené avec chaque médecin.
- **Filière.** Thèse d’exercice de médecine générale.
- **Faisabilité.** Moyenne : les patients doivent avoir tenu leur carnet plusieurs semaines avant la consultation. Les résultats ont une portée descriptive et ne permettent pas de conclure statistiquement.

### 4. Évaluation de l’utilisabilité d’OUCH auprès de personnes douloureuses chroniques

- **Question de recherche.** L’application reste-t-elle utilisable dans les périodes difficiles, en présence de fatigue, de douleurs des mains ou de troubles de la concentration ? Quelles difficultés les patients rencontrent-ils ?
- **Méthode.** Tests d’utilisabilité auprès de 8 à 12 patients : réalisation de tâches avec verbalisation (saisir une journée, préparer un rapport), questionnaire d’utilisabilité standardisé (par exemple le System Usability Scale, sous réserve de vérifier l’existence d’une version française validée), puis court entretien.
- **Filières.** Mémoire d’IPA, master en e-santé ou en ergonomie, mémoire de DU douleur.
- **Faisabilité.** Bonne : les séances sont courtes et peuvent se tenir à distance. Les résultats sont directement exploitables pour améliorer l’application.

### 5. Attentes des masseurs-kinésithérapeutes vis-à-vis d’un carnet de suivi des exercices à domicile

- **Question de recherche.** Qu’attendent les masseurs-kinésithérapeutes d’un carnet tenu par le patient entre les séances, concernant la réalisation des exercices à domicile et l’évolution de la douleur les jours suivants ?
- **Méthode.** Étude qualitative par entretiens auprès de 10 à 15 masseurs-kinésithérapeutes, à partir du module « Suivi kiné » d’OUCH, actuellement en accès anticipé. La [note sur la kinésithérapie](../soignants/kinesitherapie.md) synthétise les données de la littérature.
- **Filière.** Mémoire de fin d’études en institut de formation en masso-kinésithérapie (IFMK).
- **Faisabilité.** Bonne : aucune donnée de patient n’est recueillie.

## Cadre éthique et réglementaire

Ce document ne préjuge pas du cadre applicable. **Sa qualification revient à la direction du travail et au comité d’éthique compétent** (comité de la faculté ou, pour la médecine générale, comité d’éthique du CNGE), **avant tout recueil.** À titre de repères :

- les sujets 1 et 5 ne concernent que des professionnels de santé et ne comportent aucune donnée de patient ;
- les sujets 2, 3 et 4 impliquent des patients ou des consultations. Selon leur qualification, ils peuvent relever de la loi Jardé (recherche impliquant la personne humaine). Il convient alors de prévoir l’information et le consentement des participants, ainsi que les démarches correspondantes (avis d’un comité de protection des personnes, méthodologie de référence de la CNIL) ;
- aucune donnée n’est transmise de l’application au projet. Si un participant présente son journal au cours d’un entretien, les éléments recueillis relèvent de l’étude et de la responsabilité de son investigateur ;
- le positionnement réglementaire d’OUCH (carnet descriptif, et non dispositif médical) ainsi que ses points de fragilité sont exposés dans le document [cadre réglementaire](../soignants/cadre-reglementaire.md). La section 7 du [protocole de test](../soignants/protocole-de-test.md) décrit les garde-fous déjà prévus.

## Calendrier indicatif

1. Un premier échange d’environ 30 minutes avec l’étudiant et, si possible, sa direction, pour présenter l’outil et arrêter le sujet.
2. Rédaction de la fiche de thèse ou de mémoire par l’étudiant, puis validation par la filière.
3. Avis du comité d’éthique, puis recueil des données, généralement sur 3 à 6 mois.
4. Transmission du travail final au porteur du projet, qui n’exerce aucun droit de relecture ou de validation sur les résultats, y compris s’ils sont défavorables à OUCH.

## Contact

Maxime Auvy, porteur du projet : [maxime@open-freax.fr](mailto:maxime@open-freax.fr). Merci de ne joindre aucune donnée de patient identifiable.

L’ensemble des documents destinés aux professionnels de santé est disponible dans [`docs/soignants/`](../soignants/README.md).
