/** Un scénario n'est que des données : le moteur et les règles sont les mêmes partout. */
import {
  ACTOR_DEFS,
  AMBASSADE,
  ATELIER,
  BRIDGE_COST_PER_PX,
  BUREAU,
  DUMP_COST,
  FABRICATE_REVENUE,
  OUTAGE,
  RECYCLE_REVENUE,
  REPAIR_REVENUE,
  ROUTE_COST_PER_PX,
} from './sim/defs';
import { BACS } from './sim/bacs';
import { MAPS, type MapId } from './sim/maps';
import type { Feature, Stage } from './sim/objectives';
import { UPGRADE_RATIO } from './sim/value';
import { MAX_LEVEL } from './sim/world';
import type { ActorKind, Prices, Pt, Res, Settings } from './sim/types';

export type Scenario = {
  id: string;
  name: string;
  hint: string;
  /** Étiquette de la carte dans le menu de la campagne. */
  level?: 'apprentissage' | 'facile' | 'moyen' | 'difficile' | 'extreme';
  map: MapId;
  budget: number;
  /** Prix propres au scénario ; ceux du jeu sinon. */
  prices?: Partial<Prices>;
  /** Bâtiments et routes offerts au départ ; `locked` : indestructibles. */
  actors: (Pt & { kind: ActorKind; res?: Res; locked?: boolean })[];
  roads: { points: Pt[]; locked?: boolean }[];
  /** Arrivée des quartiers : au hasard (le premier dès le départ), ou aux emplacements donnés, dans l'ordre. */
  quartiers: 'random' | Pt[];
  /** Matières en jeu au départ (plastique et verre sinon). */
  res?: Res[];
  /**
   * Réglages de départ, ceux du jeu sinon : saleté des déchets neufs (10 % sales, 3,3 % très sales) et des objets
   * rendus (propres), déchets émis par seconde et par quartier (0,5), déchets réparables (oui).
   */
  set?: Settings;
  /** Bâtiments que le joueur peut construire ; tous si absent. */
  build?: ActorKind[];
  /**
   * Notions cachées au départ (un palier peut les montrer) : l'argent, l'outil d'amélioration, l'argent par minute,
   * l'indice %. Sans argent, mettre aussi `budget: Infinity` : rien ne se paie.
   */
  hide?: Feature[];
  /** false : pas de cycle d'événements (quartiers, matières, saleté, émission, pannes). */
  events?: boolean;
  /** Paliers d'objectifs, dans l'ordre ; aucun : on joue jusqu'à la défaite. */
  stages: Stage[];
};

/** Réseau infini : rien au départ, aucune condition de réussite. */
export const infini = (map: MapId): Scenario => ({
  id: 'infini',
  name: MAPS[map].name,
  hint: MAPS[map].hint,
  map,
  budget: MAPS[map].budget,
  actors: [],
  roads: [],
  quartiers: 'random',
  stages: [],
});

/**
 * Trizzycle, le jeu parallèle (Réseau infini seulement) : les quartiers remplissent des bacs (jaune, verre, ordures,
 * puis biodéchets et encombrants) ; le bac jaune passe obligatoirement par le centre de tri.
 */
export const trizzycle = (map: MapId): Scenario => ({
  ...infini(map),
  id: 'trizzycle',
  budget: MAPS[map].budget + 150, // un tri et trois recycleurs avant le premier euro
  res: ['jaune', 'verre', 'gris'],
  // pas de saleté : la contamination devient la part de refus du bac jaune ; seuls les encombrants sont réparables
  set: { bacs: true, contamination: BACS.refus, veryDirty: 0, repairable: 0, returnRepairable: 0 },
});

// Mission 1 : le tutoriel. Une boucle à pans coupés (routes à 45°), un quartier qui n'émet que du plastique propre, un
// centre de tri déjà relié ; pas d'événements. Étape 1 : un recycleur relié, qui recycle ; étape 2 : un fabricant relié,
// qui fabrique ; étape 3 : la saleté arrive, au joueur de trouver où mettre les très sales ; une ambassade du tri
// présente les bâtiments de soutien.
const LOOP: Pt[] = [
  { x: 380, y: 250 },
  { x: 820, y: 250 },
  { x: 900, y: 330 },
  { x: 900, y: 470 },
  { x: 820, y: 550 },
  { x: 380, y: 550 },
  { x: 300, y: 470 },
  { x: 300, y: 330 },
  { x: 380, y: 250 },
];

