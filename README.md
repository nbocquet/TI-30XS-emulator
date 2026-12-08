# TI-30XS MultiView — Émulateur navigateur

Émulateur d'une calculatrice Texas Instruments TI-30XS MultiView, entièrement en HTML/CSS/JS vanilla, sans dépendance externe. L'évaluateur mathématique est implémenté from scratch (algorithme shunting-yard → RPN).

## Démo

**https://nbocquet.github.io/TI-30XS-emulator/**

## Ce qui fonctionne

- Arithmétique : `+` `-` `×` `÷` `^` `(` `)` `%`
- Fonctions trigonométriques : sin, cos, tan et leurs inverses (asin, acos, atan)
- Fonctions hyperboliques : sinh, cosh, tanh et leurs inverses
- Logarithmes et exponentielles : ln, log, eˣ, 10ˣ
- Racines : √, ∛, xˢᵗʰ root
- Factorielle (`n!`), combinaisons nCr, permutations nPr
- Constantes : π, e
- Valeur absolue
- Notation scientifique (×10ⁿ)
- Fractions : saisie `a b/c`, affichage fraction (numérateur/dénominateur en exposant/indice), toggle F↔D
- Affichage des puissances en exposant et des racines avec vinculum
- Navigation par curseur dans l'expression (← →)
- Historique des calculs (↑ ↓)
- Affichage MultiView sur quatre lignes pour comparer deux calculs successifs
- Réglages d’angle, de notation et d’affichage dans le menu `mode`
- Touche `2nd` pour les fonctions secondaires
- Réponse `Ans` réutilisable
- Multiplication implicite (`2π`, `3(4+1)`…)
- Listes `L1` à `L3` et statistiques à une ou deux variables (`data`, `2nd` + `data`)
- Table de valeurs automatique ou à saisie manuelle (`table`)
- Stockage et rappel des variables, répétition d’une opération avec `2nd` + `÷`
- Deux coloris : bleu / rose
- Deuxième écran flottant

## Compatibilité TI-30XS MultiView

Le [comparatif avec la TI-30XS MultiView physique](docs/compatibilite-ti-30xs.md) conserve l’audit de départ, avec les fonctions principales et secondaires de chaque touche et les séquences qui ont servi aux corrections.

## Lancer en local

```bash
python3 -m http.server 8080
# puis ouvrir http://localhost:8080
```

## Tests

```bash
node test.js
```

## Architecture

Fichiers principaux :

| Fichier | Rôle |
|---|---|
| `index.html` | Layout, boutons avec `data-action` |
| `javascript.js` | `Evaluator` (parser/évaluateur), `Calculator` (état), `DisplayManager` (DOM) |
| `data-tools.js` | Éditeur de listes, statistiques et table de valeurs |
| `style.css` | Layout, thèmes bleu/rose via `data-colorway` |
