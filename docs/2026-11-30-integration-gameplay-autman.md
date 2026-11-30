# Intégration `gameplay` + `autman` (30 novembre 2026)

Branche : `integration/gameplay-autman`, fusion de `gameplay` (prioritaire) et `autman`. Les deux partent de `main`
(`ad1680f`).

## 1. Ce qu'apporte `gameplay` : le mode « Réseau infini »

**Direction graphique et lisibilité**
- Style « la ville » : bâtiments dessinés, routes à voies, camions, herbe.
- Cases de stock sous chaque bâtiment (forme = déchet, matière, objet ; point = contaminé ; croix = réutilisable ;
  cadre rouge et « ! » = paquet sans preneur).
- Gains et frais qui montent au-dessus des bâtiments, argent par minute et son détail.
- Barre des matières (rouge sans recycleur), taux de saleté, annonces des évolutions.
- Une bulle par événement à venir (quartier, matière, saleté, émission, panne), chacune avec son infobulle.
- Halo blanc et prix payé ou rendu au survol des outils d'action.
- Aide refaite (8 pages, dont « Les routes » et « Suivre la partie »).

**Règles**
- Routes en réseau à double sens : on part d'une route ou d'un bâtiment, le tracé se branche sur l'existant ;
  carrefours payants, camions ralentis ; suppression par tronçon.
- Trois cartes (plaine, rivière, lacs), eau inconstructible, ponts chers ; quartiers au hasard.
- Un paquet bloqué ne bloque plus la file ; un objet rendu remplace un déchet neuf.
- Réparateur servi en priorité pour les réutilisables et payé 6 € ; revenus 4 € / 2 € ; fabricant et routes plus
  débitants.
- Choix de la matière du recycleur ; priorité réglée sur un bâtiment ; démolition.
- Amélioration à 75 % de la valeur du bâtiment ; démolition remboursée à 50 % de l'achat et des améliorations.
- Collecteur retiré.

**Interface** : menu pause (reprendre, aide, quitter), record par carte, code passé à Prettier.

## 2. Ce qu'apporte `autman` : le scénario sur grille

- Grille de 16 × 7 cases, boucle principale déjà tracée, routes en L à 4 € la case.
- Base offerte qui perd de l'argent, budget de 400 €, décharge à 2,5 €.
- Un recycleur n'accepte que des déchets triés et propres.
- Garage : camions plus rapides et plus chargés ; le quartier le plus plein envoie en premier ; un paquet reste visible
  un instant dans le bâtiment avant de partir.
- Vente des bâtiments.
- Sens du pourcentage affiché sous l'indice, total d'argent qui tombe juste.

## 3. Fusion en un seul moteur

La première fusion gardait deux moteurs côte à côte (commit `69b30e3`). Ils sont réunis : la base est le moteur de
`gameplay`, et la mission 1 n'est plus qu'un scénario (`src/scenarios.ts`).

| Sujet | Règle retenue |
|---|---|
| Routes | réseau libre ; la grille disparaît, les positions de la mission sont converties (cases de 80 px) |
| Saleté | propre, sale (recyclable ou réparable à moitié prix), très sale (décharge uniquement) |
| Probabilités | sale 10 % au départ, +5 % par événement, 40 % au plus ; très sale : un tiers de cette part |
| Centre de tri | facultatif ; lave les déchets sales ; se trompe parfois |
| Décharge | n'accepte que les très sales, 0,50 € le paquet |
| Paquet sans preneur | attend sans limite ; le bâtiment finit par se remplir |
| Départ | 0,5 s dans le bâtiment ; le bâtiment le plus plein envoie en premier |
| Garage | ajouté : +25 % de vitesse et +1 paquet par camion et par niveau |
| Prix | ceux de `gameplay`, remplaçables par scénario |
| Carrefours, démolition, priorité | ceux de `gameplay` |
| Indestructible | drapeau `locked` sur les bâtiments et routes d'un scénario (boucle de la mission 1) |

Repris d'`autman` : le scénario, le garage, le délai de départ, l'ordre d'envoi, l'explication de l'indice.
Abandonnés : grille, tri obligatoire, vente (remplacée par la démolition), ses prix, décharge à 2,50 €.

## 4. Reste à faire

- Condition de réussite de la mission 1 (à décider avec `autman`). Proposition : chaque matière en jeu recyclée dans la
  dernière minute, circularité ≥ 70 % et revenu positif, tenus 60 s, pas avant 4:00.
- Équilibrage : sans action, la mission 1 déborde vers 90 s.
- Affichage sur téléphone non testé.
