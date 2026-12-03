import {
  ACTOR_DEFS,
  AMBASSADE,
  ATELIER,
  BRIDGE_MAX,
  BUREAU,
  CATEGORY,
  type Category,
  OUTAGE,
  RESSOURCERIE,
  DUMP_COST,
  GARAGE,
  CROSS_COST,
  DEMOLISH_REFUND,
  FABRICATE_REVENUE,
  RECYCLE_REVENUE,
  REPAIR_REVENUE,
} from '../sim/defs';
import type { ActorKind } from '../sim/types';
import { OUTAGE_FROM } from '../modes/director';
import { MAX_LEVEL, RENOVATE_COST, UPGRADE_RATIO } from '../sim/world';
import type { Tool } from './store.svelte';
import { actorLabel } from '../render/theme';
import { BACS } from '../sim/bacs';

const fr = (n: number): string => String(n).replace('.', ',');

/**
 * `money` : ce que le bâtiment rapporte ou coûte à l'usage, omis quand la mission cache l'argent ; `urba` : son effet
 * sur les quartiers proches, quand l'urbanisme est actif.
 */
type ActorInfo = { name: string; role: string; money?: string; urba?: string; inputs: string; outputs: string };
export const ACTOR_INFO: Record<ActorKind, ActorInfo> = {
  quartier: {
    name: 'Quartier',
    role: 'Produit des déchets en continu et reçoit les objets neufs, qui redeviennent des déchets une minute plus tard. Il déborde si sa file reste pleine plus de 5 secondes : c’est la défaite.',
    inputs: 'objets neufs',
    outputs: 'déchets mélangés',
  },
  tri: {
    name: 'Centre de tri',
    role: 'Les quartiers lui envoient leurs déchets en priorité. Il lave les déchets sales, qui repartent propres au réparateur (✚) ou au recycleur de leur matière. Il se trompe parfois (10 % au départ).',
    urba: 'Urbanisme : gêne les quartiers proches (zone rouge pendant la pose) : ils jettent plus, et plus sale.',
    inputs: 'déchets mélangés',
    outputs: 'déchets triés',
  },
  recycleur: {
    name: 'Recycleur',
    role: 'Ne traite qu’une seule matière, choisie avant de le poser, et refuse les très sales. Produit de la matière recyclée.',
    money: `Paie ${fr(RECYCLE_REVENUE)} € par paquet propre, moitié pour un sale.`,
    urba: 'Urbanisme : gêne les quartiers proches (zone rouge pendant la pose) : ils jettent plus, et plus sale.',
    inputs: 'déchets d’une matière',
    outputs: 'matière recyclée',
  },
  fabricant: {
    name: 'Fabricant',
    role: 'Transforme la matière recyclée en objets neufs renvoyés vers les quartiers : c’est lui qui referme la boucle.',
    money: `${fr(FABRICATE_REVENUE)} € par objet.`,
    urba: 'Urbanisme : gêne un peu les quartiers proches (zone rouge pendant la pose).',
    inputs: 'matière recyclée',
    outputs: 'objets neufs',
  },
  reparateur: {
    name: 'Réparateur',
    role: 'Répare les déchets réutilisables (✚) en objets renvoyés aux quartiers, qui tiennent deux fois plus longtemps. Lent : le surplus part au recycleur.',
    money: `${fr(REPAIR_REVENUE)} € par objet, moitié s’il était sale.`,
    urba: 'Urbanisme : bon voisin. Près d’un quartier (zone verte pendant la pose), ses habitants jettent plus de déchets réparables.',
    inputs: 'déchets réutilisables',
    outputs: 'objets réparés',
  },
  garage: {
    name: 'Garage',
    role: `Entretient les camions. Relié à une route, il les fait rouler ${GARAGE.speed * 100} % plus vite et porter ${GARAGE.load} paquet de plus par niveau (seul le meilleur garage compte).`,
    inputs: 'rien',
    outputs: 'camions plus rapides et chargés',
  },
  ambassade: {
    name: 'Ambassade du tri',
    role: `Ses ambassadeurs apprennent aux habitants à bien jeter : par niveau, les quartiers jettent ${AMBASSADE.cut * 100} % de déchets sales et très sales en moins (seule la meilleure ambassade compte). Ne traite rien, mais doit être reliée à une route.`,
    inputs: 'rien',
    outputs: 'déchets moins sales',
  },
  ressourcerie: {
    name: 'Ressourcerie',
    role: `Repère, dans ce que jettent les quartiers, ce qui peut encore servir : par niveau, +${RESSOURCERIE.boost * 100} points de chances qu’un déchet soit réparable (✚), neuf comme rendu (seule la meilleure compte). Sans effet là où rien n’est réparable. Ne traite rien, mais doit être reliée à une route.`,
    inputs: 'rien',
    outputs: 'déchets plus souvent réparables',
  },
  atelier: {
    name: 'Atelier de maintenance',
    role: `Ses équipes interviennent sur les pannes : par niveau, les pannes de tous les bâtiments durent ${ATELIER.cut * 100} % de moins (seul le meilleur atelier compte). Ne traite rien, mais doit être relié à une route.`,
    inputs: 'rien',
    outputs: 'pannes plus courtes',
  },
  bureau: {
    name: 'Bureau d’urbanisme',
    role: `Planifie la ville : par niveau, la gêne des quartiers baisse de ${BUREAU.cut * 100} % et l’effet des réparateurs voisins grandit de ${BUREAU.boost * 100} % (seul le meilleur bureau compte). Ne traite rien, mais doit être relié à une route.`,
    inputs: 'rien',
    outputs: 'quartiers moins gênés',
  },
  decharge: {
    name: 'Décharge',
    role: 'Seule à prendre les déchets très sales. Absorbe sans limite.',
    money: `Coûte ${fr(DUMP_COST)} € par paquet et fait baisser l’indice de circularité.`,
    urba: 'Urbanisme : gêne beaucoup les quartiers proches (zone rouge pendant la pose) : ils jettent plus, et plus sale.',
    inputs: 'déchets très sales',
    outputs: 'rien (perte)',
  },
  // Trizzycle seulement
  composteur: {
    name: 'Composteur',
    role: 'Transforme les biodéchets (bac marron) en compost, renvoyé aux jardins des quartiers : une boucle courte, sans tri ni fabricant.',
    money: `Paie ${fr(RECYCLE_REVENUE)} € par paquet composté.`,
    urba: 'Urbanisme : gêne un peu les quartiers proches (zone rouge pendant la pose).',
    inputs: 'biodéchets',
    outputs: 'compost',
  },
  dechetterie: {
    name: 'Déchetterie',
    role: `Reçoit les encombrants et les sépare : ${BACS.reuse * 100} % de réparables (✚, pour le réparateur ; la ressourcerie en repère davantage), ${BACS.metal * 100} % de ferraille (pour le recycleur de métal), le reste aux ordures.`,
    urba: 'Urbanisme : gêne les quartiers proches (zone rouge pendant la pose).',
    inputs: 'encombrants',
    outputs: 'réparables, ferraille, ordures',
  },
  incinerateur: {
    name: 'Incinérateur',
    role: 'Brûle les ordures (bac gris et refus de tri) et en tire un peu d’énergie. Rien ne revient : l’indice de circularité n’y gagne rien.',
    money: `Rapporte ${fr(BACS.burn)} € par paquet brûlé.`,
    urba: 'Urbanisme : gêne beaucoup les quartiers proches (zone rouge pendant la pose).',
    inputs: 'ordures',
    outputs: 'énergie (la matière est perdue)',
  },
};

