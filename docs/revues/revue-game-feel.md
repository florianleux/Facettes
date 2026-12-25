# Revue game feel : Facettes

Date : 11 décembre 2026. Analyse du code (`index.html`, `src/App.vue`, `src/views/*.vue`, `src/router/index.js`, `src/utils/*.js`) et recherche web. Les sources de chaque technique sont dans [recherche-game-feel.md](recherche-game-feel.md).

Choix de départ : **pas de son.** Tous les retours passent par l'image, le mouvement et, sur Android, la vibration.

**À faire en premier :** soigner le moment de la bonne réponse (section 3.4). C'est le geste que le jeu veut récompenser, et aujourd'hui il passe presque inaperçu : un bandeau vert, un « + 87 » discret, puis le tableau net d'un coup.

---

## 1. Diagnostic : le parcours du joueur aujourd'hui

Le jeu donne la bonne information au bon moment, mais presque toujours sans mouvement ni gradation. Chaque écran et chaque événement changent d'un coup.

| Étape du parcours | Ce qui se passe aujourd'hui | Ce qui manque |
|---|---|---|
| 1. Arrivée sur le site | Le titre « Facettes », les 3 règles et les 3 boutons s'affichent d'un coup. Les polices `Made` et `Mermaid` n'ont ni `font-display` ni préchargement : le texte peut apparaître puis changer de police. | Une entrée qui montre tout de suite ce qu'est le jeu. |
| 2. Choix de la difficulté | 3 boutons identiques, suivis d'un paragraphe en italique. Le record de chaque difficulté existe (`bestScore`) mais n'est affiché nulle part avant la fin de partie. | Des difficultés qu'on distingue d'un coup d'œil, un objectif à battre. |
| 3. Lancement de la partie | Le clic change de page sans transition. La page de jeu est chargée à la demande (`import()` dans le router), puis la première image : pendant ce temps, cadre noir et panneau vide (`<div v-if="loading" />`). | Un retour au clic, une attente habillée. |
| 4. Pendant la manche | Voir 3.4 à 3.7 : étapes de pixelisation, verdicts et chrono sans animation (sauf le battement des 5 dernières secondes). | Le rythme et l'enjeu visibles. |
| 5. Fin de manche | Titre et peintre s'affichent d'un coup, avec le bouton « Suivant ». Le bouton n'a pas le focus : au clavier, il faut cliquer ou tabuler, alors que toute la manche se joue au clavier. | Une révélation, un enchaînement sans friction. |
| 6. Entre deux manches | Le canvas est vidé en noir, puis l'image suivante est téléchargée seulement à ce moment-là (`loadNextRound`). | Une transition, et pas d'attente du tout. |
| 7. Écran de fin | Le score et la liste des 10 manches s'affichent d'un coup. « Nouveau record ! » est un texte vert un peu plus grand. | Un score qui se construit, une vraie fête pour le record. |
| 8. Fiche d'un tableau | La `<dialog>` s'ouvre et se ferme d'un coup. | Un lien visuel entre la vignette et la fiche. |
| 9. Retour à l'accueil, rejouer | Rien ne rappelle la partie jouée ni le record battu. | Une trace qui donne envie de relancer. |

Autres constats :

- **Boutons** : seul le survol change le fond (`.btn:hover`). Sur mobile, où le survol n'existe pas, un appui ne donne aucun retour.
- **Aucune vibration**, aucune série visible.
- **Le barème est invisible pendant la manche.** 1 seconde = 3,3 points (`SCORING.POINTS_PER_SECOND`) : c'est la tension principale du jeu, et elle n'est pas montrée.
- **Pas de bouton pour quitter une partie.** Sur mobile, le titre est masqué : seul le bouton retour du navigateur ramène à l'accueil.
- **Aucune règle `prefers-reduced-motion`.** Le battement du chrono tourne même pour les joueurs qui ont demandé moins d'animations. À poser avant d'ajouter des effets.
- `.claude/launch.json` lance encore `npm run serve` sur le port 8080, alors que le script est `npm run dev` (port 5173). Le playtest dans le navigateur intégré ne démarre pas en l'état.

---

## 2. Principes à retenir

Résumé de la recherche ([recherche-game-feel.md](recherche-game-feel.md)) appliqué à Facettes :

