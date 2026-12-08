# TI-30XS MultiView

Émulateur de calculatrice en HTML, CSS et JavaScript natifs. Le site se lance sans installation ni compilation.

## Exécution et vérification

- Depuis la racine, lancer `python3 -m http.server 8080`, puis ouvrir `http://localhost:8080`. `index.html` peut aussi être ouvert directement.
- Depuis la racine, lancer `rtk test node test.js`. Pour voir les assertions en échec, utiliser `node test.js`. La suite charge le `javascript.js` de la racine dans Node avec un DOM simulé. Pour une modification de l’interface, vérifier aussi le parcours concerné dans un navigateur.

## Points d’entrée

- `index.html` définit les touches. Les attributs `data-action` relient les boutons à `Calculator.handleKey`. Les touches numériques transmettent leur libellé.
- `javascript.js` contient `Evaluator` (conversion en notation polonaise inverse et calcul), `Calculator` (état, saisie et curseur), `DisplayManager` (rendu) et `SecondScreen` (affichage flottant). `SECOND_MAP` relie les touches à leur fonction lorsque `2nd` est actif.
- Pour les fractions et puissances, raisonner en jetons et en positions du curseur. La saisie dans un gabarit et le rendu font partie du comportement à vérifier. Tester les calculs concernés avec `test.js`.
- `style.css` définit la disposition et les coloris. Les variantes dépendent de `body[data-colorway]` et l’affichage des fonctions secondaires de `body.second-active`.

## Widget OpenBoard

`TI-30XS.wgt/` contient une version autonome avec son propre `config.xml`. Pour une modification qui concerne aussi OpenBoard, vérifier les fichiers correspondants du widget et préserver ses adaptations CSS. Si le widget est modifié, vérifier la cohérence de `TI-30XS.wgt.zip`. L’archive contient les fichiers du widget directement à sa racine.