/** Trizzycle : ce qui change dans la fiche des bâtiments que les deux jeux partagent. */
const TRIZZY_INFO: Partial<Record<ActorKind, Partial<ActorInfo>>> = {
  quartier: {
    role: 'Remplit ses bacs en continu : jaune (emballages et papiers), verre, ordures, puis biodéchets et encombrants. Reçoit les objets neufs et le compost, qui reviennent dans un bac une minute plus tard. Il déborde si sa file reste pleine plus de 5 secondes : c’est la défaite.',
    outputs: 'bacs',
  },
  tri: {
    role: `Indispensable : lui seul ouvre le bac jaune. Il en sort du papier-carton, du plastique et du métal, chacun pour son recycleur, et écarte les refus de tri (${BACS.refus * 100} % au départ), envoyés aux ordures.`,
    inputs: 'bac jaune',
    outputs: 'papier, plastique, métal, refus',
  },
  recycleur: {
    role: 'Ne traite qu’une seule matière, choisie avant de le poser : papier, plastique ou métal (sortis du tri ou de la déchetterie), ou verre, que les quartiers livrent directement. Produit de la matière recyclée.',
    money: `Paie ${fr(RECYCLE_REVENUE)} € par paquet.`,
  },
  reparateur: {
    role: 'Répare les encombrants réutilisables (✚) que sort la déchetterie, en objets renvoyés aux quartiers, qui tiennent deux fois plus longtemps.',
    money: `${fr(REPAIR_REVENUE)} € par objet.`,
    inputs: 'encombrants réutilisables',
  },
  ambassade: {
    name: 'Centre de sensibilisation',
    role: `Ses animateurs apprennent aux habitants à bien trier : par niveau, ${AMBASSADE.cut * 100} % d’erreurs de tri en moins dans le bac jaune (seul le meilleur centre compte). Ne traite rien, mais doit être relié à une route.`,
    outputs: 'moins de refus de tri',
  },
  ressourcerie: {
    role: `Repère dans les encombrants ce qui peut encore servir : par niveau, +${RESSOURCERIE.boost * 100} points de réparables à la déchetterie (seule la meilleure compte). Ne traite rien, mais doit être reliée à une route.`,
  },
  decharge: {
    role: 'Enfouit les ordures (bac gris et refus de tri), sans limite : moins chère à bâtir qu’un incinérateur, mais chaque paquet coûte.',
    inputs: 'ordures',
  },
};

