# Boucle !

Jeu de gestion sur l'économie circulaire : on relie quartiers, tris, recycleurs, fabricants, réparateurs et
décharges pour que les déchets reviennent en objets. L'indice de circularité (recyclé + réparé / émis) mesure la
partie.

Un seul moteur ; chaque mode est un **scénario** (`src/scenarios.ts`) : carte, budget, éléments de départ (dont
certains indestructibles), arrivée des quartiers, prix éventuels et condition de réussite.

- **Réseau infini** : quatre cartes (plaine, rivière, lacs, îlots), rien au départ, jusqu'au débordement ou à la faillite.
- **Campagne, mission 1 (tutoriel)** : une boucle à pans coupés, un quartier qui n'émet que du plastique, un centre
  de tri déjà relié, aucun événement. Des fenêtres d'explication (le temps s'arrête) guident trois étapes
  d'objectifs : un recycleur relié qui recycle 5 déchets ; un fabricant relié qui fabrique 10 objets ; puis arrivent
  les déchets sales et très sales : en jeter 1 très sale (il en arrive au moins un toutes les 20 s), en laver 3
  sales, et construire puis relier une ambassade du tri (un bâtiment de soutien, à 0:30). La décharge n'est jamais
  nommée comme à construire : au joueur de la trouver. La barre ne propose que recycleur, fabricant, décharge et
  ambassade.
- **Campagne, mission 2 (trier et réparer)** : la boucle de fin de mission 1 tourne déjà, avec un peu de saleté et
  une décharge. Étape 1 : le verre (un recycleur de verre, 5 déchets de verre recyclés) ; étape 2 : les réparables,
  30 % des déchets (un réparateur, 3 objets réparés ; la ressourcerie en repère davantage) ; étape 3 : trois événements
  datés, une fenêtre chacun (un quartier tout de suite, le métal à 1 min, deux fois plus de déchets à 2 min), tenir 3
  minutes.
- **Menu de la campagne** : une grille de missions (numéro, nom, carte) ; la mission choisie affiche son message et
  son bouton Jouer ; un ✓ vert marque celles réussies pendant la session (non gardé d'une session à l'autre).
- **Missions 5 à 7** : « Le marché » (facile, plaine : compléter une boucle à qui il manque le recycleur de verre, 70 %
  de circularité, puis un deuxième quartier), « Les deux rives » (moyen, rivière : tout bâtir pour deux quartiers, puis
  3 minutes d'événements), « La métropole » (difficile, lacs, urbanisme : trois quartiers sans les gêner, 100 €/min, puis
  4 minutes de pannes et de nouveaux quartiers). Simulé : un joueur qui ne fait qu'améliorer perd la 7 ; doubler le tri
  et le fabricant la gagne.
- **Mission 8 « L'archipel »** (extrême, îlots, urbanisme) : cinq îlots séparés par des bras d'eau, peu de place
  pour bâtir loin des quartiers. Étape 1 : 25 recyclés et 60 €/min ; étape 2 : tenir 4 minutes (un quartier tout de
  suite, 3 pannes de 40 s à 1:00, le métal à 2:00, moitié plus de déchets à 2:40, un 4e quartier à 3:20, 4 pannes à
  3:30). Simulé : sans atelier ni améliorations, on déborde ; avec, on gagne le plus souvent.
- **Ponts** : sur l'eau, une route va tout droit (n'importe quel angle, sans coude) sur 160 px au plus.
- **Missions 1 et 2** : pas d'argent du tout (budget illimité et caché, aucun prix, aucun gain affiché), ni
  amélioration, ni indice de circularité (%) : ces notions arrivent en mission 3.
- **Campagne, mission 3 (la rivière)** : l'argent entre en jeu (budget, prix, gains, entretien), présenté dès la
  première fenêtre. Le quartier sur une rive, toute la boucle sur l'autre. Étape 1 : relier les
  rives (un pont, 9 fois plus cher qu'une route) puis faire le ménage à 0:30 (vendre la décharge en trop, détruire
  deux détours qui ne font que des carrefours). Étape 2 : l'argent par minute et l'indice apparaissent, un deuxième
  quartier arrive, dépasser 100 €/min ; à 0:30, l'alerte sur la faillite. Étape 3 : des pannes chaque minute, de plus
  en plus graves (1 bâtiment 30 s, puis 3 pendant 40 s, puis 5 pendant 50 s), tenir 3 minutes ; l'atelier de
  maintenance et l'amélioration (qui apparaît alors, avec un objectif bonus à 0:40) écourtent les pannes.
- **Campagne, mission 4 (la ville)** : l'urbanisme, sur la carte des lacs. Étape 1 : éloigner la décharge et le tri
  qui gênent les deux quartiers (vendre, reconstruire hors de leur zone) ; étape 2 : un réparateur près d'un quartier,
  8 objets réparés ; étape 3 : la ville grandit, deux quartiers s'installent contre les recycleurs (0:00 et 1:00),
  30 % de déchets en plus à 2:00, tenir 3 minutes ; bonus : finir sans aucun quartier gêné. Simulé : relier sans
  rien déplacer, ou seulement améliorer, déborde ; déplacer ce qui gêne et améliorer tient.