1. **Doser.** Une étude sur 3 018 joueurs (Kao 2020) montre qu'un juice moyen ou élevé plaît plus qu'aucun juice, mais aussi plus qu'un juice extrême. Beaucoup de petites touches, aucune qui cache le tableau.
2. **Chaque action reçoit une réponse visible en moins de 100 ms**, y compris un simple appui sur un bouton.
3. **La force du retour suit l'importance de l'événement.** Une lettre révélée : un petit pop. Un « Presque » : un léger rebond. Une bonne réponse rapide : flash et particules. Un record : la fête.
4. **Anticipation, action, conséquence.** Un court temps d'arrêt avant la révélation la rend plus forte (le principe du *hit-stop*).
5. **Montrer ce qui est en jeu.** Une jauge de points qui fond crée plus de tension qu'un chiffre de secondes ; un record affiché sur l'accueil donne un objectif avant même de jouer.
6. **Ne jamais laisser le joueur attendre devant un écran vide.** Supprimer l'attente (précharger), sinon l'habiller (transition, animation).
7. **Rester dans la direction artistique.** Le jeu est en pixel art : des particules carrées, des animations par paliers (`steps()`), la pixelisation elle-même comme effet de transition. Pas de confettis ronds et brillants.
8. **Accessible par défaut.** Moins d'animations si `prefers-reduced-motion: reduce` (la media query CSS ne couvre pas `element.animate()` ni le canvas : il faut aussi un `matchMedia` en JS), jamais la couleur seule pour dire juste ou faux, pas plus de 3 flashs par seconde.

---

## 3. Propositions, étape par étape

### 3.1 Arrivée sur le site

- **Le tableau du jour qui se dépixelise en boucle** derrière ou sous le titre : un tableau du catalogue passe de 64 px à net en 3 secondes, puis un autre. Le joueur comprend le jeu avant de lire les règles. `render()` et `pixelSize()` de `Game.vue` font déjà ce travail : les sortir dans un petit module partagé.
- **Le titre « Facettes » entre en se dépixelisant**, lettre par lettre ou d'un bloc (une `<canvas>` ou un `filter` en paliers), une seule fois par visite.
- **Polices** : `font-display: block` sur les deux `@font-face` de `App.vue` et un `<link rel="preload">` dans `index.html`, pour que le titre n'apparaisse pas d'abord dans une autre police.

Effort : 2 h avec le tableau en boucle, 20 min pour les polices.

### 3.2 Choix de la difficulté

- **Afficher le record sous chaque bouton** (« Record : 712 pts », ou « Pas encore joué »). `bestScore(difficulty)` existe déjà dans `src/utils/records.js`.
- **Distinguer les difficultés** : une couleur et 1 à 3 petites icônes en pixel art (pinceaux, étoiles) par bouton, plutôt que trois boutons gris identiques.
- **Les 3 boutons arrivent l'un après l'autre** (décalage de 80 ms), au premier affichage.
- **Retour à l'appui** sur tous les boutons : `.btn:active { transform: translateY(2px); box-shadow: none; }` et `touch-action: manipulation`.

Effort : 1 h 30.

### 3.3 Lancement de la partie et attentes

- **Au clic sur une difficulté**, le bouton s'enfonce, puis l'écran de jeu entre (glissement ou fondu) au lieu d'apparaître d'un coup. `<RouterView v-slot="{ Component }">` avec une `<Transition>` dans `App.vue` donne une transition à tous les changements de page.
- **Un écran « Manche 1/10 »** de 600 ms avant chaque manche, avec un compte à rebours 3, 2, 1 avant la première. Il annonce le rythme, et il couvre le temps de chargement de l'image.
- **Précharger l'image suivante pendant la manche en cours** : `loadNextPainting` peut être lancé dès le début d'une manche, et son résultat gardé pour la suivante. L'attente entre deux manches disparaît, le cadre noir aussi.
- **Si une attente reste** (première image sur un réseau lent) : un petit loader en pixel art à la place du panneau vide, par exemple un carré qui se subdivise en 4, puis en 16.

Effort : 2 h 30.

### 3.4 Pendant la manche : la bonne réponse (priorité 1)

Aujourd'hui : bandeau vert, puis 700 ms d'attente, puis tableau net d'un coup.

Proposition, sur environ 1,1 s :