export const MISSION_1: Scenario = {
  id: 'mission1',
  name: 'Premiers pas',
  level: 'apprentissage',
  hint: 'Le tutoriel : une boucle, un quartier, un centre de tri. Construis ce qui manque pour boucler la boucle.',
  map: 'plaine',
  budget: Infinity, // l'argent n'existe pas encore : il arrive en mission 3
  res: ['plastique'],
  // propre, sans réparables (ils viendront avec la mission 2), un déchet toutes les 4 s : le temps de lire et construire
  set: { contamination: 0, veryDirty: 0, emitRate: 0.25, repairable: 0, returnRepairable: 0 },
  // seulement ce qui sert : le tri est offert, le réparateur et le garage viendront plus tard
  build: ['recycleur', 'fabricant', 'decharge', 'ambassade'],
  hide: ['money', 'upgrade', 'rate', 'index'], // présentés en mission 3
  events: false,
  actors: [
    { kind: 'quartier', x: 160, y: 400, locked: true },
    { kind: 'tri', x: 600, y: 140, locked: true },
  ],
  roads: [
    // la boucle en deux moitiés : un tracé qui revient sur son départ ne serait pas posé
    { points: LOOP.slice(0, 5), locked: true },
    { points: LOOP.slice(4), locked: true },
    {
      points: [
        { x: 160, y: 400 },
        { x: 300, y: 400 },
      ],
      locked: true,
    },
    {
      points: [
        { x: 600, y: 140 },
        { x: 600, y: 250 },
      ],
      locked: true,
    },
  ],
  quartiers: [],
  stages: [
    {
      // l'étape 1 apprend aussi l'interface : la barre, la fiche de l'outil, la pose, la route, les interrupteurs
      intro: [
        {
          title: 'Bienvenue !',
          text: 'Voici une boucle : une route fermée où roulent les camions. Le quartier, à gauche, jette des déchets de plastique ; les camions les emportent tout seuls jusqu’au centre de tri, en haut. Tes objectifs sont à droite ; le temps et la pause, en haut.',
        },
        {
          title: 'Étape 1 : la barre d’outils',
          text: 'Tout se construit depuis la barre du bas, rangée par familles. Touche un bouton : sa fiche s’ouvre en bas à droite, et un second appui le relâche. Le tri n’a personne à qui donner ce qu’il trie : commence par le recycleur, qui transforme le plastique trié en matière recyclée.',
        },
      ],
      objectives: [
        { type: 'tool', tool: 'place:recycleur', text: 'Choisir le recycleur dans la barre' },
        {
          type: 'build',
          kind: 'recycleur',
          text: 'Le poser sur la carte',
          done: {
            title: 'Recycleur posé',
            text: 'Après chaque pose, l’outil se relâche : touche à nouveau son bouton pour en poser un autre. Mais les camions ne servent que les bâtiments reliés : avec l’outil route, le premier bouton, glisse du recycleur jusqu’à la boucle.',
          },
        },
        {
          type: 'link',
          kinds: ['recycleur'],
          text: 'Le relier à la boucle',
          done: {
            title: 'Recycleur relié',
            text: 'Les camions lui apportent le plastique trié. Les cases autour de chaque bâtiment montrent ce qu’il stocke : son bord devient orange quand il est presque plein, rouge quand il déborde. Un panneau « ! » et des cases cerclées de rouge signalent un paquet dont personne ne veut. Le panneau Affichage, à gauche, montre ou cache les noms des outils, la légende du haut, et les noms des bâtiments. Laisse tourner le temps de recycler 5 déchets.',
          },
        },
        { type: 'count', what: 'recycle', amount: 5 },
      ],
    },
    {
      intro: [
        {
          title: 'Étape 2 : fabriquer des objets',
          text: 'La matière recyclée s’entasse dans le recycleur. Elle doit redevenir des objets neufs, qui repartent au quartier : c’est ce qui referme la boucle. Pose un fabricant, puis relie-le à la boucle avec l’outil route.',
        },
      ],
      objectives: [
        {
          type: 'build',
          kind: 'fabricant',
          text: 'Placer un fabricant',
          done: {
            title: 'Fabricant posé',
            text: 'Il transforme la matière recyclée en objets neufs, et les renvoie aux quartiers.',
          },
        },
        {
          type: 'link',
          kinds: ['fabricant'],
          text: 'Relier le fabricant à la boucle',
          done: {
            title: 'La boucle est bouclée !',
            text: 'Les camions vont maintenant partout d’eux-mêmes : les déchets du quartier au tri, le plastique trié au recycleur, la matière au fabricant, et les objets neufs reviennent au quartier. Laisse-la tourner le temps de fabriquer 10 objets.',
          },
        },
        { type: 'count', what: 'fabricate', amount: 10 },
      ],
    },
    {
      // la saleté arrive, pour le neuf comme pour les objets rendus ; au plus 20 s sans sale, ni sans très sale
      set: { contamination: 0.3, veryDirty: 0.1, returnDirty: 0.3, returnVeryDirty: 0.1, dirtEvery: 20 },
      intro: [
        {
          title: 'Étape 3 : les déchets sales',
          text: `Le quartier jette maintenant aussi des déchets sales (●) et très sales (✖). Les sales passent par le centre de tri, qui les lave : propres, ils se recyclent comme les autres. Les très sales, eux, ne peuvent pas être traités : ni le tri ni le recycleur n’en veulent. Leur seule place est à la décharge. Tant qu’ils n’ont nulle part où aller, ils s’entassent dans le quartier.`,
        },
      ],
      events: [
        {
          at: 30,
          note: {
            title: 'Les bâtiments de soutien',
            text: 'Certains bâtiments ne traitent aucun déchet : ce sont les bâtiments de soutien, rangés à part dans la barre du bas. Ils aident le réseau à tenir. L’ambassade du tri en est un : ses ambassadeurs apprennent aux habitants à bien jeter, et les quartiers jettent moins de déchets sales et très sales. Comme tout bâtiment de soutien, elle n’agit que reliée à la route. Construis-en une et relie-la.',
          },
        },
      ],
      objectives: [
        {
          type: 'count',
          what: 'dump',
          amount: 1,
          done: {
            title: 'Très sale à la décharge',
            text: 'La décharge ne recycle rien : elle enterre. Chaque très sale qui y finit est une matière perdue pour la boucle.',
          },
        },
        {
          type: 'count',
          what: 'clean',
          amount: 3,
          done: {
            title: 'Déchets lavés',
            text: 'Le centre de tri a lavé ces déchets sales : une fois propres, ils se recyclent comme les autres.',
          },
        },
        {
          type: 'link',
          kinds: ['ambassade'],
          text: 'Construire une ambassade du tri et la relier',
          after: 30, // avec sa fenêtre
          done: {
            title: 'Ambassade ouverte',
            text: `Les quartiers jettent maintenant ${AMBASSADE.cut * 100} % de déchets sales et très sales en moins : la barre du haut affiche les taux réels. Elle ne traite rien elle-même : elle évite simplement des déchets à la décharge.`,
          },
        },
      ],
    },
  ],
};