- **Urbanisme** (mission 4 seulement pour l'instant ; le Réseau infini n'est pas encore équilibré avec) : dans un
  rayon de 220 px, un tri, un recycleur, un fabricant (moitié) ou une décharge (double) gênent un quartier, d'autant
  plus qu'ils sont près : par point de gêne, +50 % de déchets, et deux fois plus de chances qu'ils soient sales ou très
  sales. Un réparateur proche, au contraire, rend ses déchets plus souvent réparables. Panneau violet de pollution sur un quartier gêné, badge ✚ vert s'il a un réparateur voisin, zones rouges ou vertes pendant la pose. Bâtiment de soutien :
  le bureau d'urbanisme (relié à une route) réduit la gêne de 25 % et renforce les réparateurs voisins de 25 % par
  niveau. File d'attente des bâtiments : des cases en arc autour de la pastille, de la couleur de la matière.
- **Familles de bâtiments** : ville (quartier), traitement (tri, recycleur, fabricant, réparateur), élimination
  (décharge), soutien (garage, ambassade du tri, ressourcerie, atelier de maintenance : ne traitent rien, aident le
  réseau à tenir, à condition d'être reliés à une route).
- **Interface (pensée pour la tablette)** : l'outil de pose se relâche après chaque pose ; un second appui sur un
  outil le relâche aussi ; la fiche de l'outil choisi s'ouvre en bas à droite (pas de survol au doigt) ; à gauche, le
  panneau Affichage (repliable) : noms sous les outils, légende du haut, noms des bâtiments sur le plateau ; le bord d'un bâtiment passe à l'orange au-delà des deux tiers de sa file, au rouge quand elle est pleine ; un panneau « ! » et des cases cerclées de rouge signalent un paquet dont personne ne veut. La mission 1 apprend l'interface dès son étape 1.
- **Pannes** : un bâtiment en panne est grisé, avec ses secondes restantes au centre. 20 s de base ; −20 % par niveau du bâtiment, −25 % par niveau du meilleur atelier de maintenance.

## Trizzycle (jeu parallèle)

Choisi au menu à côté de Boucle ! (qui ne change pas), même moteur avec le drapeau `bacs` : Réseau infini seulement,
sur les quatre cartes, avec son propre record par carte. Les quartiers remplissent des bacs (`src/sim/bacs.ts`) :

| Bac                                                    | Filière                                                                                                                   |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Jaune (emballages, papiers)                            | Centre de tri obligatoire : papier, plastique, métal (chacun son recycleur) et refus de tri (20 % au départ, aux ordures) |
| Verre                                                  | Direct au recycleur de verre                                                                                              |
| Ordures (gris)                                         | Incinérateur (+1 € par paquet, rien ne revient) ou décharge                                                               |
| Biodéchets (arrivent au 1er événement « nouveau bac ») | Composteur : compost renvoyé aux quartiers                                                                                |
| Encombrants (au 2e)                                    | Déchetterie : 40 % réparables (réparateur), 30 % ferraille (recycleur de métal), le reste aux ordures                     |

Pas de saleté : l'événement « contamination » augmente les refus de tri, que le centre de sensibilisation (l'ambassade
du tri de Boucle !) réduit de 25 % par niveau. La ressourcerie rend plus d'encombrants réparables. Un objet rendu
retombe dans son bac (un emballage au jaune). L'aide (livre) reste celle de Boucle !.

## Mode découverte

Case à cocher au menu, pour le Réseau infini des deux jeux : argent infini (∞ €), mais l'argent par minute et son
détail restent affichés pour les essais. Ses records sont gardés à part ; la campagne n'est pas concernée.

## Commandes

- `npm install` : installe les dépendances (Node >= 20.9).
- `npm run dev` : serveur de développement Vite.
- `npm test` : tests Vitest.
- `npm run check` : svelte-check / TypeScript strict.
- `npm run build` : build de production.

## Organisation

- `src/sim` : simulation pure TypeScript (sans Phaser, DOM ni `Math.random`).
- `src/scenarios.ts` : les scénarios (données seulement). Une nouvelle mission s'ajoute ici, sans code de jeu.
- `src/modes/director.ts` : monte un scénario et déclenche ses événements.
- `src/render` : rendu et saisie Phaser.
- `src/ui` : interface Svelte (menu, HUD, barre d'outils, aide, pause, fin de partie).
- `docs/superpowers` : spec, plans et retours.

## Documentation

- Spec : `docs/superpowers/specs/2026-11-02-boucle-gameplay-design.md`
- Plans : `docs/superpowers/plans/`

## Statut

M1-M3 terminés (simulation, réseau infini, interface). Campagne (M4) : une première mission en cours de conception.
Équilibrage (M5) : partiel.
