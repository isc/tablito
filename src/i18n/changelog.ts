import type { Lang } from './lang';
import type { ChangelogEntry } from '../lib/changelog';

// Données de la page « Nouveautés », language-aware. Les dates sont identiques
// dans les deux langues (ordre antéchronologique, plus récent en haut) ; seuls
// les `items` sont traduits. Le `fr` est la source historique (déplacée
// verbatim depuis lib/changelog.ts), le `en` en est la traduction destinée au
// parent (anglais adulte clair). Consommé par lib/changelog.ts via getLang().

const fr: ChangelogEntry[] = [
  {
    date: '2026-12-13',
    items: [
      "Maths, niveau 4\u00a0: les grandes tables. Un enfant qui avait fini la division avec reste n'avait plus rien de nouveau à apprendre en maths\u00a0; il retrouve maintenant ses tables avec des dizaines — «\u00a07 × 80 = 560\u00a0», «\u00a0560 ÷ 7 = 80\u00a0» — ce dont il aura besoin pour poser une multiplication ou une division. L'astuce est toujours la même\u00a0: penser en dizaines (7 × 8 dizaines = 56 dizaines). Le niveau s'ouvre de lui-même une fois les huit badges «\u00a0Division avec reste par N\u00a0» obtenus, avec deux nouvelles cases par jour, une quatrième image mystère et ses badges. Les trois niveaux précédents restent entretenus dans la même séance.",
      "Conjugaison\u00a0: un troisième niveau, le passé composé, s'ouvre une fois le niveau\u00a02 maîtrisé. L'auxiliaire est affiché, votre enfant écrit le participe («\u00a0j'ai fait\u00a0», «\u00a0il est venu\u00a0»)\u00a0: 20 nouvelles formes, dont le piège «\u00a0é ou er\u00a0?\u00a0» («\u00a0il a chanté\u00a0» / «\u00a0il va chanter\u00a0»), quatre nouvelles règles, une nouvelle image mystère et deux badges.",
    ],
  },
  {
    date: '2026-11-29',
    items: [
      "Espace parent → Son parcours\u00a0: les progrès de votre enfant depuis ses débuts, mois par mois et matière par matière. La part de bonnes réponses et le temps d'une bonne réponse, d'où il est parti à où il en est («\u00a077\u00a0% → 90\u00a0%\u00a0»), en courbes et en chiffres. Tablito garde désormais le bilan de chaque séance, sans limite\u00a0; les mois d'avant cette mise à jour sont reconstitués à partir de ce que l'appareil avait encore.",
    ],
  },
  {
    date: '2026-11-20',
    items: [
      "Quand plusieurs matières sont proposées, l'accueil invite votre enfant à reprendre celle qu'il a laissée de côté depuis le plus longtemps («\u00a0Et si on faisait un peu de conjugaison\u00a0? Ça fait 5\u00a0jours\u00a0!\u00a0») et met sa tuile en avant. Les autres restent jouables comme avant.",
    ],
  },
  {
    date: '2026-11-04',
    items: [
      "Conjugaison\u00a0: un deuxième niveau s'ouvre une fois les trois temps maîtrisés, avec les verbes comme finir, puis pouvoir, vouloir et prendre. 23 nouvelles formes du programme de CM1, une nouvelle image mystère et de nouveaux badges. Les formes déjà acquises continuent d'être révisées dans les mêmes séances.",
    ],
  },
  {
    date: '2026-10-30',
    items: [
      "Un enfant peut jouer sur deux appareils, par exemple le téléphone de chaque parent\u00a0: ses séances se synchronisent dans les deux sens, même faites hors ligne, sans rien perdre. Dans l'espace parent → Suivi à distance, affichez le QR de l'enfant et scannez-le avec l'autre téléphone, qui propose de le faire jouer là aussi.",
    ],
  },
  {
    date: '2026-10-28',
    items: [
      "Maths au pavé numérique\u00a0: une réponse se valide toujours avec «\u00a0OK\u00a0», même à deux chiffres. Le pavé validait seul dès le deuxième chiffre\u00a0: une faute de frappe partait sans pouvoir être effacée, et une séance qui mêle multiplications et divisions (un seul chiffre, donc «\u00a0OK\u00a0») changeait de geste d'une question à l'autre. Le temps de ce geste en plus est compté\u00a0: une réponse rapide le reste.",
      "Conjugaison au clavier\u00a0: une faute de frappe évidente n'est plus comptée fausse. Quand le doigt tombe sur la touche d'à côté («\u00a0alljz\u00a0» pour «\u00a0allez\u00a0», le j étant sous le e), la réponse est acceptée et la bonne forme réaffichée. Une vraie erreur de conjugaison reste une erreur, même à une touche près («\u00a0vous chantes\u00a0», «\u00a0vous aller\u00a0»).",
    ],
  },
  {
    date: '2026-10-22',
    items: [
      "Une séance peut s'arrêter en route\u00a0: la croix en haut à gauche, puis «\u00a0Arrêter\u00a0», ramène à l'accueil sans quitter l'app (sur Android, le geste retour fait de même). Les réponses déjà données sont gardées, mais une séance arrêtée ne compte pas dans la série\u00a0: votre enfant peut la relancer depuis l'accueil, avec ce qui lui reste à revoir.",
    ],
  },
  {
    date: '2026-10-21',
    items: [
      "Verbes anglais à voix haute\u00a0: une récitation juste n'est plus comptée fausse parce que la reconnaissance vocale l'a mal écrite. Elle entendait «\u00a0stand, Stuart, stood\u00a0» ou «\u00a0write, road, written\u00a0»\u00a0; l'app vérifie désormais si ce qu'elle entend sonne comme la bonne réponse, et ne compte faux que sur une vraie erreur («\u00a0goed\u00a0», «\u00a0began, began\u00a0»).",
    ],
  },
  {
    date: '2026-10-14',
    items: [
      "Verbes anglais\u00a0: les verbes «\u00a0vus en classe\u00a0» se cochent avant même la première séance. Sur l'appareil de votre enfant, la carte «\u00a0Verbes anglais\u00a0» est dans l'espace parent dès le départ\u00a0: les verbes cochés ouvrent alors son test de départ. Elle n'apparaissait jusqu'ici qu'après une première séance.",
    ],
  },
  {
    date: '2026-10-12',
    items: [
      "Conjugaison, la question à voix haute se dit d'une traite\u00a0: la phrase entière, avec un bip à la place de la réponse («\u00a0Chanter. Demain, je [bip] à la fête.\u00a0»). La phrase suspendue au trou sonnait haché, et le silence était si court que le trou s'entendait à peine.",
      "Verbes anglais\u00a0: certaines récitations faisaient entendre la mauvaise forme en tête — «\u00a0knew, knew, known\u00a0» au lieu de «\u00a0know, knew, known\u00a0». Elles sont refaites, et chaque récitation est désormais contrôlée par une transcription automatique.",
    ],
  },
  {
    date: '2026-10-11',
    items: [
      "Conjugaison, la question se lit dans l'ordre du geste\u00a0: le verbe à conjuguer s'affiche en tête, en grand, puis la phrase à compléter. Il était jusqu'ici entre parenthèses, en petit, sous la phrase — alors qu'au futur et pour les verbes irréguliers, c'est la seule indication du verbe demandé. Votre enfant écrit désormais directement dans la phrase, sur le trait, et la relit en entier avant de valider. À voix haute aussi, le verbe vient d'abord, puis la phrase entière («\u00a0Regarder. Bientôt, nous… les étoiles.\u00a0»)\u00a0: l'ancienne formule, «\u00a0Bientôt, nous… regarder\u00a0», s'entendait «\u00a0nous regarder\u00a0», la mauvaise forme à la place même de la réponse.",
    ],
  },
  {
    date: '2026-10-03',
    items: [
      "Nouvelle matière\u00a0: les verbes irréguliers anglais. Une troisième tuile «\u00a0Verbes anglais\u00a0» apparaît sur l'accueil. L'app donne l'infinitif, en anglais et à voix haute, et votre enfant répond les deux autres formes, comme en classe\u00a0: «\u00a0go\u00a0» → «\u00a0went, gone\u00a0». Il peut répondre à voix haute (c'est le mode par défaut, le dire aide à retenir) ou les écrire au clavier. 64 verbes, des plus fréquents aux moins fréquents, deux nouveaux au plus par séance — et si la classe suit sa propre liste, cochez dans l'espace parent les verbes «\u00a0vus en classe\u00a0»\u00a0: ils passent en premier, avec leur propre image mystère et un badge par famille de verbes (sing, sang, sung…). Quelques questions au départ repèrent ceux que votre enfant connaît déjà. Dans l'espace parent, une carte dédiée montre les verbes maîtrisés et les erreurs récentes, comme «\u00a0goed\u00a0» au lieu de «\u00a0went\u00a0».",
      "Conjugaison, les règles\u00a0: elles ont désormais leur onglet dans l'écran «\u00a0Mes règles\u00a0» et se montrent au lieu de s'écrire — le tableau des marques (tu → s, nous → ons…), la recette de l'imparfait et du futur en étapes, le temps conjugué en entier, les exceptions à part. Un bouton les lit à voix haute pour les enfants qui lisent encore lentement. L'astuce affichée pendant la séance reprend les mêmes images.",
    ],
  },
  {
    date: '2026-09-29',
    items: [
      "Conjugaison, espace parent\u00a0: sous chaque forme à retravailler, les dernières réponses fausses de votre enfant à côté de la forme attendue — «\u00a0chanterais\u00a0» au lieu de «\u00a0chanterai\u00a0». Jusqu'ici on voyait qu'une forme était ratée, pas comment\u00a0; or confondre le futur et le conditionnel, oublier le e de l'infinitif ou écrire «\u00a0-ai\u00a0» pour «\u00a0-ais\u00a0» ne se reprennent pas de la même façon. Les réponses sont enregistrées à partir de cette version\u00a0: les erreurs plus anciennes restent comptées, sans le détail.",
    ],
  },
  {
    date: '2026-09-26',
    items: [
      "Espace parent réorganisé. Tout s'empilait jusqu'ici sur une seule page, avec un onglet de plus à chaque niveau débloqué, et des sections qui ne suivaient pas toutes le même onglet. L'accueil va désormais à l'essentiel et garde la même taille quel que soit le niveau de votre enfant\u00a0: la journée d'abord (séance faite ou pas, les quatorze derniers jours, les séries), puis une carte par matière avec le niveau en cours et sa barre de maîtrise — maîtrisées, en bonne voie, à consolider, pas encore vues —, les niveaux déjà passés restant cochés tant qu'ils tiennent, et enfin les trois faits sur lesquels votre enfant bute le plus en ce moment. Touchez une carte pour ouvrir la page de la matière\u00a0: la grille Leitner niveau par niveau, l'évolution (réussite ou rapidité, d'une touche), les faits à retravailler et l'historique des séances. Les réglages (sauvegarde, suivi à distance, rappels, profils) n'ont pas changé, en bas de l'accueil.",
      "Espace parent, réglages rangés\u00a0: ils tiennent en une liste au bas de l'accueil, dont chaque ligne ouvre sa page — Suivi à distance, Profils et sauvegarde, Aide et infos — ou se règle sur place (rappel quotidien, langue). Deux nouveautés au passage. Chaque enfant de l'appareil peut désormais partager sa progression, et plus seulement celui qui est sélectionné. Et une sauvegarde s'importe en choisissant le fichier exporté, au lieu d'en coller le contenu, après une confirmation qui dit ce qui va être remplacé.",
      "Espace parent, le point de la semaine\u00a0: sous la journée, quelques phrases disent ce que votre enfant a fait ces 7 derniers jours — jours pratiqués, bonnes réponses, rapidité, faits qui ont progressé — et comment ça se compare à la semaine d'avant. C'est aussi ce que le recap du dimanche vient vous annoncer. Sous «\u00a0À retravailler\u00a0», une idée pour l'aider à la maison, souvent l'astuce même que l'app lui enseigne («\u00a0× 9, c'est comme × 10 mais on enlève une fois\u00a0»). Et sur une tablette partagée, tous les enfants ont leur pastille en haut de l'espace parent\u00a0: vous voyez la progression de chacun sans repasser par «\u00a0Qui joue\u00a0?\u00a0», et sans changer l'enfant qui joue.",
    ],
  },
  {
    date: '2026-09-22',
    items: [
      "Gels de série\u00a0: un jour sauvé par un gel ne compte plus pour gagner le suivant. Jusqu'ici, la série continuait à travers le jour manqué et pouvait franchir un palier de 7 grâce à lui — le récap annonçait alors dans la même séance «\u00a0ton gel a sauvé ta série\u00a0» et «\u00a0tu as gagné un gel\u00a0». Désormais, après un gel utilisé, il faut rejouer 7 jours d'affilée pour en gagner un nouveau. La série elle-même n'est pas touchée.",
    ],
  },
  {
    date: '2026-09-16',
    items: [
      "Conjugaison, futur : l'enfant écrit désormais la forme entière. Jusqu'ici le radical était affiché devant le trait à compléter et il ne restait que la terminaison à taper — sauf qu'au futur, ce radical, c'est l'infinitif : « trouver » s'affichait, et « …ons » suffisait. Or « le futur se fabrique sur l'infinitif entier » est exactement ce que ce temps enseigne (trouverons, et non trouvrons) : la question donnait la moitié de la réponse, et justement celle qui coûte. Au futur, la ligne est donc vide comme pour les verbes irréguliers, et l'enfant écrit « nous trouverons » en entier — à la voix comme au clavier. Rien ne change au présent ni à l'imparfait, où le radical affiché ne révèle rien de plus que l'infinitif déjà rappelé sous la question. Merci au parent qui l'a remarqué.",
      "Les révisions d'entretien vont enfin aux faits qui en ont besoin. Une fois la division ouverte, les tables passent en «\u00a0entretien\u00a0»\u00a0: quelques questions par séance, le reste allant au niveau en cours. Sauf que ces quelques questions étaient tirées AU HASARD parmi les faits à revoir — si bien qu'un fait déjà solide, qui ne revient que toutes les trois semaines, pouvait prendre la place d'un fait fraîchement raté qui, lui, revient tous les jours. Les faits qui flanchaient n'étaient donc revus qu'une fois tous les dix jours environ, bien trop peu pour les récupérer\u00a0; ils s'accumulaient en silence, et comme une division ne s'apprend que si sa table est solide, c'est tout le niveau en cours qui finissait par se bloquer derrière. Les révisions vont désormais aux plus fragiles d'abord, comme partout ailleurs dans l'app. À nombre de questions identique, un enfant dans ce cas récupère deux fois plus de faits — et les divisions en attente finissent par arriver.",
      "Espace parent\u00a0: l'avis que vous envoyez joint l'historique de l'enfant que vous êtes en train de REGARDER. Jusqu'ici c'était toujours le profil de votre appareil, même si vous consultiez l'onglet d'un enfant suivi à distance\u00a0: on recevait donc un avis qui parlait de votre enfant, accompagné de vos données à vous — impossible à reproduire. La case le dit maintenant par son prénom.",
      "Toutes les matières\u00a0: l'app n'attend plus la séance parfaite pour enseigner quelque chose de neuf. Jusqu'ici, un nouveau fait n'était introduit que si AUCUN fait déjà vu n'était retombé dans la première boîte — autrement dit, il fallait une séance sans la moindre erreur. Cette exigence se durcissait à mesure que l'enfant progressait\u00a0: facile avec huit faits appris, quasi impossible avec cinquante, où une faute par séance est la norme. Des enfants pouvaient ainsi rester des semaines avec une douzaine de faits «\u00a0pas encore introduits\u00a0» alors que tout le reste était solide. Désormais l'app regarde la TAILLE de la pile fragile plutôt que son existence\u00a0: elle continue d'introduire tant qu'au plus trois faits sont redescendus, et ne marque une pause de consolidation qu'au-delà. L'intention n'a pas changé — ne pas empiler du neuf sur du fragile — mais elle ne se retourne plus contre l'enfant qui avance. En simulation, un enfant moyen voit toutes les tables en deux fois moins de séances, et un enfant en difficulté finit par les voir toutes, ce qui n'arrivait tout simplement pas avant. Merci au parent qui a signalé les douze divisions bloquées.",
    ],
  },
  {
    date: '2026-09-07',
    items: [
      "Espace parent : un coup d'œil suffit pour savoir où en est la journée. En haut de la vue d'ensemble, une phrase dit ce qui a été fait aujourd'hui et ce qui reste — « Aujourd'hui : maths faites », « Conjugaison pas encore » — suivie des quatorze derniers jours, une colonne par jour et une couleur par matière. Depuis que la conjugaison existe, une journée peut contenir deux séances, une seule ou aucune, et les compteurs cumulés (séances, série) ne le disaient pas : il fallait ouvrir l'historique et compter. Les jours antérieurs à l'ouverture de la conjugaison restent vides plutôt que barrés : ce ne sont pas des séances manquées.",
    ],
  },
  {
    date: '2026-09-05',
    items: [
      "Espace parent : les maths et la conjugaison ne se mélangent plus. Le temps de réponse moyen, le taux de bonnes réponses et l'historique des séances additionnaient les deux matières sur une même courbe — or rappeler 7 × 8 et écrire « nous chantions » ne se mesurent pas au même mètre, et la moyenne du jour ne disait plus grand-chose d'autre que la matière pratiquée ce jour-là. Ces trois sections suivent désormais le sélecteur de matière, comme le faisaient déjà la répartition par boîte et la grille Leitner. Les séances déjà enregistrées sont reclassées : rien n'est perdu.",
    ],
  },
  {
    date: '2026-08-24',
    items: [
      "Temps de réponse : les pauses ne comptent plus. Si le téléphone se verrouille au milieu d'une séance et que l'enfant reprend dix minutes plus tard, ces dix minutes n'entrent plus dans le temps de réponse — ni dans le temps moyen que vous voyez ici, ni dans le jugement « rapide » qui décide qu'un fait est assez solide pour être revu plus tard. Une réponse sue mais interrompue coûtait jusqu'ici sa progression au fait concerné. Et si l'enfant s'éloigne sans verrouiller, le temps moyen de la séance ne se laisse plus emporter : une réponse très au-dessus du rythme de la séance elle-même est ramenée à la plus longue réponse normale de cette séance — le seuil suit donc le tempo de votre enfant, il n'est pas fixé à sa place. Les séances déjà enregistrées gardent leur ancienne moyenne : elles ne sont pas recalculées.",
    ],
  },
  {
    date: '2026-08-18',
    items: [
      "Conjugaison à voix haute : l'enfant peut désormais répondre en épelant, comme on révise à l'oral — « chantons : o, n, s ». Le mode s'active avec le même réglage que les réponses parlées des maths (bouton micro pendant une séance) et le clavier reste le mode par défaut. Les lettres reconnues s'écrivent au fur et à mesure et restent corrigeables au clavier ; si le micro n'a pas bien entendu, l'app redemande gentiment — ce n'est jamais compté comme une erreur — et repasse au clavier au bout de deux essais. Pourquoi épeler plutôt que dire la forme : « chante », « chantes » et « chantent » se prononcent pareil, seule l'épellation dit vraiment l'orthographe. Bonus : sans le temps de frappe, la mesure de rapidité reflète enfin ce que l'enfant sait vraiment.",
    ],
  },
  {
    date: '2026-08-17',
    items: [
      "Nouvelle matière : la conjugaison. À côté des maths, l'accueil propose désormais une seconde tuile pour réviser les conjugaisons du CE2 — présent, imparfait et futur du 1er groupe et des verbes être, avoir, aller, faire, dire, venir, voir. Même méthode que les tables : un court test de placement au départ (l'image mystère démarre déjà partiellement révélée par ce qui est déjà su), des séances de 4 à 6 minutes, chaque phrase lue à voix haute, et une image mystère dédiée qui se dévoile au fil des révisions. L'enfant tape la terminaison sur un clavier de lettres, le radical étant déjà affiché — et l'orthographe du reste du mot n'est jamais pénalisée : une seule règle à la fois. La flamme de série est commune aux deux matières : une seule séance par jour suffit à l'entretenir.",
    ],
  },
  {
    date: '2026-07-27',
    items: [
      "Recap hebdomadaire du suivi à distance : si vous suivez la progression d'un enfant depuis votre appareil, vous pouvez recevoir une notification le dimanche soir pour penser à y jeter un œil. C'est indépendant du rappel quotidien de séance — celui-ci s'adresse à l'enfant sur son appareil, le recap à vous sur le vôtre, et vous pouvez activer l'un sans l'autre. La notification ne contient aucun chiffre (la progression reste chiffrée) : elle ouvre directement l'espace parent, où tout s'affiche.",
    ],
  },
  {
    date: '2026-07-25',
    items: [
      "Suivi à distance : votre enfant pratique sur un autre appareil (une tablette, un ancien téléphone) et vous n'aviez aucune visibilité sur sa progression. Depuis son espace parent, « Partager la progression » affiche un QR code ; scannez-le avec votre téléphone et son tableau de bord apparaît chez vous, mis à jour après chaque séance. Vous n'avez pas besoin d'avoir Tablito : le QR l'installe et ouvre directement l'espace parent. Si vous avez aussi un profil sur votre appareil, un sélecteur en haut de l'espace parent bascule entre le vôtre et celui de votre enfant. Aucune adresse e-mail, aucun compte : tout est chiffré, et « Ne plus partager » coupe le suivi immédiatement.",
    ],
  },
  {
    date: '2026-07-23',
    items: [
      "Nouveau niveau 3 : la division avec reste. Quand toutes les divisions sont maîtrisées (les 8 badges « Divisions par N »), l'app propose le geste suivant du programme (fin CE2 / CM1) : trouver le quotient et le reste quand ça ne tombe pas juste (« 45 ÷ 7 = 6, reste 3 »). La réponse se donne en deux temps (« Combien de fois ? » puis « Il reste combien ? »), une troisième image mystère se dévoile, et l'entretien des tables et des divisions continue en arrière-plan dans la même séance quotidienne. Rien ne change pour les enfants qui n'en sont pas là : le niveau est invisible avant d'être débloqué.",
    ],
  },
  {
    date: '2026-07-20',
    items: [
      "Espace parent : la liste « Faits les plus difficiles » oubliait les erreurs commises pendant les révisions bonus (les questions ajoutées pour compléter une séance courte). Le taux de bonnes réponses pouvait montrer des séances imparfaites alors que presque aucune erreur n'était listée. La liste reflète désormais toutes les erreurs des dernières séances, révisions bonus comprises.",
    ],
  },
  {
    date: '2026-07-01',
    items: [
      "Changement de téléphone simplifié : l'espace parent propose un bouton « Transférer » (section Sauvegarde). Un QR code s'affiche, on le scanne avec l'appareil photo du nouveau téléphone, et la progression s'y installe toute seule — fini le copier-coller de la sauvegarde. Sur iPhone, scannez plutôt le QR depuis l'app : écran d'accueil → « Déjà une progression ? » → « Scanner le QR de l'ancien appareil ». Le transfert est chiffré de bout en bout, valable 15 minutes et utilisable une seule fois. L'export/import classique reste disponible.",
    ],
  },
  {
    date: '2026-06-21',
    items: [
      "Les gels de série protègent désormais plusieurs jours d'absence consécutifs : chaque gel couvre un jour manqué, donc avec 2 gels en réserve une série survit à 2 jours d'absence d'affilée (avant, un seul jour était couvert et la série cassait dès le deuxième). La séance de retour consomme les gels en silence et le récap célèbre l'événement.",
    ],
  },
  {
    date: '2026-06-15',
    items: [
      "Image mystère qui ne se complétait jamais entièrement : les faits les plus difficiles (typiquement 7×9, 8×9, 9×9) pouvaient n'être jamais proposés à l'apprentissage, laissant quelques cases définitivement vides en bas de l'image — surtout si l'enfant butait sur la table de 9. Désormais ces derniers faits finissent toujours par être introduits, et l'image peut être dévoilée jusqu'au bout.",
    ],
  },
  {
    date: '2026-06-14',
    items: [
      "Tablito parle désormais anglais : l'interface est disponible en français et en anglais. La langue suit celle de l'appareil au premier lancement, et se change à tout moment dans l'espace parent (« Langue de l'application »). Tout est traduit — écrans, règles, badges, astuces — et même la voix : les questions et explications sont lues en anglais quand cette langue est choisie.",
    ],
  },
  {
    date: '2026-06-11',
    items: [
      "Plusieurs enfants sur le même appareil : l'espace parent propose désormais « Ajouter un enfant » (section Profils). Chaque enfant a son propre profil — progression, badges, série et images mystère séparés. Dès deux profils, l'app demande « Qui joue ? » au lancement, et un bouton en haut de l'accueil permet de changer de joueur à tout moment. Les profils existants sont conservés tels quels.",
    ],
  },
  {
    date: '2026-06-10',
    items: [
      "L'app s'appelle désormais Tablito (auparavant Multiplix) et vit à la nouvelle adresse tablito.app. C'est elle qu'il faut utiliser et partager désormais.",
    ],
  },
  {
    date: '2026-06-05',
    items: [
      "Nouveau niveau 2 — la division : quand l'enfant a décroché ses 8 badges de tables (de 2 à 9), l'app se met à réviser les mêmes faits sous forme de division (56 ÷ 7 = ?), avec sa propre image mystère à dévoiler. Toujours un seul bouton « C'est parti » : la séance du jour devient la division, et les quelques tables à réviser pour l'entretien y sont glissées au passage. Les divisions arrivent progressivement, et l'appli enseigne l'astuce clé : pour 56 ÷ 7, on cherche « 7 fois combien font 56 ? » (7 × ? = 56).",
    ],
  },
  {
    date: '2026-05-29',
    items: [
      "Nouveau rappel quotidien : activez-le dans l'espace parent (« Rappel quotidien ») pour recevoir chaque jour à 18h une notification qui invite l'enfant à réviser ses tables. Aucun rappel les jours où la séance est déjà faite. Désactivable à tout moment depuis le même endroit. Sur iPhone, il faut d'abord installer Tablito sur l'écran d'accueil.",
    ],
  },
  {
    date: '2026-05-26',
    items: [
      "Nouveau bouton « Partager l'app » dans l'espace parent : ouvre la feuille de partage du téléphone (iMessage, WhatsApp, mail…) pour envoyer le lien de Tablito à un autre parent. Sur ordinateur, le lien est copié dans le presse-papiers.",
    ],
  },
  {
    date: '2026-05-25',
    items: [
      "Étoile dorée corrigée : elle ne s'allumait pas vraiment selon la rapidité (bug d'origine). Désormais, une bonne réponse rapide affiche l'étoile avec ses rayons, une bonne réponse lente affiche l'étoile seule. Le signal visuel reflète enfin ce qui se passe en coulisse : seule une réponse rapide fait monter la boîte.",
      "Mode voix : le seuil de réponse rapide passe à 3 s (au lieu de 5 s, hérité du mode clavier). En clavier on reste à 5 s pour absorber le surcoût du pavé numérique. Avant, en voix, l'enfant pouvait monter de boîte avec une réponse à 4 s qui ne reflète pas la maîtrise.",
      "Badge Véloce : se décroche désormais après 5 étoiles dorées d'affilée dans une séance — au lieu de \"5 réponses sous 2 s\", un seuil qui n'apparaissait nulle part ailleurs et que les bonus reviews bien plus rapides masquaient partiellement.",
    ],
  },
  {
    date: '2026-05-22',
    items: [
      "Test de placement : les multiplications ratées (mauvaise réponse ou « Je ne sais pas ») ne sont plus introduites en douce via les autres résultats. Quand l'enfant rate 4×7 mais réussit 5×8, l'appli n'en déduit plus qu'il connaît 4×7 — ce fait sera proposé plus tard, avec son écran d'astuce, plutôt que de surgir sans préavis dans une séance.",
    ],
  },
  {
    date: '2026-05-19',
    items: [
      "Test de placement plus juste : les questions sont posées de la plus facile à la plus difficile, et le test s'arrête après 3 ratés consécutifs (« Je ne sais pas » compris). Un enfant qui maîtrise les tables faciles n'est plus mis à l'épreuve sur les ×7/×8/×9 inconnus, et les premières séances ne sont plus saturées de multiplications hors de son niveau.",
      "Nouveau bouton « Réinitialiser le profil » dans l'espace parent : efface les données et relance le test de placement. Utile pour recommencer à zéro ou changer d'enfant.",
    ],
  },
  {
    date: '2026-05-16',
    items: [
      "Gels de série : l'enfant gagne automatiquement un gel (❄️) tous les 7 jours d'affilée (2 max en réserve). Quand il manque un jour, le gel sauve la série en silence à la séance suivante — le récap célèbre l'événement. Plus de gros zéro après une seule journée d'absence.",
    ],
  },
  {
    date: '2026-05-13',
    items: [
      "Nouvelle règle bonus « ×11 » dans l'écran Règles : quand toutes les tables de 2 à 9 sont maîtrisées, l'enfant découvre l'astuce « il suffit de répéter le chiffre » (3×11 = 33, 7×11 = 77…). Pastille « Nouveau » discrète sur le bouton Règles le jour du déblocage.",
    ],
  },
  {
    date: '2026-05-08',
    items: [
      "Les deux derniers faits (8×9 et 9×9) ne sont plus bloqués par un planning de révision chargé : un slot leur est désormais réservé en fin de parcours, même quand 15+ révisions sont dues le même jour.",
      "Reconnaissance vocale plus fluide en séance : le micro reste actif toute la séance (moins de bips iOS).",
    ],
  },
  {
    date: '2026-05-06',
    items: [
      "Deux nouveaux badges intermédiaires pour combler le « désert » entre les badges du début et la maîtrise complète d'une table : « Première case révélée » (1ère multiplication passée en boîte 4) et « Première multiplication maîtrisée » (1ère en boîte 5). Ils se débloquent au moment où l'image mystère change visiblement de finesse pour la première fois.",
    ],
  },
  {
    date: '2026-05-01',
    items: [
      "Les badges « Table de N » tombent plus vite quand l'enfant a réussi le test de placement : un fait inféré à partir d'une réponse rapide démarre désormais en boîte 3 (et plus en boîte 2), reconnaissant la maîtrise déjà démontrée.",
    ],
  },
  {
    date: '2026-04-30',
    items: [
      "Les deux derniers faits (8×9 et 9×9) sont désormais bien introduits en fin de parcours, même si certains autres faits sont retombés en boîte 1.",
      "La pill « série » de l'écran d'accueil affiche maintenant l'état réel : si plusieurs jours sans séance complète, elle passe à « On s'y remet ? » au lieu de garder figée la dernière valeur.",
    ],
  },
  {
    date: '2026-04-29',
    items: [
      "Page « Nouveautés » accessible depuis l'espace parent (la voici).",
      "Le test de placement reconnaît maintenant les faits faciles déjà connus à partir des plus durs : 2×2, 2×3, etc. ne restent plus comme « non introduits » quand l'enfant a réussi des multiplications difficiles.",
      "Si le mode vocal est activé, la permission micro est demandée dès le premier tap après le lancement de l'app, plutôt qu'en pleine séance.",
    ],
  },
  {
    date: '2026-04-28',
    items: [
      "Le splash screen iOS n'affiche plus un carré indigo aux bords droits — un médaillon circulaire à la place.",
      "La séance redevient disponible automatiquement après minuit sans avoir à fermer l'app.",
      "Le feedback de fin de question peut maintenant scroller en mode paysage.",
    ],
  },
  {
    date: '2026-04-27',
    items: [
      "Possibilité de basculer entre clavier et micro pendant une séance, sans quitter.",
      "Modale détaillée au tap sur la pill de streak (jours d'affilée).",
      "Modale détaillée pour les badges, avec conditions et progression.",
      "L'écran ne s'éteint plus pendant une séance.",
      "Animation des règles d'introduction (×10) calée sur la voix.",
    ],
  },
  {
    date: '2026-04-25',
    items: [
      "Splash screens iOS pour iPhone et iPad.",
      "Landing marketing pour faciliter l'installation PWA depuis Safari.",
      "Page Confidentialité accessible depuis l'espace parent.",
      "Sous-titres explicatifs et liens « ? » vers le guide dans le dashboard parent.",
    ],
  },
];

