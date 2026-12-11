# Facettes

[▶ Jouer / Play](https://facettes.florianleux.fr)

## 🇫🇷 En français

Un jeu pour découvrir des tableaux célèbres, en pixel art.

Un tableau s'affiche très pixelisé, puis devient de plus en plus net. Il faut trouver son titre le plus vite possible : plus tu réponds tôt, plus tu marques de points.

- 220 tableaux célèbres
- 3 niveaux de difficulté
- Une réponse approximative est acceptée (petites fautes de frappe tolérées)
- Disponible en français et en anglais

J'ai imaginé, conçu et développé le jeu seul.

## 🇬🇧 In English

A pixel-art game to discover famous paintings.

A painting shows up heavily pixelated, then slowly gets sharper. Guess its title as fast as you can: the earlier you answer, the more points you score.

- 220 famous paintings
- 3 difficulty levels
- Close answers count (small typos are fine)
- Available in French and English

I came up with, designed and built the game on my own.

## Stack

Vite · Vue 3 · vue-router · vue-i18n

## Lancer en local / Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # images + tests (Vitest)
```

## Images des tableaux / Painting images

Les images sont servies par le site (`public/paintings/<id>.webp`), récupérées depuis Wikimedia Commons ; la page source de chacune est dans le champ `source` de `src/data/paintings.json`.
Pour les récupérer à nouveau : installer `cwebp` (`brew install webp`), puis lancer `npm run fetch:images` (ajouter `-- --force` pour tout retélécharger). Une entrée sans `source` est cherchée sur Wikidata puis Commons : vérifier à la main les lignes `CHECK`.
Vérifier que chaque tableau a son image, un titre unique et que chaque peintre a une seule orthographe : `npm run check:images`.
Les pools Facile (40) et Moyen (80) sont les tableaux les plus populaires (champ `popularity`), quel que soit l'ordre du fichier.

## Fiches des tableaux / Painting fact sheets

L'année, le musée et les pages Wikipédia (fr, en) de chaque tableau viennent de Wikidata : `npm run fetch:details` les remet à jour dans `src/data/paintings.json`. Le tableau est retrouvé une fois, par son image puis par son titre, et son élément Wikidata gardé dans le champ `wikidata` : le corriger à la main pour fixer une correspondance (vérifier les lignes `CHECK`), ou relancer avec `-- --force` pour tout rechercher à nouveau. Ce qui n'est pas connu vaut `null`.
