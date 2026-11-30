# Boucle !

Jeu de gestion sur l'économie circulaire : on relie quartiers, tris, recycleurs, fabricants, réparateurs et
décharges pour que les déchets reviennent en objets. L'indice de circularité (recyclé + réparé / émis) mesure la
partie.

Deux modes :

- **Réseau infini** (survie) : routes libres à double sens qui se branchent entre elles, trois cartes (plaine,
  rivière, lacs), jusqu'au débordement ou à la faillite.
- **Campagne, mission 1** : sur une grille, une route principale en boucle est déjà tracée et une base peu rentable
  est offerte (quartier, tri, un recycleur, fabricant, décharge). Routes en L, garage pour les camions, vente des
  bâtiments. Sans condition de victoire pour l'instant.

## Commandes
- `npm install` : installe les dépendances (Node >= 20.9).
- `npm run dev` : serveur de développement Vite.
- `npm test` : tests Vitest.
- `npm run check` : svelte-check / TypeScript strict.
- `npm run build` : build de production.

## Organisation
- `src/sim` : simulation pure TypeScript du réseau infini (sans Phaser, DOM ni `Math.random`).
- `src/modes` : directeur du mode « Réseau infini » (`endless.ts`).
- `src/render` : rendu et saisie Phaser.
- `src/mission1` : la mission 1 (simulation sur grille, directeur, rendu, aide), même découpage.
- `src/ui` : interface Svelte partagée (menu, HUD, barre d'outils, aide, pause, fin de partie) ; `guide.ts` choisit
  l'aide et les outils selon le mode.
- `docs/superpowers` : spec, plans et retours.

## Documentation
- Spec : `docs/superpowers/specs/2026-11-02-boucle-gameplay-design.md`
- Plans : `docs/superpowers/plans/`

## Statut
M1-M3 terminés (simulation, réseau infini, interface). Campagne (M4) : une première mission en cours de conception.
Équilibrage (M5) : partiel.