const road = (x1: number, y1: number, x2: number, y2: number, locked?: boolean) => ({
  points: [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ],
  locked,
});

// Mission 2 : la boucle de la fin de la mission 1 tourne déjà (plastique, un peu de saleté, une décharge). Étape 1 : le
// verre, et son recycleur ; étape 2 : les réparables et le réparateur ; étape 3 : trois événements datés (un quartier
// tout de suite, le métal à 1 min, deux fois plus de déchets à 2 min), et il faut tenir 3 minutes. Simulé : qui relie
// le quartier et pose un recycleur de métal gagne ; sans recycleur de métal, on perd le plus souvent.
export const MISSION_2: Scenario = {
  id: 'mission2',
  name: 'Trier et réparer',
  level: 'apprentissage',
  hint: 'Ta boucle tourne déjà. Arrivent le verre, la réparation, puis l’imprévu : tiens 3 minutes.',
  map: 'plaine',
  budget: Infinity, // l'argent n'existe pas encore : il arrive en mission 3
  res: ['plastique', 'verre'],
  set: { emitRate: 0.3, repairable: 0, returnRepairable: 0 }, // saleté du jeu : 10 % de sales, 3 % de très sales
  build: ['tri', 'recycleur', 'fabricant', 'reparateur', 'decharge', 'ambassade', 'ressourcerie'],
  hide: ['money', 'upgrade', 'rate', 'index'], // présentés en mission 3
  events: false, // seulement ceux, datés, de l'étape 3
  actors: [
    { kind: 'quartier', x: 160, y: 400, locked: true },
    { kind: 'tri', x: 600, y: 140, locked: true },
    { kind: 'recycleur', x: 480, y: 400, res: 'plastique' },
    { kind: 'fabricant', x: 720, y: 400 },
    { kind: 'decharge', x: 760, y: 140 },
  ],
  roads: [
    { points: LOOP.slice(0, 5), locked: true },
    { points: LOOP.slice(4), locked: true },
    road(160, 400, 300, 400, true),
    road(600, 140, 600, 250, true),
    road(480, 400, 480, 550),
    road(720, 400, 720, 550),
    road(760, 140, 760, 250),
  ],
  quartiers: [{ x: 1060, y: 400 }], // le quartier de l'étape 3, à droite de la boucle
  stages: [
    {
      intro: [
        {
          title: 'Mission 2 : trier et réparer',
          text: 'Ta boucle de la mission 1 tourne déjà : le quartier, le centre de tri, un recycleur de plastique, un fabricant et une décharge. Cette fois, tout ne va pas rester aussi calme.',
        },
        {
          title: 'Étape 1 : le verre',
          text: 'Le quartier jette maintenant aussi du verre (en vert). Le centre de tri sépare les matières, mais un recycleur ne traite qu’une seule matière : sans recycleur de verre, le verre trié s’entasse dans le tri, qui finit par bloquer. Choisis le recycleur, puis « Verre » au-dessus de la barre, pose-le et relie-le à la boucle.',
        },
      ],
      objectives: [
        {
          type: 'build',
          kind: 'recycleur',
          res: 'verre',
          done: {
            title: 'Recycleur de verre construit',
            text: 'Le tri lui enverra tout le verre, et le plastique continue chez l’autre recycleur. Le tri se trompe parfois de recycleur : le paquet refusé est perdu.',
          },
        },
        { type: 'count', what: 'recycle', res: 'verre', amount: 5 },
      ],
    },
    {
      // 30 % de réparables, objets rendus compris : la ressourcerie a de quoi faire
      set: { repairable: 0.3, returnRepairable: 0.3 },
      intro: [
        {
          title: 'Étape 2 : réparer plutôt que recycler',
          text: `Certains déchets sont encore en bon état : ils portent une croix (✚). Le réparateur les remet à neuf et les renvoie tout droit au quartier, sans passer par le recycleur ni le fabricant. Il fait d’un coup le travail d’un recycleur et d’un fabricant, et un objet réparé dure deux fois plus longtemps avant de redevenir un déchet. Pose un réparateur et relie-le à la boucle.`,
        },
      ],
      objectives: [
        {
          type: 'build',
          kind: 'reparateur',
          done: {
            title: 'Réparateur construit',
            text: 'Le tri lui envoie d’abord les déchets réparables. Il est lent : quand il est plein, le surplus continue vers le recycleur, rien n’est perdu. Pour lui trouver plus de travail, la ressourcerie, un bâtiment de soutien, repère davantage de déchets réparables.',
          },
        },
        { type: 'count', what: 'repair', amount: 3 },
      ],
    },
    {
      intro: [
        {
          title: 'Étape 3 : l’imprévu',
          text: 'Jusqu’ici, rien ne bougeait. Maintenant, des événements arrivent : la bulle en haut de l’écran annonce le prochain, avec son compte à rebours. Tiens 3 minutes sans laisser déborder un quartier. Premier événement, tout de suite : un nouveau quartier, à droite. Relie-le à la boucle !',
        },
      ],
      events: [
        { at: 0, kind: 'quartier' },
        {
          at: 60,
          kind: 'matiere',
          note: {
            title: 'Nouveau déchet : le métal',
            text: 'Les quartiers jettent maintenant aussi du métal. Tant qu’il n’y a pas de recycleur de métal, le tri ne sait pas où l’envoyer : construis-en un avant qu’il ne bloque.',
          },
        },
        {
          at: 120,
          kind: 'emission',
          factor: 2,
          note: {
            title: 'Deux fois plus de déchets',
            text: 'Les quartiers jettent maintenant deux fois plus. Surveille ce qui se remplit : un deuxième centre de tri ou un deuxième recycleur peut soulager le premier. Plus qu’une minute !',
          },
        },
      ],
      objectives: [
        {
          type: 'survive',
          seconds: 180,
          done: {
            title: 'Trois minutes tenues !',
            text: 'Ton réseau a encaissé un nouveau quartier, plus de déchets et une nouvelle matière. C’est tout l’art de la boucle : l’adapter à ce qui arrive.',
          },
        },
      ],
    },
  ],
};

