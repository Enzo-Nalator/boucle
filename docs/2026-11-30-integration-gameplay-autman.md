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

## 3. Choix de fusion

- Le scénario d'`autman` est la **mission 1** de la campagne, avec son moteur dans `src/mission1` et ses tests dans
  `tests/mission1`. Le réseau infini garde le moteur de `gameplay`. Ses règles (garage, vente, grille, tri obligatoire)
  ne sont pas ajoutées au réseau infini.
- Interface commune ; `src/ui/guide.ts` choisit aide et outils selon le mode.
- Reprises de `gameplay` dans la mission 1, car décidées en priorité : menu pause, gains flottants, halo et prix au
  survol, amélioration au prix du bâtiment, remboursement des améliorations à la vente, réparateur payé 6 €.
- Gardés de la mission : ses prix (recyclage 3 €, objet 1,5 €, décharge 2,5 €, route 4 € la case).
- Reprises d'`autman` dans l'interface commune : explication de l'indice, « / min » et total arrondi, détail ancré sous
  le budget.
- Les tests d'`autman` sont tous importés ; deux ont été adaptés aux règles reprises (prix d'amélioration, ligne
  « réparation » dans l'argent).

## 4. Reste à faire

- Condition de victoire de la mission 1.
- Équilibrage des deux modes (non mesuré pour la mission avec les règles reprises).
- Affichage sur téléphone non testé.