/** Fiche d'un bâtiment, dans Boucle ! ou dans Trizzycle (`bacs`). */
export const actorInfo = (kind: ActorKind, bacs = false): ActorInfo =>
  bacs ? { ...ACTOR_INFO[kind], ...TRIZZY_INFO[kind] } : ACTOR_INFO[kind];

export const CATEGORY_INFO: Record<Category, { name: string; text: string }> = {
  ville: { name: 'Ville', text: 'produit les déchets et reçoit les objets' },
  traitement: { name: 'Traitement', text: 'transforme ce que les camions apportent' },
  elimination: { name: 'Élimination', text: 'enterre ce qui ne se traite pas' },
  soutien: { name: 'Soutien', text: 'ne traite rien, mais aide le réseau à tenir' },
};

export const ACTOR_ORDER: ActorKind[] = [
  'quartier',
  'tri',
  'recycleur',
  'fabricant',
  'reparateur',
  'decharge',
  'garage',
  'ambassade',
  'ressourcerie',
  'atelier',
  'bureau',
];

/** Numéro d'affichage d'un acteur dans le livre : 01 à 11. */
export const actorNumber = (kind: ActorKind): string => String(ACTOR_ORDER.indexOf(kind) + 1).padStart(2, '0');

/** Chiffres du simulateur, formatés pour la fiche d'un acteur. */
export function actorStats(kind: ActorKind): { capacity: string; rate: string; cost: string; upkeep: string } {
  const d = ACTOR_DEFS[kind];
  return {
    capacity: d.capacity >= 1e6 ? 'file illimitée' : d.capacity ? `file ${d.capacity}` : 'pas de stock',
    rate: d.rate
      ? `${fr(d.rate)} / s`
      : kind === 'ambassade'
        ? `saleté −${AMBASSADE.cut * 100} % / niveau`
        : kind === 'ressourcerie'
          ? `réparables +${RESSOURCERIE.boost * 100} pts / niveau`
          : kind === 'atelier'
            ? `pannes −${ATELIER.cut * 100} % / niveau`
            : kind === 'bureau'
              ? `gêne −${BUREAU.cut * 100} % / niveau`
              : `camions +${GARAGE.speed * 100} % / niveau`,
    cost: d.cost === 0 ? 'offert' : `${d.cost} €`,
    upkeep: d.upkeep === 0 ? 'sans entretien' : `${fr(d.upkeep)} € / s`,
  };
}