// Mission 3 : la rivière. Rive gauche, le quartier ; rive droite, toute la boucle (tri, deux recycleurs, un fabricant,
// une décharge)… plus une décharge inutile et deux détours qui ne font que des carrefours. Étape 1 : relier les rives
// (un pont) et faire le ménage (vendre, détruire une route) ; étape 2 : la rentabilité, l'argent par minute et l'indice
// apparaissent, dépasser 100 €/min ; étape 3 : des pannes de plus en plus graves chaque minute, l'atelier de
// maintenance et l'amélioration (qui écourte aussi les pannes), tenir 3 minutes. Simulé : sans atelier ni
// amélioration, on perd une fois sur deux ; avec l'un ou l'autre, on tient presque toujours.
export const MISSION_3: Scenario = {
  id: 'mission3',
  name: 'La rivière',
  level: 'apprentissage',
  hint: 'Un pont à construire, un réseau à nettoyer, puis la rentabilité et les pannes.',
  map: 'riviere',
  budget: 250,
  res: ['plastique', 'verre'],
  set: { emitRate: 0.3 },
  hide: ['upgrade', 'rate', 'index'], // dévoilés en cours de mission
  events: false,
  actors: [
    { kind: 'quartier', x: 300, y: 360, locked: true },
    { kind: 'tri', x: 880, y: 360, locked: true },
    { kind: 'recycleur', x: 880, y: 200, res: 'plastique' },
    { kind: 'recycleur', x: 880, y: 520, res: 'verre' },
    { kind: 'fabricant', x: 1040, y: 360 },
    { kind: 'decharge', x: 1040, y: 200 },
    { kind: 'decharge', x: 1180, y: 640 }, // la décharge en trop, au fond
  ],
  roads: [
    road(760, 140, 760, 600), // l'épine de la rive droite
    road(880, 360, 760, 360),
    road(880, 200, 760, 200),
    road(880, 520, 760, 520),
    road(1040, 360, 880, 360),
    road(1040, 200, 880, 200),
    road(1180, 640, 760, 600),
    // deux détours inutiles : rien que des carrefours où les camions ralentissent
    {
      points: [
        { x: 760, y: 280 },
        { x: 960, y: 280 },
        { x: 960, y: 360 },
      ],
    },
    {
      points: [
        { x: 760, y: 440 },
        { x: 960, y: 440 },
        { x: 960, y: 360 },
      ],
    },
  ],
  quartiers: [{ x: 1160, y: 470 }], // le quartier de l'étape 2, rive droite
  stages: [
    {
      intro: [
        {
          title: 'Mission 3 : l’argent entre en jeu',
          text: `Jusqu’ici, tout était gratuit. Désormais, tu as un budget, en haut à gauche. Chaque bâtiment et chaque route se paient à la construction : le prix est sur chaque bouton de la barre, et sur l’aperçu d’une route. En échange, chaque déchet recyclé te rapporte ${RECYCLE_REVENUE} €, chaque objet fabriqué ${FABRICATE_REVENUE} €, chaque objet réparé ${REPAIR_REVENUE} € ; la décharge, elle, coûte ${String(DUMP_COST).replace('.', ',')} € par déchet, et chaque bâtiment un peu d’entretien, en continu.`,
        },
        {
          title: 'Étape 1 : la rivière',
          text: 'Une rivière coupe la carte. Ton quartier est sur la rive gauche ; ton centre de tri et toute ta boucle, sur la rive droite. Rien ne les relie : le quartier va déborder. Trace une route du quartier jusqu’au réseau d’en face. Sur l’eau, elle devient un pont : l’aperçu te montre son prix avant de construire.',
        },
      ],
      events: [
        {
          at: 30,
          note: {
            title: 'Faire le ménage',
            text: 'Deux outils de la barre servent à défaire. « Démolir un bâtiment » (la maison barrée) le vend et te rend la moitié de ce qu’il a coûté ; « Supprimer une route » (la croix) efface une route. Ton réseau traîne une deuxième décharge, tout au fond, qui ne sert à rien : la première suffit. Et deux détours, au-dessus et au-dessous du tri, ne mènent qu’à des carrefours, où les camions ralentissent. Débarrasse-toi de tout ça.',
          },
        },
      ],
      objectives: [
        {
          type: 'link',
          kinds: ['tri'],
          text: 'Relier le quartier au centre de tri',
          done: {
            title: 'Pont construit',
            text: `Sur l’eau, une route coûte ${Math.round((ROUTE_COST_PER_PX + BRIDGE_COST_PER_PX) / ROUTE_COST_PER_PX)} fois plus cher qu’à terre. Traverse là où c’est étroit, et fais passer tous les trajets par le même pont plutôt que d’en construire un deuxième.`,
          },
        },
        {
          type: 'atMost',
          kind: 'decharge',
          count: 1,
          text: 'Vendre la décharge en trop',
          after: 30, // avec la fenêtre du ménage
          done: {
            title: 'Décharge vendue',
            text: 'La moitié de son prix t’est revenue. Sa route, qui ne menait plus nulle part, a disparu avec elle.',
          },
        },
        {
          type: 'cleared',
          at: [
            { x: 860, y: 280 },
            { x: 860, y: 440 },
          ],
          text: 'Détruire les 2 détours inutiles',
          after: 30,
          done: {
            title: 'Routes dégagées',
            text: 'Moins de carrefours, des camions plus rapides : chaque embranchement les ralentit.',
          },
        },
      ],
    },
    {
      show: ['rate', 'index'],
      intro: [
        {
          title: 'Étape 2 : la rentabilité',
          text: 'Deux nouveaux chiffres, en haut. Sous ton argent : ce que tu gagnes par minute (recyclage, fabrication, réparation) moins l’entretien de tes bâtiments, sans compter les constructions ; clique dessus pour le détail. Au centre, l’indice de circularité : la part des déchets jetés dans la dernière minute qui ont été recyclés ou réparés. Objectif : dépasser 100 € par minute. Un nouveau quartier arrive sur la rive droite : relie-le.',
        },
      ],
      events: [
        { at: 0, kind: 'quartier' },
        {
          at: 30,
          note: {
            title: 'Attention à la faillite',
            text: 'Si ton argent passe sous zéro, c’est la faillite : la mission est perdue. Une construction se paie d’un coup ; l’entretien, lui, court tant que le bâtiment existe. Un bâtiment qui ne sert à rien coûte donc tous les jours.',
          },
        },
      ],
      objectives: [
        {
          type: 'rate',
          amount: 100,
          done: {
            title: '100 € par minute !',
            text: 'Ta boucle rapporte bien plus qu’elle ne coûte : de quoi investir. Plus elle traite de déchets, plus elle rapporte.',
          },
        },
      ],
    },
    {
      show: ['upgrade'],
      intro: [
        {
          title: 'Étape 3 : les pannes',
          text: `Tes bâtiments vont tomber en panne : un bâtiment en panne s’arrête, grisé, le temps qu’on le répare. La première arrive bientôt ; chaque minute, il y en aura plus, et plus longues. L’atelier de maintenance, un bâtiment de soutien à relier à la route, raccourcit toutes les pannes de ${ATELIER.cut * 100} %. Tiens 3 minutes.`,
        },
      ],
      events: [
        { at: 20, kind: 'panne', count: 1, duration: 30 },
        {
          at: 40, // l'objectif bonus apparaît avec elle
          note: {
            title: 'Améliorer un bâtiment',
            text: `La flèche ↑ de la barre améliore un bâtiment : chaque niveau le fait travailler 50 % plus vite et raccourcit ses pannes de ${OUTAGE.levelCut * 100} %, jusqu’au niveau ${MAX_LEVEL}. Ça coûte ${UPGRADE_RATIO * 100} % de ce qu’il vaut (le prix s’affiche au survol), sans changer son entretien. En bonus, améliores-en un : le centre de tri, par exemple, par qui tout passe.`,
          },
        },
        {
          at: 80,
          kind: 'panne',
          count: 3,
          duration: 40,
          note: {
            title: 'Les pannes s’aggravent',
            text: 'Trois bâtiments à la fois, et plus longtemps. Un atelier de maintenance, des bâtiments améliorés ou en double limitent la casse.',
          },
        },
        {
          at: 140,
          kind: 'panne',
          count: 5,
          duration: 50,
          note: {
            title: 'Grosse panne',
            text: 'Cinq bâtiments d’un coup. Tiens bon : plus que 40 secondes !',
          },
        },
      ],
      objectives: [
        {
          type: 'survive',
          seconds: 180,
          done: {
            title: 'Trois minutes tenues !',
            text: 'Ton réseau a tenu malgré les pannes. Mission réussie : tu connais maintenant tout ce qui fait tourner une boucle.',
          },
        },
        {
          type: 'upgrade',
          text: 'Améliorer un bâtiment',
          bonus: true,
          after: 40,
          done: {
            title: 'Bâtiment amélioré',
            text: 'Plus rapide, et moins longtemps en panne : améliorer les bâtiments par qui tout passe est souvent le meilleur placement.',
          },
        },
      ],
    },
  ],
};

