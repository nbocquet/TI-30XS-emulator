# Compatibilité des touches avec la TI-30XS MultiView

Les tableaux ci-dessous décrivent l’émulateur **avant** les corrections, sur la base de la [version auditée](https://github.com/nbocquet/TI-30XS-emulator/tree/19132433dfead74d68b2d795c81f78c60314b834). Ils servent de référence pour reproduire les écarts sur cette version et vérifier les résultats attendus sur la version de travail. Les [issues GitHub](https://github.com/nbocquet/TI-30XS-emulator/issues) conservent le détail et le suivi de chaque écart.

Le tableau suit les 45 commandes visibles sur la photo de la calculatrice, pavé directionnel compris. La comparaison porte sur les libellés, les actions principales et les fonctions `2nd`. Les comportements de la TI physique sont documentés dans le guide du constructeur. Les actions de l’émulateur ont été lues dans le code et les séquences signalées plus bas ont été reproduites sous Node avec un DOM simulé. Le site et le widget OpenBoard utilisent le même clavier HTML et le même JavaScript. Des essais complémentaires ont été exécutés sur le modèle TI-30XS de l’émulateur de référence local.

Sources de référence · `photo.jpeg` (photo utilisée pour la comparaison) · [Photo du modèle](https://education.ti.com/en/products/calculators/scientific-calculators/ti-30xs-mv) · [Guide officiel TI](https://education.ti.com/-/media/2FB7733DDAC447A4B4375E77846E1DF0) · [Clavier HTML](../index.html) · [Actions JavaScript](../javascript.js)

## Comparaison touche par touche

« Présent » indique que la commande est accessible. Les écarts de calcul ou de saisie connus sont précisés dans les cellules correspondantes.

| Touche de la TI | Action principale dans l’émulateur | Fonction `2nd` sur la TI et dans l’émulateur |
|---|---|---|
| `2nd` | Active ou annule le mode secondaire. La saisie d’un chiffre peut le laisser actif pour la touche suivante. | Aucune fonction secondaire distincte. |
| `mode` | Fait défiler `DEG`, `RAD`, `GRAD`. La TI ouvre un menu qui propose également le format numérique, les décimales et `Classic / MathPrint`. | `quit` est présent pour quitter un menu. |
| `delete` | Affiché `del`. Efface à gauche du curseur. La TI supprime le caractère au curseur. | La TI propose `insert`. L’émulateur affiche `INS`, sans action associée. |
| `↑` | Remonte dans l’historique, remonte dans un menu ou revient du dénominateur au numérateur. Un résultat exact rappelé peut appartenir au calcul suivant dans l’historique. | Depuis un dénominateur, le guide TI indique d’utiliser `2nd` + `↑` pour accéder à l’historique et y chercher une entrée à coller. Dans l’émulateur, `2nd` + `↑` exécute la même action que `↑`. |
| `←` | Déplace le curseur d’un jeton vers la gauche. | Sur la TI, va au début de l’expression. Dans l’émulateur, déplace le curseur d’un jeton. |
| `→` | Déplace le curseur d’un jeton vers la droite ou sort d’un gabarit. | Sur la TI, va à la fin de l’expression. Dans l’émulateur, exécute l’action de `→`. |
| `↓` | Descend dans l’historique ou le menu, ou passe du numérateur au dénominateur. | Aucune fonction secondaire imprimée. |
| `log` | Logarithme décimal présent. | `10ˣ` présent sur la même touche. |
| `prb` | Les cinq fonctions `nPr`, `nCr`, `!`, `rand` et `randInt` sont réunies dans un menu. La TI sépare `PRB` et `RAND`. `nCr` et `nPr` peuvent englober les termes précédents. | `angle` ouvre un menu unique. Les conversions rectangulaires et polaires sont présentes. Les entrées `°`, `′`, `″`, `r` et `g` sont affichées et sans action. |
| `data` | La TI ouvre l’éditeur de listes. Au même emplacement, l’émulateur affiche `sto` et ouvre le menu de stockage. | La TI ouvre `stat`. L’émulateur ouvre le rappel des variables (`rcl`). |
| `ln` | Logarithme naturel présent. | `eˣ` présent sur la même touche. |
| `n/d` | Saisie d’une fraction. Les flèches permettent de passer d’une case à l’autre ou de quitter le gabarit. | `U n/d` présent pour saisir un nombre mixte. |
| `×10ⁿ` | Saisie de la notation scientifique présente. | Conversion entre fraction impropre et nombre mixte présente. |
| `table` | La TI ouvre une table de valeurs. À cet emplacement, l’émulateur affiche `<>` et bascule la forme du résultat. | `f↔d` est présent sous `2nd` + `<>`. Il déclenche le même basculement que l’appui simple sur ce bouton. |
| `clear` | Efface la saisie ou ferme le menu actif. La TI peut aussi reculer d’un écran dans une application ou déplacer le curseur vers la dernière entrée de l’historique depuis un écran vide. | Aucune fonction secondaire imprimée. |
| `π` | Insère π. | `hyp` est présent sur la même touche et modifie la prochaine fonction trigonométrique sélectionnée. |
| `sin` | Sinus présent. | `sin⁻¹` présent. |
| `cos` | Cosinus présent. | `cos⁻¹` présent. |
| `tan` | Tangente présente. | `tan⁻¹` présent. |
| `÷` | Division. | La TI propose `K` pour mémoriser puis répéter une opération. Dans l’émulateur, `2nd` + `÷` saisit une division. |
| `^` | Puissance. | Racine n-ième présente. L’émulateur peut englober des termes précédents dans l’indice et rejette les racines impaires de nombres négatifs. |
| `x⁻¹` | Inverse présent. Enchaîné après `x²`, il ne respecte pas l’évaluation de gauche à droite de la TI. | Aucune fonction secondaire imprimée. |
| `(` | Ouvre une parenthèse. | `%` présent. |
| `)` | Ferme une parenthèse. | La TI permet de saisir `→%` avant `enter`. Dans l’émulateur, l’action convertit immédiatement la dernière valeur calculée et peut laisser `Ans` sur l’ancienne valeur. |
| `×` | Multiplication. | Aucune fonction secondaire imprimée. |
| `x²` | Carré présent. Appliqué à une fraction après la sortie du dénominateur, il peut ne s’appliquer qu’à ce dernier. | `√` présent. |
| `7`, `8`, `9` | Les trois chiffres sont présents. | Aucune fonction secondaire imprimée. |
| `−` | Soustraction. | La TI réduit le contraste. Dans l’émulateur, `2nd` + `−` saisit une soustraction. |
| `x y z t a b c` | La TI permet de sélectionner une variable. Au même emplacement, l’émulateur propose le menu `math`. | La TI propose `clear var`. L’émulateur propose la racine cubique `∛`. |
| `4`, `5`, `6` | Les trois chiffres sont présents. | Aucune fonction secondaire imprimée. |
| `+` | Addition. | La TI augmente le contraste. Dans l’émulateur, `2nd` + `+` saisit une addition. |
| `sto→` | La TI stocke une valeur. Au même emplacement, l’émulateur affiche `off`. Le stockage se trouve à l’emplacement de `data`. | Le rappel des variables est accessible avec `2nd` + `sto` à l’emplacement de `data`. La TI insère la valeur rappelée. L’émulateur insère le nom de la variable et lit sa valeur lors du calcul. |
| `1`, `2`, `3` | Les trois chiffres sont présents. | Aucune fonction secondaire imprimée. |
| `◀▶` | La TI a une seule touche de basculement du résultat. L’émulateur a deux boutons `❮` et `❯` qui basculent tous deux le résultat après `enter`. Pendant la saisie, ils déplacent le curseur. | Aucune fonction secondaire imprimée. |
| `on` | Allume la calculatrice. | La TI s’éteint avec `2nd` + `on`. Sur l’émulateur, cette combinaison allume ou réinitialise la saisie comme `on`. Le bouton `off` est séparé. |
| `0` | Saisit zéro. | La TI ouvre le menu `reset`. L’émulateur saisit `0` et garde `2nd` actif. |
| `.` | Point décimal. | Virgule présente pour séparer des arguments. |
| `(−)` | Négation présente. Le signe est parfois intégré au nombre, ce qui change sa priorité par rapport à `x²`. | `ans` est présent. La valeur réutilisée peut avoir été arrondie pour l’écran. |
| `enter` | Valide l’action ou évalue l’expression et ferme les parenthèses ouvertes. | Aucune fonction secondaire imprimée. |

## Séquences reproductibles

Dans les séquences ci-dessous, les crochets délimitent une touche ou un choix de menu. `enter` lance le calcul. Les résultats décimaux sont écrits avec une virgule dans le texte.

| Séquence | Comportement attendu | Résultat dans l’émulateur |
|---|---|---|
| `2 [n/d] 3 → [x²] enter` | `4/9`. La fraction entière est élevée au carré après la sortie du dénominateur. | `2/9`. [Ticket #2](https://github.com/nbocquet/TI-30XS-emulator/issues/2) |
| `2 + 5 [prb] [nCr] 2 enter` | `12`. La combinaison s’applique à `5` et `2` avant l’addition. | `21`, car la saisie devient `nCr(2+5,2)`. [Ticket #3](https://github.com/nbocquet/TI-30XS-emulator/issues/3) |
| `2 + 3 [2nd] [^] 27 enter` | `5`. L’indice de la racine est `3`. | Environ `102 276`. Le calcul devient `27^(1÷2+3)`. [Ticket #4](https://github.com/nbocquet/TI-30XS-emulator/issues/4) |
| `3 [2nd] [^] [(−)] 27 enter` | `−3`. La TI accepte les racines impaires d’un radicande négatif. | `DOMAIN ERROR`. |
| `2 [x²] [x⁻¹] enter` | `1/4`, soit l’inverse de `2²`. | Environ `1,414213562`. L’expression est évaluée comme `2^(2^(−1))`. |
| `[(−)] 2 [x²] enter` | `−4`. Le carré est évalué avant la négation. | `4`. |
| `0 . 2 [2nd] [)] enter` | `20 %`. `→%` est saisi avant l’évaluation. | `0,2`. |
| `1 ÷ 4 enter [2nd] [)] × 2 enter` | Après avoir affiché `25` à la conversion, le calcul suivant doit utiliser cette valeur et donner `50`. | Affiche `25` après `→%`, puis `0,5` parce que `Ans` vaut encore `0,25`. [Ticket #8](https://github.com/nbocquet/TI-30XS-emulator/issues/8) |
| `10000000001 enter − 10000000000 enter` | `1`. Le calcul suivant utilise la valeur entière conservée. | `0`. `Ans` a repris la valeur arrondie pour l’écran. [Ticket #1](https://github.com/nbocquet/TI-30XS-emulator/issues/1) |
| `1 ÷ 2 enter`, puis `1 ÷ 3 enter ↑ ↑` | Le rappel de `1÷2` correspond à `1/2`. | Le rendu exact affiche encore `1/3` avec `1÷2`. [Ticket #7](https://github.com/nbocquet/TI-30XS-emulator/issues/7) |

Le guide TI décrit la navigation et la suppression, la priorité des fractions, des puissances et de la négation, ainsi que l’ordre de saisie des conversions. [Navigation et ordre des opérations](https://education.ti.com/-/media/2FB7733DDAC447A4B4375E77846E1DF0#page=10) · [Pourcentages, puissances et racines](https://education.ti.com/-/media/2FB7733DDAC447A4B4375E77846E1DF0#page=18)

## Essais avec l’émulateur de référence local

Le sélecteur de `reference/tiall.html` distingue quatre modèles. Les essais ci-dessous ont chargé la **TI-30XS MultiView** (`ti30x`), séparément de la TI-30X Pro MultiView (`tipro`), de la TI-34 MultiView (`ti34m`) et de la TI-Collège Plus (`ticol`). Les touches ont été actionnées dans l’interface de référence sous Node, puis leurs résultats ont été lus sur le rendu de l’écran LCD. Les quatre modèles partagent un moteur d’émulation, mais possèdent des programmes distincts. La provenance du paquet local n’a pas été vérifiée.

| Fonction | Résultat observé sur la TI-30XS de référence | Résultat observé dans le projet |
|---|---|---|
| `data` puis `2nd` + `data` | Saisie de `1`, `2`, `3` dans `L1`. Les statistiques à une variable donnent `n = 3`, une moyenne de `2` et un écart-type d’échantillon de `1`. | Les deux touches ouvrent les menus `STO→` et `RCL`. L’éditeur de listes et les statistiques sont absents. |
| `table` | La fonction `y = x²`, avec un départ à `0` et un pas de `1`, donne les couples `(0,0)`, `(1,1)` et `(2,4)`. | `<>` occupe cet emplacement et bascule la forme du résultat. La table de valeurs est absente. |
| `2nd` + `÷` (`K`) | L’opération `+3` peut être mémorisée. Saisir `4`, puis `enter`, donne `7`. | La combinaison saisit une division. |
| Variables, stockage et rappel | La touche des variables passe de `x` à `y` sur deux appuis. Après avoir stocké `15` dans `x`, `recall` insère `15`. `clear var` ouvre un menu de confirmation. | `STO→` et `RCL` sont présents à l’emplacement de `data`. `RCL` insère le nom de la variable. La touche de sélection directe et `clear var` sont absents. |
| `mode`, `prb`, `angle` et `reset` | `mode` affiche les réglages de notation et de format. `prb` sépare `PRB` et `RAND`, `angle` sépare `DMS` et `R↔P`, et `2nd` + `0` ouvre le menu `Reset`. | `mode` change uniquement l’unité d’angle. Les sous-menus sont regroupés et `reset` est absent. |
| `(2/3)²`, saisi en sortant du gabarit avant le carré | `4/9`. | `2/9`. [Ticket #2](https://github.com/nbocquet/TI-30XS-emulator/issues/2) |
| `2 + 5 nCr 2` | `12`. | `21`. [Ticket #3](https://github.com/nbocquet/TI-30XS-emulator/issues/3) |
| `2 + ∛27` et racine cubique de `−27`, saisies avec `ˣ√` | `5` et `−3`. | Environ `102 276` et `DOMAIN ERROR`. [Ticket #4](https://github.com/nbocquet/TI-30XS-emulator/issues/4) |
| `2 [x²] [x⁻¹]` et `[(−)] 2 [x²]` | `1/4` et `−4`. | Environ `1,414213562` et `4`. |
| `0,2 [→%] enter` | `20 %`. | Une valeur de `0,2`, affichée `1/5` en mode exact. |
| `10000000001 enter − 10000000000 enter` | `1`, même si le premier résultat affiché est arrondi. | `0`. [Ticket #1](https://github.com/nbocquet/TI-30XS-emulator/issues/1) |
| `√2 ÷ 2` | `√2/2` en mode MathPrint. | `0,7071067812`, y compris quand l’affichage exact est activé. |