1. **0 ms** : l'input pulse en vert (`scale` 1 → 1,05 → 1), vibration courte (Android).
2. **0 à 200 ms** : arrêt sur image (*hit-stop*) : rien ne bouge, le tableau reste pixelisé. Ce temps d'arrêt donne du poids à la suite.
3. **200 à 600 ms** : le tableau **se dépixelise en accéléré**, en repassant par toutes les étapes restantes (par exemple 16 → 8 → 4 → 2 → 1 px, une étape toutes les 80 ms). C'est l'effet signature du jeu : le joueur voit qu'il avait raison.
4. **600 ms** : flash blanc bref sur le cadre (un seul, `opacity` 0 → 0,6 → 0 en 150 ms), le cadre rebondit (`scale` 1,03 puis 1).
5. **600 à 1 100 ms** : le « + N » jaillit du tableau vers le score, puis le score **défile** de l'ancienne à la nouvelle valeur.
6. **Bonus selon la vitesse** : au-delà de 80 points (réponse en moins de 6 s), des particules carrées partent du cadre. Au-delà de 95, un texte « Éclair ! ».

Où : `submit()` dans `Game.vue` (lignes 308 à 320). Les deux `setTimeout` de 600 et 700 ms deviennent la séquence ci-dessus. `render(size)` sait déjà dessiner n'importe quelle taille de pixel : la dépixelisation accélérée est une boucle sur `pixelSize(step, height)`.

Effort : 1 à 2 h sans les particules, 3 h avec.

### 3.5 Pendant la manche : mauvaise réponse, « Presque », peintre

- **« Non ! »** : secousse horizontale de l'input (comme Wordle quand un mot n'existe pas), 300 ms, et vibration très courte. Le bandeau entre par une `<Transition>` : aujourd'hui `:key="validation.count"` le recrée, mais rien ne l'anime.
- **« Presque... »** : pas de secousse, qui dirait « faux ». Plutôt un léger rebond, et l'input garde le texte (c'est déjà le cas avec `guessAfter`).
- **Peintre trouvé** : afficher tout de suite un « + N » bleu, en attente, à côté du score (la moitié des points du moment). Il se confirme à la fin de la manche si le titre n'est pas trouvé.

Le bandeau (`role="status"`) annonce déjà le verdict aux lecteurs d'écran : y ajouter les points gagnés (« Bravo ! + 87 points »).

Effort : 1 h.

### 3.6 Pendant la manche : la tension

- **Une jauge de points qui fond** sous le tableau, ou autour du cadre : 100 au départ, 0 à la fin. Découpée en 7 segments, un par étape de pixelisation, elle montre en même temps « le tableau va se préciser ».
- **Chaque étape de pixelisation se sent** : un très léger rebond du cadre, et le segment de la jauge qui s'éteint. Le passage d'une étape à l'autre peut se faire en 120 ms au lieu d'un coup, sans donner plus d'informations au joueur.
- **Lettres de l'indice** : chaque lettre révélée apparaît avec un petit pop (`scale` 0 → 1,2 → 1), comme les tuiles de Wordle.
- **5 dernières secondes** : garder le battement et le rouge, la jauge clignote (au plus 2 fois par seconde), le cadre se resserre légèrement.

Effort : 2 h pour la jauge, 1 h pour le reste.

### 3.7 Pendant la manche : séries et trace de la partie