// Mission 4 : la ville (urbanisme). Sur la carte des lacs, un réseau mal planifié : la décharge contre le quartier de
// gauche, le tri juste sous celui du haut. Étape 1 : déplacer ce qui gêne, malgré les lacs ; étape 2 : le réparateur,
// bon voisin ; étape 3 : la ville grandit, des quartiers s'installent près des usines, tenir 3 minutes.
export const MISSION_4: Scenario = {
  id: 'mission4',
  name: 'La ville',
  level: 'apprentissage',
  hint: 'Les quartiers ont des voisins : éloigne ce qui les gêne, rapproche ce qui les aide.',
  map: 'lacs',
  budget: 300,
  res: ['plastique', 'verre'],
  set: { emitRate: 0.3, urbanisme: true, repairable: 0.3, returnRepairable: 0.3 },
  events: false,
  actors: [
    { kind: 'quartier', x: 120, y: 380, locked: true },
    { kind: 'quartier', x: 630, y: 110, locked: true },
    { kind: 'tri', x: 560, y: 230 }, // juste sous le quartier du haut
    { kind: 'decharge', x: 230, y: 470 }, // contre le quartier de gauche
    { kind: 'recycleur', x: 700, y: 330, res: 'plastique' },
    { kind: 'recycleur', x: 1000, y: 560, res: 'verre' },
    { kind: 'fabricant', x: 1160, y: 330 },
  ],
  roads: [
    // la grand-rue, entre les lacs
    {
      points: [
        { x: 120, y: 380 },
        { x: 750, y: 380 },
        { x: 750, y: 470 },
        { x: 1180, y: 470 },
      ],
    },
    road(630, 110, 560, 230),
    road(560, 230, 560, 380),
    road(230, 470, 230, 380),
    road(700, 330, 700, 380),
    road(1000, 560, 1000, 470),
    road(1160, 330, 1160, 470),
  ],
  // les quartiers de l'étape 3 : là où il reste de la place, souvent près des usines
  // (simulé : relier sans rien déplacer, ou seulement améliorer, déborde ; déplacer ce qui gêne et améliorer tient)
  quartiers: [
    { x: 1120, y: 650 }, // contre le recycleur de verre
    { x: 640, y: 300 }, // contre le recycleur de plastique
    { x: 330, y: 620 },
  ],
  stages: [
    {
      intro: [
        {
          title: 'Mission 4 : la ville',
          text: 'Ici, les quartiers ont des voisins. Un centre de tri, un recycleur, un fabricant et surtout une décharge trop proches les gênent : un quartier gêné jette plus de déchets, et plus sales. Un panneau violet de pollution le signale ; les deux tiens en ont un.',
        },
        {
          title: 'Étape 1 : les nuisances',
          text: 'Ton prédécesseur a posé la décharge contre le quartier de gauche, et le centre de tri juste sous celui du haut. Déplace-les : vends-les, puis reconstruis-les plus loin. Quand tu choisis un bâtiment, la zone de chaque quartier s’affiche en rouge : construis en dehors. Les lacs, eux, ne laissent pas beaucoup de place.',
        },
      ],
      objectives: [
        {
          type: 'calm',
          done: {
            title: 'Quartiers tranquilles',
            text: 'Plus aucun quartier gêné : ils jettent moins, et plus propre. Des routes plus longues, c’est le prix à payer ; un bon urbaniste trouve l’équilibre.',
          },
        },
      ],
    },
    {
      intro: [
        {
          title: 'Étape 2 : le bon voisin',
          text: 'Un bâtiment de traitement ne gêne pas toujours : le réparateur est un bon voisin. Près d’un quartier (zone verte quand tu le choisis), ses habitants jettent plus de déchets réparables, qu’il remet à neuf tout près. Pose un réparateur près d’un quartier.',
        },
      ],
      objectives: [
        {
          type: 'near',
          kind: 'reparateur',
          done: {
            title: 'Bon voisin',
            text: 'Le badge vert ✚ sur le quartier montre qu’il en profite. Le réparateur doit tout de même être relié à la route pour travailler.',
          },
        },
        { type: 'count', what: 'repair', amount: 8 },
      ],
    },
    {
      intro: [
        {
          title: 'Étape 3 : la ville grandit',
          text: 'La ville s’étend : de nouveaux quartiers vont s’installer là où il reste de la place, parfois près de tes usines. Tiens 3 minutes. Un quartier gêné jette plus, et finit par déborder : relie vite chaque nouveau venu, et déplace ce qui le gêne.',
        },
      ],
      events: [
        { at: 0, kind: 'quartier' },
        {
          at: 30,
          note: {
            title: 'Le bureau d’urbanisme',
            text: `Un bâtiment de soutien pour la ville qui grandit : relié à la route, le bureau d’urbanisme réduit de ${BUREAU.cut * 100} % la gêne de tous les quartiers, et renforce d’autant l’effet des réparateurs voisins. Améliore-le pour aller plus loin. Mais rien ne vaut un bâtiment bien placé.`,
          },
        },
        {
          at: 60,
          kind: 'quartier',
          note: {
            title: 'Encore un quartier',
            text: 'Regarde s’il porte le panneau de pollution : un bâtiment déplacé coûte moins cher qu’un quartier qui déborde.',
          },
        },
        {
          at: 120,
          kind: 'emission',
          factor: 1.3,
          note: {
            title: 'La ville grossit',
            text: 'Les quartiers jettent 30 % de plus. En bonus, finis sans aucun quartier gêné.',
          },
        },
      ],
      objectives: [
        {
          type: 'survive',
          seconds: 180,
          done: {
            title: 'La ville respire',
            text: 'Ta boucle a suivi la ville qui grandit. Urbaniste, c’est aussi ça : penser aux voisins avant de construire.',
          },
        },
        {
          type: 'calm',
          text: 'Finir sans aucun quartier gêné',
          bonus: true,
          after: 120,
          done: {
            title: 'Ville tranquille',
            text: 'Aucun quartier gêné alors que la ville a grandi : bel urbanisme !',
          },
        },
      ],
    },
  ],
};