export const ALL_TOOLS: Tool[] = [
  'route',
  'place:tri',
  'place:recycleur',
  'place:fabricant',
  'place:reparateur',
  'place:decharge',
  'place:garage',
  'place:ambassade',
  'place:ressourcerie',
  'place:atelier',
  'place:bureau',
  'upgrade',
  'renovate',
  'priority',
  'delete',
  'demolish',
];

/** Outils de Trizzycle : ceux de Boucle !, plus ses bâtiments propres, chacun à la fin de sa famille. */
export const TRIZZY_TOOLS: Tool[] = ALL_TOOLS.flatMap((t): Tool[] =>
  t === 'place:reparateur'
    ? [t, 'place:composteur', 'place:dechetterie']
    : t === 'place:decharge'
      ? [t, 'place:incinerateur']
      : [t],
);

/**
 * Outils de la barre, rangés par groupe : la route, une famille de bâtiments chacune, puis les actions. `build` : les
 * bâtiments constructibles (tous si absent) ; `without` : outils cachés ; `bacs` : ceux de Trizzycle.
 */
export function toolGroups(build?: ActorKind[], without: Tool[] = [], bacs = false): { name: string; tools: Tool[] }[] {
  const groups: { name: string; tools: Tool[] }[] = [];
  for (const tool of bacs ? TRIZZY_TOOLS : ALL_TOOLS) {
    const kind = tool.startsWith('place:') ? (tool.slice('place:'.length) as ActorKind) : null;
    if ((kind && build && !build.includes(kind)) || without.includes(tool)) continue;
    const name = kind ? CATEGORY_INFO[CATEGORY[kind]].name : tool === 'route' ? 'Routes' : 'Actions';
    if (groups.at(-1)?.name === name) groups.at(-1)!.tools.push(tool);
    else groups.push({ name, tools: [tool] });
  }
  return groups;
}

const ACTION_LABEL: Record<Exclude<Tool, `place:${string}`>, string> = {
  route: 'Route',
  upgrade: 'Améliorer',
  renovate: 'Rénover',
  priority: 'Priorité',
  delete: 'Effacer',
  demolish: 'Démolir',
};
/** Nom court d'un outil, sous son bouton : celui du bâtiment sur le plateau, ou de l'action. */
export const toolLabel = (tool: Tool, bacs = false): string =>
  tool.startsWith('place:')
    ? actorLabel(tool.slice('place:'.length) as ActorKind, bacs)
    : ACTION_LABEL[tool as keyof typeof ACTION_LABEL];

/**
 * Titre et texte de l’infobulle d’un outil de la barre d’actions ; `money` faux : sans un mot d'argent ; `urba` : avec
 * l'effet du bâtiment sur les quartiers proches.
 */
