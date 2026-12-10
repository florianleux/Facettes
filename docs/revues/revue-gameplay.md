# Revue gameplay et UX : Facettes

Date : 10 décembre 2026. Playtest local (`npm run serve`) dans le navigateur intégré :

- bureau en 800×600 : partie Facile, 2 manches jouées, écran de fin ;
- mobile en 375×812 : début de partie.

Les correctifs de code cités ici sont détaillés dans [revue-code.md](revue-code.md).

**À faire en premier :** rendre le jeu jouable (images et bugs P0 de la revue code). Ensuite, revoir l'indice et le barème (section 2) : en l'état, ils font de Facettes un jeu du pendu plutôt qu'un jeu de reconnaissance de tableaux.

---

## 1. Constats du playtest

1. **Les mêmes 6 tableaux reviennent à chaque partie, et une partie Facile ne peut pas se terminer.** 218 images sur 228 sont cassées. J'ai vu « Un dimanche après-midi à l'Île de la Grande Jatte » dans deux parties d'affilée. Au round 7, l'onglet se fige (P0-1 et P0-2 de la revue code).
2. **L'écran de fin affiche « Votre score est de 12 =1 other} ! ».** C'est la première phrase que lit le joueur après sa partie (P0-5).
3. **Appuyer plusieurs fois sur Entrée multiplie les points** : 3 × 4 = 12 points pour une seule manche (P0-4).
4. **Le retour « Presque... » est invisible.** Le snackbar s'affiche sous l'input, hors de l'écran en 800×600. Le joueur ne sait pas s'il a validé.
5. **Le jeu est injouable sur mobile.** Le canvas fait 664 px dans un écran de 375 px, le chrono est hors écran, l'input est sous la ligne de flottaison et le score est caché. Le clavier virtuel masquerait le reste.

---

## 2. Diagnostic : la boucle de jeu ne récompense pas le bon geste

### 2.1 L'indice du titre court-circuite l'image

Dès la seconde 0, environ 35 % des lettres sont révélées au hasard. Exemple vu en jeu : `_a _e_si_tance de la __mo_re`. Avec le barème actuel (section 2.2), la stratégie gagnante consiste à lire l'indice et taper le titre tout de suite, en ignorant le tableau. On joue au pendu, pas à reconnaître des tableaux.

**Proposition :** au départ, n'afficher que la forme du titre (`__ / _______ / __ / __ / _______`). Ensuite, révéler les lettres progressivement, en même temps que l'image, ou sur demande avec un bouton « Indice » qui coûte des points.

### 2.2 Le barème se joue dans les 4 premières secondes

Formule actuelle : `points = floor(1 / percent / 5) + 1`, avec une nouvelle étape de pixelisation toutes les 2 secondes.

| Temps écoulé | Résolution | Points |
|---|---|---|
| 0 à 2 s | 1 % (environ 8×5 pixels) | **21** |
| 2 à 4 s | 2 % | 11 |
| 4 à 10 s | 3 à 5 % | 7 → 5 |
| 10 à 20 s | 6 à 10 % | 4 → 3 |
| 20 à 22 s | 11 % | 2 |
| 22 à 30 s | 21 à 51 % | 1 |

À 1 % de résolution, l'image est illisible. Ces 21 points ne s'obtiennent donc qu'avec l'indice texte. À l'inverse, pendant les 8 dernières secondes, le tableau est presque net et ne rapporte qu'un point : la fin de manche n'a plus aucune tension.

**Proposition :** un barème linéaire en fonction du temps restant, par exemple `points = 10 × secondes restantes / 3`, plus un bonus si la manche est trouvée sans indice. Il est simple à lire et chaque seconde compte.

### 2.3 La dépixelisation saute d'un coup

La résolution augmente de +1 % pendant 20 secondes (de 1 % à 11 %), puis de +10 % : le passage de 11 % à 21 % révèle presque tout d'un coup. Le joueur ne voit rien pendant 20 secondes, puis tout en 2 secondes.

**Proposition :** une progression géométrique, en divisant la taille des pixels par 2 à chaque étape (64, 32, 16, 8, 4, 2 puis 1 px), une étape toutes les 4 secondes environ. Chaque étape apporte autant d'information visuelle, et le rendu reste en pixel art.

### 2.4 Il faut connaître le titre exact

- Les titres génériques sont presque impossibles à deviner : « Autoportrait » (×2), « Le Déjeuner » (×2), « Naissance de Vénus » (×2, deux peintres différents).
- Reconnaître le peintre ne rapporte rien.
- Aucun titre alternatif n'est accepté (par exemple « Mona Lisa » ou « Portrait de Lisa Gherardini » pour La Joconde).
- 86 titres dépassent 30 caractères : sans indice, ils relèvent de l'épreuve d'orthographe.

**Proposition, par difficulté :**

| Mode | Saisie |
|---|---|
| Facile | QCM à 4 choix, ou un `<datalist>` natif qui propose les 228 titres pendant la frappe (quasiment gratuit à ajouter) |
| Moyen | Saisie libre. Le titre donne tous les points ; le peintre seul en donne la moitié. |
| Difficile | Saisie libre, sans indice, sur tout le catalogue |

