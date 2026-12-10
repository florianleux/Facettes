# Revue de code : Facettes

Date : 10 décembre 2026. Base : `main` @ `3c97721`. Environ 700 lignes de code applicatif, plus `paintings.json` (228 tableaux).

**À faire en premier :** réparer les images (P0-1). Aujourd'hui, 218 tableaux sur 228 ne s'affichent pas, et une partie Facile ne peut pas aller au bout.

---

## P0 : le jeu est cassé (à corriger avant toute autre chose)

### P0-1. 218 images sur 228 ne chargent plus

Vérifié de deux façons : `curl` sur chaque URL, puis `new Image()` dans le navigateur pendant le playtest.

| Hôte | Tableaux | État |
|---|---|---|
| `api.art.rmngp.fr` | 192 | Hôte injoignable : erreur réseau, ce n'est pas un problème de CORS. L'API RMN semble fermée. |
| `upload.wikimedia.org` | 31 | 21 en échec. Depuis 2025, Wikimedia n'accepte plus que des largeurs de vignette standard : `800px` renvoie l'erreur 400 « Use thumbnail sizes listed on https://w.wiki/GHai », alors que `960px` répond 200. La Nuit étoilée en `1280px` renvoie 422 « Original too large ». |
| pinimg, timeout, catawiki, museumtv, comprendrelapeinture | 5 | Les 5 en échec : hotlink bloqué ou image supprimée. |

Seuls 10 tableaux chargent (index 5, 10, 15, 16, 34, 37, 40, 44, 45, 72). Il n'y en a que **6 dans le pool Facile** (index 0 à 39).

À vérifier depuis ton propre navigateur : l'hôte RMN était injoignable depuis le sandbox et depuis le navigateur intégré.

**Correctif :** héberger les images avec le site.

1. Écrire un script ponctuel qui télécharge chaque tableau depuis Wikimedia Commons en `960px` et le convertit en `.webp` sous `public/paintings/<id>.webp`.
2. Dans `paintings.json`, remplacer `imageUrl` par un chemin local, ou le déduire de `id`.
3. Ajouter un test qui vérifie qu'un fichier existe pour chaque `id`.

Effort estimé : 2 à 3 h. La plus grosse part consiste à retrouver la page Commons des 192 tableaux RMN.

**Droits d'auteur :** certains peintres sont morts il y a moins de 70 ans, donc leurs œuvres sont encore protégées en Europe : Picasso (2 tableaux), Dalí, Magritte, Hopper, Chagall. Matisse (mort en 1954) et Mondrian sont dans le domaine public. Pour les œuvres protégées, deux options : les retirer, ou étudier l'exception « citation ». Avant d'héberger ces images, vérifie leur statut.

### P0-2. Boucle infinie qui fige l'onglet quand le pool est épuisé

`src/views/Game.vue:368`

```js
while (this.pickedPaintingIndexes.includes(index)) { ... }
```

Chaque image en erreur appelle `loadImage()`, qui tire un nouvel index. Une fois les 40 index du pool Facile tous tentés, la boucle `while` ne se termine plus. Avec 6 images valides, ça arrive au round 7 de chaque partie Facile. Ce comportement vient de la lecture du code et du taux d'échec mesuré. Je ne l'ai pas reproduit en direct, car cela aurait figé le navigateur.

**Correctif :** au début de la partie, mélanger le pool une seule fois (Fisher-Yates), puis consommer la liste. En cas d'erreur d'image, passer au tableau suivant. Si la liste est vide, terminer la partie. Ce mélange remplace `pickPainting` et `pickedPaintingIndexes`.

### P0-3. Le mode Difficile plante environ une partie sur six

`src/store/index.js:27` déclare `maxIndex: 230`, alors qu'il n'y a que 228 tableaux. Si le tirage tombe sur l'index 228 ou 229, `paintingList[index]` vaut `undefined` et `createTitleHint(undefined.title)` lève une `TypeError`. Sur 20 tirages, la probabilité est d'environ 17 %.