export function toolInfo(tool: Tool, money = true, urba = false, bacs = false): { title: string; text: string } {
  if (tool.startsWith('place:')) {
    const kind = tool.slice('place:'.length) as ActorKind;
    const { name, role, money: pay, urba: near } = actorInfo(kind, bacs),
      cat = CATEGORY_INFO[CATEGORY[kind]];
    return {
      title: `Placer : ${name.toLowerCase()}`,
      text: `${cat.name} : ${cat.text}. ${role}${urba && near ? ` ${near}` : ''}${money ? `${pay ? ` ${pay}` : ''} Coût : ${ACTOR_DEFS[kind].cost} €.` : ''}`,
    };
  }
  switch (tool) {
    case 'route':
      return {
        title: 'Tracer une route',
        text: `Glisse entre deux bâtiments ou routes. Les routes sont à double sens et les camions choisissent leur chemin. Si une route proche peut servir, le tracé s’y branche au lieu de tout reconstruire. Sur l’eau, un pont : tout droit, sans coude, ${BRIDGE_MAX} px au plus${money ? `, et bien plus cher. Croiser une route : un carrefour (${CROSS_COST} €).` : '. Croiser une route fait un carrefour.'} Les camions ralentissent aux embranchements.`,
      };
    case 'upgrade':
      return {
        title: 'Améliorer',
        text: `Touche un acteur pour monter son niveau (jusqu’au niveau ${MAX_LEVEL}) : il traite plus vite, et ses pannes durent ${OUTAGE.levelCut * 100} % de moins par niveau. Coût : ${UPGRADE_RATIO * 100} % de la valeur du bâtiment (achat et améliorations déjà payées), affiché au survol. Sans effet sur les quartiers et les décharges.`,
      };
    case 'renovate':
      return {
        title: 'Rénover',
        text: `Touche un acteur pour vider ses files d’attente en urgence (les paquets sont perdus).${money ? ` Coût : ${RENOVATE_COST} €.` : ''}`,
      };
    case 'priority':
      return {
        title: 'Priorité',
        text: 'Touche un bâtiment pour changer sa priorité (0, 1 ou 2). À type égal, le plus prioritaire est servi d’abord.',
      };
    case 'demolish':
      return {
        title: 'Démolir un bâtiment',
        text: `Touche un bâtiment pour le raser ; les routes qui passaient par lui restent.${money ? ` Tu récupères ${DEMOLISH_REFUND * 100} % de sa valeur (achat et améliorations) ;` : ''} Les paquets stockés sont perdus. Les quartiers ne se démolissent pas.`,
      };
    default:
      return {
        title: 'Supprimer une route',
        text: 'Touche un tronçon de route pour le supprimer. Les paquets qui y roulent sont perdus.',
      };
  }
}

export interface HelpPage {
  layout: 'goal' | 'board' | 'routes' | 'suivi' | 'actors' | 'tools' | 'tips';
  title: string;
  /** Mot géant très pâle en fond de double page. */
  backdrop: string;
  /** Précision affichée à côté du titre (ex. « 1/2 »). */
  subtitle?: string;
  paragraphs?: string[];
  actors?: ActorKind[];
  tools?: Tool[];
}