- **Série en cours** (« 3 d'affilée » avec une petite flamme en pixel art) à partir de 2 bonnes réponses de suite. Elle casse sur une réponse passée ou ratée, avec un petit effet. Pas de multiplicateur de points : Kahoot a mesuré que le niveau de série motive plus que les points de bonus, et un multiplicateur changerait les records.
- **Une rangée de 10 cases** sous la barre du haut, qui se remplit d'une miniature (trouvé), d'une pastille bleue (peintre) ou d'une croix (raté) à chaque manche. Elle remplace le « 4/10 » : le joueur voit sa partie se construire.

Effort : 1 h 30.

### 3.8 Fin de manche

- **Temps écoulé ou « Passer »** : un temps d'arrêt de 300 ms (le tableau reste pixelisé, assombri), puis la révélation en accéléré comme en 3.4, plus lente et sans fête. Le smiley triste entre avec un petit rebond.
- **Le titre et le peintre arrivent après la révélation** (décalage de 150 ms entre les deux lignes), pas en même temps.
- **Une ligne de la fiche** sous le peintre (année ou musée, déjà dans `paintings.json`) : le joueur apprend quelque chose à chaque manche, gagnée ou perdue.
- **Focus sur « Suivant »** dès que la manche se termine : Entrée enchaîne sur la manche suivante, sans quitter le clavier.

Effort : 1 h une fois 3.4 fait.

### 3.9 Entre deux manches

- Le tableau sort (il se repixelise en 200 ms, puis disparaît), l'écran « Manche 4/10 » de 3.3 s'affiche, le nouveau tableau entre déjà pixelisé. La pixelisation sert ainsi de transition, dans la direction artistique du jeu.
- `document.startViewTransition()` peut animer le changement du panneau du bas là où le navigateur le gère (environ 93 % des usages), avec un passage direct ailleurs.

Effort : 1 h, le préchargement de 3.3 en plus.

### 3.10 Écran de fin

1. **Un temps d'attente mis en scène** : « Bilan de la partie » arrive avec la rangée des 10 cases de 3.7, qui glisse du haut de l'écran de jeu vers le haut de l'écran de fin.
2. Le score **défile** de 0 à sa valeur (environ 1,5 s, ralentit à la fin).
3. Une jauge score / maximum, ou 1 à 3 étoiles selon le pourcentage du maximum.
4. Les 10 manches arrivent l'une après l'autre (décalage de 60 ms).
5. **Nouveau record** : particules carrées, texte qui rebondit, vibration. C'est le seul moment du jeu qui mérite la plus grosse fête.
6. **« Rejouer » mis en avant** (bouton plein, plus grand que « Accueil »), avec l'écart au record : « Encore 45 pts pour ton record ».

Effort : 2 h 30.

### 3.11 Fiche d'un tableau

- La vignette de la liste **s'agrandit jusqu'à devenir l'image de la fiche**, et revient à sa place à la fermeture. La View Transitions API le fait avec un `view-transition-name` partagé entre la vignette et l'image de la fiche.
- Sans View Transitions : une ouverture en fondu et léger agrandissement, avec `@starting-style` et `transition` sur la `<dialog>`.

Effort : 1 h.

### 3.12 Retour à l'accueil

- **Le record qui vient d'être battu se met à jour sous son bouton avec un petit effet** (le nouveau chiffre défile ou brille une fois).
- Le dernier score joué peut apparaître en petit (« Dernière partie : 640 pts »), pour donner envie de faire mieux.

Effort : 30 min après 3.2.

### 3.13 Les vibrations

`navigator.vibrate()` sur bonne réponse (20 ms), faux (10, 30, 10 ms), temps écoulé et record. Fonctionne sur Android. Safari (iPhone et Mac) ne l'a jamais gérée, Firefox ordinateur l'a retirée : l'appel ne fait rien, le jeu reste correct sans. Pas de contournement pour iPhone : l'astuce de l'`<input switch>` caché n'est pas documentée et WebKit l'a déjà restreinte.

Effort : 15 min.

---

## 4. Plan proposé

| Phase | Contenu | Effort | Ce que le joueur voit |
|---|---|---|---|
| 0. Socle | `prefers-reduced-motion` (CSS et `matchMedia`), `.btn:active`, `<Transition>` sur le bandeau, polices, corriger `.claude/launch.json` | 45 min | Les boutons répondent au doigt, plus de saut de police |
| 1. La récompense | Bonne réponse (3.4, sans particules), mauvaise réponse et « Presque » (3.5), score qui défile, vibrations (3.13) | 2 à 3 h | Une bonne réponse fait plaisir, une mauvaise se sent |
| 2. Le rythme | Préchargement, écran « Manche N/10 », transitions entre pages et entre manches, fin de manche et focus (3.3, 3.8, 3.9) | ½ journée | Plus aucune attente devant un écran noir, la partie s'enchaîne |
| 3. La tension | Jauge de points, pop des lettres, étapes ressenties, série et rangée de 10 cases (3.6, 3.7) | 3 h 30 | La manche a un enjeu visible, la partie se construit |
| 4. Avant et après | Accueil avec records et tableau en boucle, écran de fin, fiche, retour à l'accueil (3.1, 3.2, 3.10 à 3.12) | 1 journée | Le joueur a un objectif avant de jouer et une raison de rejouer |

Total : environ 2,5 jours. Chaque phase se joue seule : jouer une partie complète après chacune, de l'accueil au rejeu, sur ordinateur et sur téléphone.

Tout se fait en CSS (`@keyframes`, `transition`, `linear()` pour les rebonds, `@starting-style`), Web Animations API (`element.animate`), View Transitions API (avec un passage direct quand elle manque) et `requestAnimationFrame`. Aucune dépendance n'est nécessaire. Seule exception envisageable : canvas-confetti (4,3 Ko gzip, ISC) pour le record, si les particules carrées faites à la main prennent trop de temps.

Écarté : GSAP (27 Ko gzip pour ce que CSS et WAAPI font déjà).