const en: ChangelogEntry[] = [
  {
    date: '2026-12-13',
    items: [
      "Maths, level 4: the big tables. A child who had finished division with remainders had nothing new left to learn in maths; they now meet their tables again with tens — “7 × 80 = 560”, “560 ÷ 7 = 80” — which is what written multiplication and long division rely on. The trick is always the same: think in tens (7 × 8 tens = 56 tens). The level opens by itself once the eight “Remainders when dividing by N” badges are earned, with two new squares a day, a fourth mystery picture and its own badges. The three earlier levels keep being maintained in the same session.",
      'Conjugation: a third level, the passé composé, opens once level 2 is mastered. The auxiliary is shown and your child writes the past participle (“j’ai fait”, “il est venu”): 20 new forms, including the “é or er?” trap (“il a chanté” / “il va chanter”), four new rules, a new mystery picture and two badges.',
    ],
  },
  {
    date: '2026-11-29',
    items: [
      "Parent area → Progress over time: your child's progress since they started, month by month and subject by subject. The share of correct answers and the time per correct answer, from where they began to where they are now (\"77% → 90%\"), as charts and as numbers. Tablito now keeps a summary of every session, with no limit; the months before this update are rebuilt from what the device still had.",
    ],
  },
  {
    date: '2026-11-20',
    items: [
      "When several subjects are offered, the home screen nudges your child towards the one they have left aside the longest (\"How about a bit of conjugation? It's been 5 days!\") and highlights its tile. The others stay just as playable.",
    ],
  },
  {
    date: '2026-11-04',
    items: [
      "Conjugation: a second level opens once all three tenses are mastered, with verbs like finir, then pouvoir, vouloir and prendre. 23 new forms from the French year 5 curriculum, a new mystery picture and new badges. Forms already learned keep being reviewed in the same sessions.",
    ],
  },
  {
    date: '2026-10-30',
    items: [
      'A child can now play on two devices, for instance each parent\'s phone: their sessions sync both ways, even when played offline, without losing anything. In Parent area → Remote follow, show the child\'s QR code and scan it with the other phone, which offers to let them play there too.',
    ],
  },
  {
    date: '2026-10-28',
    items: [
      "Maths on the number pad: an answer is always confirmed with \"OK\", even with two digits. The pad used to submit on its own at the second digit: a typo went through with no way to erase it, and a session mixing multiplications and divisions (always one digit, so \"OK\") switched gestures from one question to the next. The time for this extra tap is allowed for: a quick answer still counts as quick.",
      "French conjugation on the keypad: an obvious typo is no longer counted wrong. When a finger lands on the next key (\"alljz\" for \"allez\", the j sits under the e), the answer is accepted and the correct form shown again. A real conjugation mistake still counts as one, even one key away (\"vous chantes\", \"vous aller\").",
    ],
  },
  {
    date: '2026-10-22',
    items: [
      "A session can now be stopped partway: the cross at the top left, then \"Stop\", brings your child back to the home screen without leaving the app (on Android, the back gesture does the same). Answers already given are kept, but a stopped session doesn't count toward the streak: your child can start it again from the home screen, with whatever is left to review.",
    ],
  },
  {
    date: '2026-10-21',
    items: [
      "English verbs, spoken answers: a correct recitation is no longer marked wrong because speech recognition wrote it down badly. It heard \"stand, Stuart, stood\" or \"write, road, written\"; the app now checks whether what it hears sounds like the right answer, and only marks it wrong on a real mistake (\"goed\", \"began, began\").",
    ],
  },
  {
    date: '2026-10-14',
    items: [
      "English verbs: the verbs \"seen in class\" can now be ticked before the very first session. On your child's device, the \"English verbs\" card is in the parent area from the start, and the ticked verbs then open the starting test. Until now it only appeared after a first session.",
    ],
  },
  {
    date: '2026-10-12',
    items: [
      "French conjugation: the spoken question now flows in one go — the whole sentence, with a beep where the answer goes («\u00a0Chanter. Demain, je [bip] à la fête.\u00a0»). The sentence used to stop at the gap, which sounded choppy, and the pause was so short the gap was hard to hear.",
      "English verbs: some recitations said the wrong form first — \"knew, knew, known\" instead of \"know, knew, known\". They have been redone, and every recitation is now checked against an automatic transcription.",
    ],
  },
  {
    date: '2026-10-11',
    items: [
      "French conjugation: the question now reads in the order your child works through it. The verb to conjugate comes first, in large type, followed by the sentence to complete. Until now it sat in small type in brackets under the sentence, even though in the future tense and for irregular verbs it is the only clue to which verb is asked. Your child now writes straight into the sentence, on the blank line, and rereads the whole sentence before checking. Read aloud, the verb also comes first, then the whole sentence (“Regarder. Bientôt, nous… les étoiles.”): the old wording, “Bientôt, nous… regarder”, sounded like “nous regarder”, the wrong form in the very place of the answer.",
    ],
  },
  {
    date: '2026-10-03',
    items: [
      "New subject: English irregular verbs. A third “English verbs” tile appears on the home screen. The app gives the base form, in English and out loud, and your child answers the other two forms, as in class: “go” → “went, gone”. They can say them aloud (the default, since saying them helps memory) or type them. 64 verbs, most frequent first, at most two new ones per session — and if the class follows its own list, tick the verbs “seen in class” in the parent area: they come first, with their own mystery picture and a badge per verb family (sing, sang, sung…). A few questions at the start spot the ones your child already knows. In the parent area, a dedicated card shows the verbs mastered and recent mistakes, such as “goed” instead of “went”. This subject is offered when the app is in French.",
      "French conjugation, the rules: they now have their own tab in the “My rules” screen and are shown rather than written out — the table of endings (tu → s, nous → ons…), the recipe for the imperfect and the future in numbered steps, the full conjugated tense, the exceptions set apart. A button reads them aloud for children who still read slowly. The hint shown during a session uses the same pictures.",
    ],
  },
  {
    date: '2026-09-29',
    items: [
      "Conjugation, parent area: under each verb form that needs practice, your child's latest wrong answers next to the expected form — “chanterais” instead of “chanterai”. Until now you could see that a form was missed, not how; yet mixing up the future and the conditional, dropping the e of the infinitive or writing “-ai” for “-ais” are not fixed the same way. Answers are recorded from this version on: older mistakes still count, without the detail.",
    ],
  },
  {
    date: '2026-09-26',
    items: [
      "The parent area has been reorganized. Until now everything was stacked on a single page, with one more tab for each level unlocked, and sections that didn't all follow the same tab. The overview now sticks to the essentials and stays the same size whatever your child's level: the day first (session done or not, the last fourteen days, the streaks), then one card per subject with the current level and its mastery bar — mastered, on track, still shaky, not seen yet —, the levels already completed staying checked off as long as they hold, and finally the three facts your child is struggling with most right now. Tap a card to open that subject's page: the Leitner grid level by level, the trend (accuracy or speed, one tap away), the facts that need practice and the session history. The settings (backup, remote follow-up, reminders, profiles) haven't changed: they're at the bottom of the overview.",
      "Parent area settings tidied up: they now sit in one list at the bottom of the overview, each row opening its own page — Remote follow, Profiles and backup, Help and info — or set right there (daily reminder, language). Two new things along the way. Every child on the device can now share their progress, not only the one currently selected. And a backup is imported by picking the exported file instead of pasting its content, after a confirmation that says what will be replaced.",
      "The week at a glance in the parent area: below the day, a few sentences say what your child did over the last 7 days — days practised, correct answers, speed, facts that moved up — and how it compares with the week before. It's also what the Sunday recap comes to tell you about. Under “Needs practice”, an idea to help at home, often the very trick the app teaches (“× 9 is like × 10, then take one away”). And on a shared tablet, every child now has a chip at the top of the parent area: see each one's progress without going back through “Who's playing?”, and without switching who is playing.",
    ],
  },
  {
    date: '2026-09-22',
    items: [
      "Streak freezes: a day saved by a freeze no longer counts toward earning the next one. Until now the streak carried on through the missed day and could reach a 7-day milestone thanks to it — the recap would then say, in the same session, \"your freeze saved your streak\" and \"you earned a freeze\". Now, after a freeze is used, your child needs 7 days in a row of practice again to earn a new one. The streak itself is unaffected.",
    ],
  },
  {
    date: '2026-09-16',
    items: [
      "Conjugation, future tense: the child now writes the whole form. Until now the stem was printed in front of the blank and only the ending had to be typed — except that in the future tense the stem is the infinitive itself: \"trouver\" was shown, and \"…ons\" was enough. Yet \"the future is built on the whole infinitive\" is precisely what this tense teaches (trouverons, not trouvrons): the question was handing over half the answer, and exactly the half that costs something. In the future tense the line is therefore left blank, as it already was for irregular verbs, and the child writes \"nous trouverons\" in full — by voice as well as on the keyboard. Nothing changes in the present or the imperfect, where the stem shown gives away nothing beyond the infinitive already recalled under the question. Thanks to the parent who spotted it.",
      "Upkeep reviews now go to the facts that actually need them. Once division opens up, the tables move to \"upkeep\": a few questions per session, the rest going to the current level. But those few questions were picked AT RANDOM among the facts due for review — so a rock-solid fact that only comes back every three weeks could take the slot of one just got wrong, which comes back every day. Facts that were slipping were therefore reviewed only about once every ten days, far too little to recover them; they piled up unnoticed, and since a division is only taught once its table is solid, the whole current level ended up stuck behind them. Reviews now go to the shakiest facts first, as they already did everywhere else in the app. For the same number of questions, a child in this situation recovers twice as many facts — and the waiting divisions finally arrive.",
      "Parent area: the feedback you send now attaches the history of the child you are LOOKING at. Until now it was always the profile on your device, even while you were viewing a remotely followed child\u2019s tab: we received feedback about your child alongside your own data — impossible to reproduce. The checkbox now says the name out loud.",
      "Every subject: the app no longer waits for a flawless session before teaching something new. Until now a new fact was introduced only if NO already-seen fact had dropped back to the first box — in other words, it took a session without a single mistake. That demand grew harsher as the child progressed: easy with eight facts learned, nearly impossible with fifty, where one slip per session is the norm. Children could sit for weeks with a dozen facts \"not introduced yet\" while everything else was solid. The app now looks at the SIZE of the shaky pile rather than its existence: it keeps introducing as long as at most three facts have dropped back, and pauses to consolidate only beyond that. The intent is unchanged — don't pile new material on shaky foundations — but it no longer turns against the child who is making progress. In simulation, an average learner sees every times table in half as many sessions, and a struggling learner gets to see them all, which simply did not happen before. Thanks to the parent who reported the twelve stuck divisions.",
    ],
  },
  {
    date: '2026-09-07',
    items: [
      "Parent area: one glance now tells you where the day stands. At the top of the overview, a line says what has been done today and what is left — \"Today: math done\", \"Conjugation not done yet\" — followed by the last fourteen days, one column per day and one colour per subject. Since conjugation exists, a day can hold two sessions, one, or none, and the running totals (sessions, streak) never said which: you had to open the history and count. Days before conjugation was unlocked stay blank rather than marked as missed — they were not missed sessions.",
    ],
  },
  {
    date: '2026-09-05',
    items: [
      "Parent space: math and conjugation no longer share a curve. The average response time, the correct answer rate and the session history added both subjects together — but recalling 7 × 8 and writing a verb form are not measured with the same yardstick, and the daily average ended up saying little beyond which subject was practised that day. Those three sections now follow the subject selector, just as the box distribution and the Leitner grid already did. Sessions already recorded are sorted into the right subject: nothing is lost.",
    ],
  },
  {
    date: '2026-08-24',
    items: [
      "Response times no longer count pauses. If the phone locks mid-session and your child picks it up ten minutes later, those ten minutes no longer count towards the response time — neither in the average shown here, nor in the \"quick answer\" judgement that decides a fact is solid enough to be reviewed later on. Until now, an answer your child knew but was interrupted on cost that fact its progress. And if they walk away without locking the screen, the session average no longer runs away with it: an answer far above the session's own rhythm is brought back to the longest normal answer of that session — so the bar follows your child's pace rather than being set for them. Sessions already recorded keep their old average: they are not recomputed.",
    ],
  },
  {
    date: '2026-08-18',
    items: [
      'Spelling out loud in French conjugation (a French-only subject, so this mode is too): the child can now answer by spelling the ending aloud, the way you would revise together — "chantons: o, n, s". It uses the same setting as spoken answers in math (the microphone button during a session), and the keyboard stays the default. Recognised letters appear as they are heard and can still be fixed on the keyboard; when the microphone mishears, the app simply asks again — never counted as a mistake — and hands over to the keyboard after two tries.',
    ],
  },
  {
    date: '2026-08-17',
    items: [
      'New subject: French conjugation (visible when the app language is French). Alongside math, the home screen offers a second tile to review the conjugations taught in French grade 2 — present, imperfect and future tenses. Same method as the times tables: a short placement test to start (the mystery picture begins partially revealed by what is already known), 4-6 minute sessions, every sentence read aloud, and a dedicated mystery picture that sharpens as reviews go. The child types the ending on a letter keyboard, with the verb stem already displayed — and spelling outside the ending is never penalized: one rule at a time. The streak flame is shared across subjects: one session a day keeps it alive.',
    ],
  },
  {
    date: '2026-07-27',
    items: [
      "Weekly recap for remote follow: if you follow a child's progress from your device, you can now get a notification on Sunday evening to remember to take a look. It is independent from the daily session reminder — that one is for the child on their device, the recap is for you on yours, and you can turn on either without the other. The notification carries no figures (the progress stays encrypted): it opens the parent area directly, where everything is shown.",
    ],
  },
  {
    date: '2026-07-25',
    items: [
      "Remote follow: your child practises on another device (a tablet, an old phone) and you had no visibility on their progress. From their parent area, \"Share progress\" shows a QR code; scan it with your phone and their dashboard appears on yours, refreshed after every session. You don't need to have Tablito already: the QR installs it and opens straight into the parent area. If you also have a profile on your device, a switcher at the top of the parent area flips between yours and your child's. No email address, no account: everything is encrypted, and \"Stop sharing\" cuts the follow immediately.",
    ],
  },
  {
    date: '2026-07-23',
    items: [
      'New level 3: division with remainders. Once every division is mastered (all 8 "Dividing by N" badges), the app moves on to the next skill in the curriculum: finding the quotient and the remainder when it doesn\'t come out even ("45 ÷ 7 = 6 r 3"). Answers come in two steps ("How many times?" then "What\'s left over?"), a third mystery picture reveals itself, and times-table and division upkeep continues in the background within the same daily session. Nothing changes for children who aren\'t there yet: the level stays invisible until it is unlocked.',
    ],
  },
  {
    date: '2026-07-20',
    items: [
      'Parent area: the "Hardest facts" list was missing mistakes made during bonus reviews (the extra questions added to fill out a short session). The accuracy chart could show imperfect sessions while almost no mistakes were listed. The list now reflects every mistake from recent sessions, bonus reviews included.',
    ],
  },
  {
    date: '2026-07-01',
    items: [
      'Switching phones made simple: the parent area now offers a "Transfer" button (Backup section). A QR code appears, you scan it with the new phone\'s camera, and the progress installs itself there — no more copy-pasting the backup. On iPhone, scan the QR from within the app instead: welcome screen → "Already have progress?" → "Scan the old device\'s QR code". The transfer is end-to-end encrypted, valid for 15 minutes and usable only once. The classic export/import remains available.',
    ],
  },
  {
    date: '2026-06-21',
    items: [
      'Streak freezes now protect several consecutive days off: each freeze covers one missed day, so with 2 freezes in reserve a streak survives 2 days off in a row (before, only a single day was covered and the streak broke on the second). The comeback session quietly spends the freezes and the recap celebrates it.',
    ],
  },
  {
    date: '2026-06-15',
    items: [
      'Mystery picture that never fully completed: the hardest facts (typically 7×9, 8×9, 9×9) could end up never being offered for learning, leaving a few tiles permanently blank at the bottom of the picture — especially if your child got stuck on the 9 times table. Now these last facts always get introduced eventually, and the picture can be revealed all the way.',
    ],
  },
  {
    date: '2026-06-14',
    items: [
      'Tablito now speaks English: the interface is available in both French and English. The language follows your device on first launch, and can be changed at any time in the parent area ("App language"). Everything is translated — screens, rules, badges, hints — and even the voice: questions and explanations are read aloud in English when that language is selected.',
    ],
  },
  {
    date: '2026-06-11',
    items: [
      'Several children on the same device: the parent area now offers "Add a child" (Profiles section). Each child has their own profile — separate progress, badges, streak and mystery pictures. As soon as there are two profiles, the app asks "Who\'s playing?" at launch, and a button at the top of the home screen lets you switch player at any time. Existing profiles are kept as they are.',
    ],
  },
  {
    date: '2026-06-10',
    items: [
      'The app is now called Tablito (previously Multiplix) and lives at its new address tablito.app. That is the one to use and share from now on.',
    ],
  },
  {
    date: '2026-06-05',
    items: [
      'New level 2 — division: once the child has earned their 8 times-table badges (from 2 to 9), the app starts reviewing the same facts as divisions (56 ÷ 7 = ?), with its own mystery picture to reveal. Still a single "Let\'s go" button: the day\'s session becomes division, and the few tables due for maintenance are slipped in along the way. Divisions arrive gradually, and the app teaches the key trick: for 56 ÷ 7, you look for "7 times what makes 56?" (7 × ? = 56).',
    ],
  },
  {
    date: '2026-05-29',
    items: [
      'New daily reminder: turn it on in the parent area ("Daily reminder") to get a notification every day at 6 pm inviting the child to review their tables. No reminder on days when the session is already done. Can be turned off at any time from the same place. On iPhone, you first need to install Tablito on the home screen.',
    ],
  },
  {
    date: '2026-05-26',
    items: [
      'New "Share the app" button in the parent area: it opens the phone\'s share sheet (iMessage, WhatsApp, email…) to send the Tablito link to another parent. On a computer, the link is copied to the clipboard.',
    ],
  },
  {
    date: '2026-05-25',
    items: [
      'Golden star fixed: it did not actually light up based on speed (an original bug). Now, a fast correct answer shows the star with its rays, a slow correct answer shows the star alone. The visual signal finally reflects what happens behind the scenes: only a fast answer moves the box up.',
      'Voice mode: the fast-answer threshold drops to 3 s (instead of 5 s, inherited from keyboard mode). In keyboard mode we keep 5 s to absorb the overhead of the number pad. Before, in voice mode, a child could move up a box with a 4 s answer that does not reflect mastery.',
      'Speedy badge: now earned after 5 golden stars in a row within a session — instead of "5 answers under 2 s", a threshold that appeared nowhere else and that the much faster bonus reviews partly masked.',
    ],
  },
  {
    date: '2026-05-22',
    items: [
      'Placement test: missed multiplications (wrong answer or "I don\'t know") are no longer quietly introduced via other results. When the child misses 4×7 but gets 5×8 right, the app no longer concludes that they know 4×7 — that fact will be offered later, with its tip screen, rather than popping up unannounced in a session.',
    ],
  },
  {
    date: '2026-05-19',
    items: [
      'Fairer placement test: questions are asked from easiest to hardest, and the test stops after 3 misses in a row ("I don\'t know" included). A child who has mastered the easy tables is no longer tested on the unknown ×7/×8/×9, and the first sessions are no longer flooded with multiplications above their level.',
      'New "Reset profile" button in the parent area: it erases the data and restarts the placement test. Useful for starting over or switching child.',
    ],
  },
  {
    date: '2026-05-16',
    items: [
      'Streak freezes: the child automatically earns a freeze (❄️) every 7 days in a row (2 max in reserve). When they miss a day, the freeze quietly saves the streak at the next session — the recap celebrates the event. No more big zero after a single day off.',
    ],
  },
  {
    date: '2026-05-13',
    items: [
      'New bonus "×11" rule in the Rules screen: once all the tables from 2 to 9 are mastered, the child discovers the trick "just repeat the digit" (3×11 = 33, 7×11 = 77…). A discreet "New" badge appears on the Rules button on the day it unlocks.',
    ],
  },
  {
    date: '2026-05-08',
    items: [
      'The last two facts (8×9 and 9×9) are no longer blocked by a busy review schedule: a slot is now reserved for them at the end of the journey, even when 15+ reviews are due on the same day.',
      'Smoother voice recognition during a session: the microphone stays active for the whole session (fewer iOS beeps).',
    ],
  },
  {
    date: '2026-05-06',
    items: [
      'Two new intermediate badges to fill the "desert" between the early badges and full mastery of a table: "First tile revealed" (1st multiplication moved to box 4) and "First multiplication mastered" (1st in box 5). They unlock at the moment the mystery picture visibly sharpens for the first time.',
    ],
  },
  {
    date: '2026-05-01',
    items: [
      'The "N times table" badges come faster when the child has passed the placement test: a fact inferred from a fast answer now starts in box 3 (no longer box 2), recognizing the mastery already shown.',
    ],
  },
  {
    date: '2026-04-30',
    items: [
      'The last two facts (8×9 and 9×9) are now properly introduced at the end of the journey, even if some other facts have fallen back to box 1.',
      'The "streak" pill on the home screen now shows the real state: if there have been several days without a full session, it switches to "Shall we get back to it?" instead of keeping the last value frozen.',
    ],
  },
  {
    date: '2026-04-29',
    items: [
      'A "What\'s new" page is accessible from the parent area (this one).',
      'The placement test now recognizes easy facts already known based on the harder ones: 2×2, 2×3, etc. no longer stay marked as "not introduced" when the child has succeeded at difficult multiplications.',
      'If voice mode is enabled, microphone permission is requested on the very first tap after launching the app, rather than mid-session.',
    ],
  },
  {
    date: '2026-04-28',
    items: [
      'The iOS splash screen no longer shows an indigo square with straight edges — a circular medallion instead.',
      'The session becomes available again automatically after midnight without having to close the app.',
      'The end-of-question feedback can now scroll in landscape mode.',
    ],
  },
  {
    date: '2026-04-27',
    items: [
      'You can now switch between keyboard and microphone during a session, without leaving.',
      'A detailed dialog when tapping the streak pill (days in a row).',
      'A detailed dialog for badges, with conditions and progress.',
      'The screen no longer turns off during a session.',
      'The intro rules animation (×10) is synced to the voice.',
    ],
  },
  {
    date: '2026-04-25',
    items: [
      'iOS splash screens for iPhone and iPad.',
      'A marketing landing page to make PWA installation from Safari easier.',
      'A Privacy page accessible from the parent area.',
      'Explanatory subtitles and "?" links to the guide in the parent dashboard.',
    ],
  },
];

export const changelogData: Record<Lang, ChangelogEntry[]> = { fr, en };