**Correctif :** utiliser `paintingList.length` pour le mode Difficile.

### P0-4. Une bonne réponse validée plusieurs fois rapporte plusieurs fois les points

Constaté en playtest : la manche valait 4 points, j'ai appuyé 3 fois sur Entrée, et le score est passé à 12.

`submit()` (`Game.vue:232`) ne passe `success = true` qu'après 700 ms, et l'input n'est vidé qu'après 1 s. Pendant ce délai, chaque Entrée rappelle `incrementScore`.

**Correctif :** ajouter `if (this.success) return;` en tête de `submit()`, et passer `success` à `true` dès que la réponse est validée. Les `setTimeout` restent pour l'animation seulement.

### P0-5. Le texte de l'écran de fin est cassé

Constaté : l'écran affiche « Votre score est de 12 =1 other} ! ».

`fr.json:26` et `en.json:26` utilisent la syntaxe ICU `{score, plural, ...}`, que vue-i18n 8 ne gère pas.

**Correctif :** `"SCORE": "Votre score : {score} point | Votre score : {score} point | Votre score : {score} points"`, puis `$tc("GAME_END.SCORE", playerScore, { score: playerScore })`.

### P0-6. Les points d'une manche modifient le catalogue

`ADD_GAME_HISTORY` ajoute dans l'historique une référence vers l'objet de `paintingList`, puis `SET_ROUND_POINTS` écrit `.points` sur cet objet. Constaté : `paintingList[5].points === 4` après la manche. La valeur reste d'une partie à l'autre, et la propriété n'est pas réactive en Vue 2.

**Correctif :** `gameHistory.push({ ...painting, points: 0 })`.

### P0-7. Le chrono démarre avant l'image, et l'ancien tableau reste affiché

`loadImage()` appelle `resetGame()`, qui lance le chrono, puis attend `image.onload`. Pendant le chargement, le joueur voit déjà l'indice du nouveau titre, avec l'ancien tableau en clair sur le canvas. Chaque image en erreur relance aussi le chrono à 30.

**Correctif :** lancer le chrono dans `onload`, et vider le canvas au début de `loadImage()`.

---

## P1 : moderniser la stack

| Brique | Version | Statut |
|---|---|---|
| Vue | 2.6 | Fin de vie le 31/12/2023 |
| Vuetify | 2.4 | Fin de vie en janvier 2025 |
| Vue CLI / webpack 4 | 4.5 | En maintenance. Il faut `NODE_OPTIONS=--openssl-legacy-provider` pour builder avec Node 22. |
| Vuex | 3 | Remplacé par Pinia, inutile à cette taille |
| `string-similarity` | 4.0.4 | npm : « Package no longer supported » |
| `babel-eslint` | 10 | Déprécié |

`npm audit` remonte **339 vulnérabilités (71 critiques)**, presque toutes dans la chaîne de build. En production, seuls `vue` et `vue-i18n` sont concernés.

**Cible proposée : Vite + Vue 3 (`<script setup>`) + vue-router 4 + vue-i18n (dernières versions), sans autre dépendance.**

Avec 4 vues et environ 700 lignes, une réécriture coûte moins cher qu'une migration progressive. Effort estimé : 1 jour.

À retirer, plutôt qu'à migrer :