Ajouter aussi un champ `aliases` dans les données pour les titres célèbres.

### 2.5 Petites frictions dans la manche

1. **Pas de bouton « Passer ».** Il faut attendre 30 secondes. Quand le temps est écoulé, il faut cliquer sur « Solution », puis sur « Suivant » : deux clics par manche ratée.
2. **L'input est vidé 1 s après chaque essai**, y compris après « Presque... », alors que c'est justement le moment où le joueur veut corriger sa saisie.
3. **L'input n'a pas le focus au début de la manche** : il faut cliquer dedans à chaque tableau.
4. **Le chrono bat en animation `heartBeat` en continu dès 30 secondes** : le stress est permanent, sans gradation. Mieux vaut animer seulement les 5 dernières secondes, avec un changement de couleur.
5. **L'interface française affiche « Round » en anglais, codé en dur.**

---

## 3. Ce qui manque pour une expérience de jeu complète

### Accueil et prise en main

1. **Aucune règle n'est expliquée.** L'accueil se résume au titre et à un bouton. Trois lignes suffisent : le tableau se précise, tape son titre, plus tu es rapide, plus tu marques.
2. **Un clic de trop** : Accueil, puis choix de difficulté, puis jeu. Les trois difficultés peuvent aller directement sur l'accueil.
3. **Pas de sélecteur de langue**, alors que le README annonce l'anglais. Les titres n'existent qu'en français (pas de `title_en`). Les libellés Wikidata peuvent fournir les titres anglais. Sinon, retirer l'anglais du README en attendant.

### Fin de partie

1. **Pas de récapitulatif par manche** (trouvé ou raté, points, temps). Les points par manche sont pourtant déjà enregistrés (`setRoundPoints`), mais jamais affichés.
2. **Pas de repère** : ni score maximum possible, ni record personnel (`localStorage`).
3. **La galerie n'apprend rien sur les tableaux.** Le README promet de « découvrir des tableaux célèbres ». Ajouter pour chaque tableau le peintre, l'année, le musée et un lien Wikipédia transformerait la galerie en vraie récompense.
4. **Pas de partage du résultat**, par exemple une grille d'emojis à la Wordle.

### Rejouabilité (méta-jeu)

1. **Défi du jour** : les mêmes 5 tableaux pour tout le monde, tirés à partir de la date, avec un résultat à partager. C'est le meilleur rapport effort / rejouabilité pour ce type de jeu.
2. **« Mon musée »** : la collection des tableaux déjà trouvés, stockée en `localStorage`, avec une progression du type « 37 / 228 ».
3. **Éviter les tableaux vus récemment** d'une partie à l'autre.
4. **Revoir la durée des parties** : en Difficile, 20 manches de 30 secondes durent 10 minutes, ce qui est long pour une session occasionnelle. Mieux vaut 10 manches maximum, et faire varier la difficulté par le mode de saisie et le pool de tableaux (section 2.4).

### Plateforme et accessibilité

1. **Mobile** :
   - dimensionner le canvas selon `min(largeur, hauteur)` ;
   - regrouper manche, chrono et score dans une barre en haut ;
   - garder l'input visible au-dessus du clavier ;
   - ajouter `enterkeyhint="send"`.
2. **Accessibilité** :
   - annoncer le chrono et le résultat avec `aria-live` ;
   - retirer `user-select: none` global (`App.vue:42`) ;
   - permettre de jouer entièrement au clavier : focus automatique, Échap pour passer.
3. **Finition (plus tard)** : un son court pour les réussites et les échecs (désactivable), une transition entre les manches, une fiche de révélation du tableau.

---

## 4. Feuille de route proposée

| Phase | Contenu | Effort | Résultat |
|---|---|---|---|
| 1. Jouable | P0 de la revue code (images, boucle infinie, double envoi, i18n) | 3 à 4 h | Une partie va jusqu'au bout, avec 228 tableaux |
| 2. Boucle de manche | Indice progressif, barème linéaire, pixelisation géométrique, bouton Passer, retours visibles | ½ journée, puis un playtest | Le score récompense la reconnaissance du tableau |
| 3. Accueil et fin | Règles sur l'accueil, récapitulatif par manche, record, fiche de chaque tableau | ½ journée | Une boucle complète, de l'accueil au rejeu |
| 4. Mobile et saisie | Mise en page mobile, QCM ou `datalist` en Facile, points pour le peintre | ½ à 1 journée | Jouable sur téléphone et par un public non spécialiste |
| 5. Méta-jeu | Défi du jour et partage, « Mon musée » | 1 journée | Une raison de revenir chaque jour |

Si tu fais aussi la réécriture en Vue 3 (P1 de la revue code), cale-la entre les phases 1 et 2 : la phase 2 réécrit déjà presque tout `Game.vue`.

Pour rejouer les playtests, `.claude/launch.json` contient la configuration `facettes-dev` (`npm run serve`, port 8080).
