# Boucle !

Jeu de gestion sur l'économie circulaire : on relie quartiers, tris, recycleurs, fabricants, réparateurs et
décharges pour que les déchets reviennent en objets. L'indice de circularité (recyclé + réparé / émis) mesure la
partie.

Un seul moteur ; chaque mode est un **scénario** (`src/scenarios.ts`) : carte, budget, éléments de départ (dont
certains indestructibles), arrivée des quartiers, prix éventuels et condition de réussite.

- **Réseau infini** : trois cartes (plaine, rivière, lacs), rien au départ, jusqu'au débordement ou à la faillite.
- **Campagne, mission 1** : une boucle et une base incomplète. Condition de réussite à définir.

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