1. **Vuetify** : seuls `v-btn`, `v-text-field`, `v-snackbar`, `v-icon`, `v-img` et la grille sont utilisés. Du HTML et environ 60 lignes de CSS suffisent. Le bundle vendor pèse aujourd'hui 277 Ko.
2. **Vuex** : 5 champs d'état. Un module `reactive()` de 20 lignes suffit, ou un composable `useGame()`.
3. **Font Awesome** : une seule icône (`far fa-frown`). La remplacer par un SVG inline ou un emoji.
4. **CDN dans `public/index.html`** : animate.css (2 animations à recoder en 10 lignes de `@keyframes`), MDI (jamais utilisé, l'iconfont configurée est `fa`) et Google Fonts Roboto (police par défaut de Vuetify). Les retirer évite aussi d'envoyer l'IP des visiteurs à Google, ce qui pose un problème RGPD.
5. **`string-similarity`** : le coefficient de Dice tient en 15 lignes, à écrire avec un test.

---

## P2 : simplifications et code mort

1. **`src/plugins/axios.js` est entièrement mort.** Il servait pour l'ancienne API RMN et pose `window.axios`. À supprimer avec `axios` et `vue-cli-plugin-axios`.
2. **Constantes et état inutilisés** : `TITLE_HINT` et `PIXEL_HINT_PROB` (`utils/constants.js`, qui font doublon avec les valeurs par défaut de `createTitleHint`), `settings.custom`, `modules: {}`, et les 5 actions Vuex qui se contentent d'appeler `commit`.
3. **Pixelisation trop compliquée** (`Game.vue:210-231` et `:326-343`) : deux `drawImage`, dont un qui redessine le canvas sur lui-même. Plus simple : donner au canvas une taille de `largeur × percent` pixels, l'étirer en CSS à la largeur finale, et poser `image-rendering: pixelated`. Un seul `drawImage(image, 0, 0, w, h)`. `crossOrigin = "anonymous"` est aussi inutile, puisque les pixels ne sont jamais lus, et il ajoute un risque d'échec CORS.
4. **Détails morts** :
   - `++` parasite après `</style>` (`Game.vue:507`) ;
   - événement `@enter`, qui n'existe pas (`Game.vue:46,56`) ;
   - CSS jamais utilisée : `.title-tip`, `.painting`, `h5` ;
   - `document.getElementById("Canvas")` à remplacer par `ref` ;
   - `chunkify` (`GameEnd.vue:67`), remplaçable par `columns: 4` ou une grille CSS ;
   - `require.context` dans `i18n.js`, remplaçable par 2 `import` ;
   - le script `i18n:report`.
5. **`public/index.html`** :
   - `og:url` vaut toujours `https://yourwebsite.com/` ;
   - `og:image` pointe vers `/logo.png`, qui n'existe pas dans `public/` ;
   - `X-UA-Compatible` est obsolète ;
   - le texte de `<noscript>` est le gabarit par défaut.

**Données (`paintings.json`)** :

- Les niveaux Facile et Moyen prennent « les 40 / 80 plus populaires » selon l'ordre du tableau, mais le tableau n'est pas trié par `popularity`.
- 3 titres sont en doublon : « Autoportrait » (Van Gogh ×2), « Naissance de Vénus » (Cabanel et Bouguereau), « Le Déjeuner » (Monet et Boucher).
- Coquille : « Sandro Boticelli » au lieu de Botticelli.

---

## P3 : filet de sécurité

1. **Aucun test.** La logique qui mérite un test tient en un fichier Vitest : normalisation, similarité, seuils de validation, barème, tirage.
2. **Pas de lint ni de test au build.** Changer la commande Netlify en `npm run lint && npm test && npm run build`.
3. **Responsive** : la taille du canvas ne dépend que de la hauteur (`Game.vue:306`). Sur mobile, le canvas fait 664 px dans un écran de 375 px. Détails dans la revue gameplay.

---

## Ordre conseillé

1. Mélange du pool, garde contre le double envoi, `maxIndex`, chaîne i18n, copie de l'objet tableau (P0-2 à P0-7) : environ 1 h, sur la stack actuelle.
2. Images hébergées avec le site (P0-1) : 2 à 3 h.
3. Réécriture Vite + Vue 3 sans Vuetify ni Vuex, avec un fichier de test : environ 1 jour.
4. Nettoyage des données, du `index.html` et ajout de la CI : environ 1 h.

Les étapes 1 et 2 rendent le jeu de nouveau jouable en production. L'étape 3 peut absorber l'étape 1 si tu préfères tout réécrire d'un coup.