// Mission 5 (facile) : une petite boucle sur la plaine, à qui il manque un recycleur de verre ; puis un deuxième quartier.
export const MISSION_5: Scenario = {
  id: 'mission5',
  name: 'Le marché',
  level: 'facile',
  hint: 'Une petite boucle tourne déjà, mais à moitié : complète-la, puis fais-la grandir.',
  map: 'plaine',
  budget: 250,
  res: ['plastique', 'verre'],
  set: { emitRate: 0.3 },
  events: false,
  actors: [
    { kind: 'quartier', x: 200, y: 360, locked: true },
    { kind: 'tri', x: 480, y: 360, locked: true },
    { kind: 'recycleur', x: 720, y: 240, res: 'plastique' },
    { kind: 'fabricant', x: 960, y: 360 },
    { kind: 'decharge', x: 480, y: 560 },
  ],
  roads: [
    road(200, 360, 480, 360),
    road(480, 360, 720, 240),
    road(720, 240, 960, 360),
    road(480, 360, 960, 360),
    road(480, 560, 480, 360),
  ],
  quartiers: [{ x: 260, y: 130 }],
  stages: [
    {
      intro: [
        {
          title: 'Mission 5 : le marché',
          text: 'Une petite boucle tourne déjà, mais le verre n’a pas de recycleur : il s’entasse au centre de tri, et ta circularité plafonne. Complète la boucle.',
        },
      ],
      objectives: [
        { type: 'build', kind: 'recycleur', res: 'verre' },
        { type: 'index', percent: 70 },
      ],
    },
    {
      intro: [
        {
          title: 'Étape 2 : le marché grandit',
          text: 'Un deuxième quartier s’installe au nord. Relie-le, et fais tourner la boucle : plus elle traite, plus elle rapporte.',
        },
      ],
      events: [{ at: 0, kind: 'quartier' }],
      objectives: [
        { type: 'count', what: 'fabricate', amount: 40 },
        { type: 'rate', amount: 60 },
      ],
    },
  ],
};