export const HELP_PAGES: HelpPage[] = [
  {
    layout: 'goal',
    title: 'But du jeu',
    backdrop: 'BOUCLE',
    paragraphs: [
      'Tu régules un réseau de recyclage. Les quartiers produisent des déchets sans arrêt : ta mission est de les garder en boucle. Les déchets sont triés, recyclés, transformés en objets neufs qui reviennent aux quartiers, et le cycle recommence.',
      'Deux jauges comptent : le budget (€), rempli par les recycleurs, fabricants et réparateurs (les « +€ » sur le plateau ; touche le budget pour le détail), et l’indice de circularité (%), la part des déchets réellement recyclés ou réparés sur la dernière minute.',
      'La partie s’arrête si un quartier déborde plus de 5 secondes, ou si le budget passe sous zéro. Le score est le temps tenu, puis l’indice. En campagne, chaque mission fixe un objectif, affiché en haut : l’atteindre gagne la mission.',
    ],
  },
  {
    layout: 'board',
    title: 'Lire le plateau',
    backdrop: 'PLATEAU',
    paragraphs: [
      'Chaque acteur est un bâtiment : des maisons pour le quartier, une usine violette pour le tri, une usine de la couleur de sa matière pour le recycleur, un toit en dents de scie pour le fabricant, une maison à croix pour le réparateur, un tas pour la décharge.',
      'Les camions transportent les paquets : la couleur de la caisse donne la matière, un point brun un déchet sale, une croix brune un très sale, une croix blanche un déchet réutilisable.',
      'Sous chaque acteur, les cases montrent son stock : un carré est un déchet, un rond de la matière recyclée, un triangle un objet. Un cadre rouge et un « ! » signalent un paquet que personne de relié ne veut : il attend, et finit par remplir le bâtiment. Un halo rouge annonce le débordement d’un quartier.',
      'Un acteur grisé est en panne pendant quelques secondes : il ne traite plus rien, mais les paquets continuent de s’empiler devant lui.',
    ],
  },
  {
    layout: 'routes',
    title: 'Les routes',
    backdrop: 'ROUTES',
    paragraphs: [
      'Glisse depuis un bâtiment ou une route jusqu’à un autre. Les routes sont à double sens : relie tout au même réseau et les camions prennent le plus court chemin.',
      'Si une route proche peut servir, le nouveau tracé s’y branche. Pendant le glisser, le sombre sera construit, le clair est réutilisé, et le prix s’affiche.',
      `Les camions ralentissent aux embranchements et aux carrefours (feux). Croiser une route coûte ${CROSS_COST} € de plus ; s’y brancher ne coûte que le tronçon neuf.`,
      'On ne construit pas sur l’eau, mais une route la franchit par un pont, bien plus cher. Supprimer un tronçon efface aussi les impasses qui en restent.',
    ],
  },
  {
    layout: 'suivi',
    title: 'Suivre la partie',
    backdrop: 'SUIVI',
    paragraphs: [
      `L’argent s’affiche là où il bouge : +${fr(RECYCLE_REVENUE)} € au recycleur, +${fr(FABRICATE_REVENUE)} € au fabricant, +${fr(REPAIR_REVENUE)} € au réparateur ; la décharge et l’entretien coûtent. Touche le budget pour le détail par minute.`,
      'Un très sale va droit à la décharge. Les autres vont au tri s’il y en a un, sinon au réparateur (✚) ou au recycleur. La matière recyclée va au fabricant, les objets aux quartiers.',
      'La barre du haut montre les matières en jeu (en rouge : sans recycleur), les formes et la part de déchets sales. Une annonce signale chaque évolution : nouvelle matière, plus de saleté, plus de déchets.',
      `La bulle du haut compte à rebours avant le prochain événement ; les pannes commencent à ${OUTAGE_FROM / 60} minutes. Le bouton ❚❚ ou la touche Échap met en pause, pour lire l’aide ou quitter.`,
    ],
  },
  {
    layout: 'actors',
    title: 'Les acteurs',
    subtitle: '1/2',
    backdrop: 'ACTEURS',
    actors: ['quartier', 'tri', 'recycleur', 'fabricant', 'reparateur'],
  },
  {
    layout: 'actors',
    title: 'Les acteurs',
    subtitle: '2/2',
    backdrop: 'CIRCUIT',
    actors: ['decharge', 'garage', 'ambassade', 'ressourcerie', 'atelier', 'bureau'],
  },
  {
    layout: 'tools',
    title: 'Les outils',
    backdrop: 'OUTILS',
    paragraphs: [
      'Choisis un outil dans la barre du bas, puis touche ou glisse sur le plateau. Survole un bouton pour lire son effet.',
    ],
    tools: ALL_TOOLS,
  },
  {
    layout: 'tips',
    title: 'Conseils',
    backdrop: 'ASTUCES',
    paragraphs: [
      'Construis ton réseau étape par étape : un réseau complet bâti d’un coup épuise le budget de départ en quelques secondes.',
      'Relie vite chaque nouveau quartier : sans route, il déborde en moins d’une minute.',
      'Un déchet sale rapporte moitié moins : un centre de tri le lave. Garde une décharge reliée pour les très sales.',
      'Un « ! » ne disparaît pas seul : raccorde le bâtiment qui manque, ou vide la file avec « Rénover », sinon tout se bouche.',
    ],
  },
];