// Mission 6 (moyen) : deux quartiers sur une rive, rien d'autre ; tout bâtir, puis tenir 3 minutes d'événements.
export const MISSION_6: Scenario = {
  id: 'mission6',
  name: 'Les deux rives',
  level: 'moyen',
  hint: 'Deux quartiers et une rivière : bâtis toute la boucle, puis tiens bon quand tout s’accélère.',
  map: 'riviere',
  budget: 420,
  res: ['plastique', 'verre'],
  set: { emitRate: 0.25 },
  events: false,
  actors: [
    { kind: 'quartier', x: 250, y: 200, locked: true },
    { kind: 'quartier', x: 250, y: 540, locked: true },
  ],
  roads: [],
  quartiers: [{ x: 1000, y: 360 }],
  stages: [
    {
      intro: [
        {
          title: 'Mission 6 : les deux rives',
          text: 'Deux quartiers, rien d’autre : à toi de bâtir toute la boucle, tri, recycleurs, fabricant et décharge. La rivière coupe la carte : tout sur une rive, ou un pont bien placé ? Fais vite, les quartiers se remplissent.',
        },
      ],
      objectives: [
        { type: 'count', what: 'recycle', amount: 30 },
        { type: 'rate', amount: 80 },
      ],
    },
    {
      intro: [
        {
          title: 'Étape 2 : tout s’accélère',
          text: 'Un troisième quartier arrive sur l’autre rive, puis le métal, puis encore plus de déchets. Tiens 3 minutes.',
        },
      ],
      events: [
        { at: 0, kind: 'quartier' },
        {
          at: 60,
          kind: 'matiere',
          note: { title: 'Le métal', text: 'Une nouvelle matière : il lui faut son recycleur.' },
        },
        {
          at: 120,
          kind: 'emission',
          factor: 1.3,
          note: { title: 'Plus de déchets', text: 'Les quartiers jettent 30 % de plus. Améliore ce qui sature.' },
        },
      ],
      objectives: [{ type: 'survive', seconds: 180 }],
    },
  ],
};

// Mission 7 (difficile) : trois quartiers sur les lacs, urbanisme, pannes et ville qui grandit ; tenir 4 minutes.
export const MISSION_7: Scenario = {
  id: 'mission7',
  name: 'La métropole',
  level: 'difficile',
  hint: 'Trois quartiers, des lacs, des voisins exigeants et des pannes : construis une ville qui tient.',
  map: 'lacs',
  budget: 450,
  res: ['plastique', 'verre', 'metal'],
  set: { emitRate: 0.3, urbanisme: true, repairable: 0.3, returnRepairable: 0.3 },
  events: false,
  actors: [
    { kind: 'quartier', x: 120, y: 380, locked: true },
    { kind: 'quartier', x: 630, y: 110, locked: true },
    { kind: 'quartier', x: 1180, y: 640, locked: true },
    { kind: 'tri', x: 850, y: 560 },
  ],
  roads: [
    {
      points: [
        { x: 120, y: 380 },
        { x: 750, y: 380 },
        { x: 750, y: 470 },
        { x: 1180, y: 470 },
        { x: 1180, y: 640 }, // jusqu'au quartier : une impasse serait effacée au premier tracé
      ],
    },
    road(850, 560, 850, 470),
  ],
  quartiers: [
    { x: 330, y: 620 },
    { x: 1180, y: 180 },
  ],
  stages: [
    {
      intro: [
        {
          title: 'Mission 7 : la métropole',
          text: 'Trois quartiers, un centre de tri, et c’est tout. Bâtis une boucle qui recycle le plastique, le verre et le métal, sans gêner personne : les lacs ne laissent pas beaucoup de place.',
        },
      ],
      objectives: [{ type: 'calm' }, { type: 'rate', amount: 100 }],
    },
    {
      intro: [
        {
          title: 'Étape 2 : tenir la ville',
          text: 'Pannes, nouveaux quartiers, plus de déchets : tout arrive en même temps. Tiens 4 minutes.',
        },
      ],
      events: [
        { at: 30, kind: 'panne', count: 2, duration: 30 },
        {
          at: 60,
          kind: 'quartier',
          note: { title: 'Un quartier de plus', text: 'Relie-le, et regarde s’il est gêné.' },
        },
        {
          at: 120,
          kind: 'emission',
          factor: 1.3,
          note: { title: 'Plus de déchets', text: 'Les quartiers jettent 30 % de plus.' },
        },
        {
          at: 180,
          kind: 'panne',
          count: 4,
          duration: 40,
          note: { title: 'Grande panne', text: 'Quatre bâtiments d’un coup. Plus qu’une minute !' },
        },
        { at: 200, kind: 'quartier' },
      ],
      objectives: [
        { type: 'survive', seconds: 240 },
        { type: 'calm', text: 'Finir sans aucun quartier gêné', bonus: true, after: 200 },
      ],
    },
  ],
};

// Mission 8 (extrême) : l'archipel. Cinq îlots, des ponts droits de 160 px au plus, l'urbanisme : seule l'île du centre
// est assez loin des quartiers pour bâtir sans les gêner. Puis la tempête : quartiers, pannes, métal, plus de déchets.
export const MISSION_8: Scenario = {
  id: 'mission8',
  name: 'L’archipel',
  level: 'extreme',
  hint: 'Cinq îlots, des ponts courts, des voisins exigeants : chaque mètre carré compte.',
  map: 'ilots',
  budget: 450,
  res: ['plastique', 'verre'],
  set: { emitRate: 0.4, urbanisme: true, repairable: 0.3, returnRepairable: 0.3 },
  events: false,
  actors: [
    { kind: 'quartier', x: 180, y: 160, locked: true },
    { kind: 'quartier', x: 1100, y: 560, locked: true },
  ],
  roads: [],
  quartiers: [
    { x: 1100, y: 160 },
    { x: 210, y: 560 },
  ],
  stages: [
    {
      intro: [
        {
          title: 'Mission 8 : l’archipel',
          text: `Cinq îlots, deux quartiers, rien d’autre. Sur l’eau, une route devient un pont : tout droit, dans n’importe quelle direction, et court : il ne relie que des îlots voisins. Et les quartiers ne veulent pas d’usine à côté d’eux. Où bâtir ?`,
        },
      ],
      objectives: [
        { type: 'count', what: 'recycle', amount: 25 },
        { type: 'rate', amount: 60 },
      ],
    },
    {
      intro: [
        {
          title: 'Étape 2 : la tempête',
          text: 'Nouveaux quartiers, pannes, métal, plus de déchets : l’archipel va tanguer. Tiens 4 minutes.',
        },
      ],
      events: [
        { at: 0, kind: 'quartier' },
        { at: 60, kind: 'panne', count: 3, duration: 40 },
        {
          at: 120,
          kind: 'matiere',
          note: { title: 'Le métal', text: 'Une nouvelle matière débarque : il lui faut son recycleur, et sa place.' },
        },
        {
          at: 160,
          kind: 'emission',
          factor: 1.5,
          note: { title: 'Plus de déchets', text: 'Les quartiers jettent moitié plus.' },
        },
        {
          at: 200,
          kind: 'quartier',
          note: {
            title: 'Un quatrième quartier',
            text: 'Il s’installe sur l’îlot du bas, à gauche. Plus que 40 secondes !',
          },
        },
        { at: 210, kind: 'panne', count: 4, duration: 40 },
      ],
      objectives: [
        { type: 'survive', seconds: 240 },
        { type: 'calm', text: 'Finir sans aucun quartier gêné', bonus: true, after: 200 },
      ],
    },
  ],
};

export const CAMPAIGN: Scenario[] = [
  MISSION_1,
  MISSION_2,
  MISSION_3,
  MISSION_4,
  MISSION_5,
  MISSION_6,
  MISSION_7,
  MISSION_8,
];
