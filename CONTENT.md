# Ajouter du contenu à la Bibliothèque

La Bibliothèque contient deux sortes de choses :

- des **fiches** de révision, écrites en Markdown avec des formules LaTeX ;
- des **animations** interactives : une page HTML, par exemple faite avec Claude.

Pas de site d’administration : un élément, c’est un fichier dans le dossier `content/`. Tu le
crées, tu remplis quelques lignes d’en-tête, tu vérifies, tu fais un commit.

**La règle d’or : rien n’est montré aux élèves tant que tu ne l’as pas relu et signé.** Un
élément non vérifié est un **brouillon** : tu le vois dans l’app quand tu la lances sur ton
ordinateur (avec un badge « Brouillon »), mais il n’est jamais mis en ligne.

## Les commandes

| Commande                                   | Ce qu’elle fait                                                      |
| ------------------------------------------ | -------------------------------------------------------------------- |
| `npm run content:new -- fiche "Titre"`     | Crée une fiche vide à remplir                                        |
| `npm run content:new -- animation "Titre"` | Crée une animation vide à remplir (deux fichiers)                    |
| `npm run content:check`                    | Vérifie tout le contenu et dit précisément ce qui cloche             |
| `npm run web`                              | Lance l’app sur ton ordinateur pour voir le résultat                 |
| `npm run content:build`                    | Met à jour l’app avec le contenu (lancé tout seul par `npm run web`) |

## Ajouter une fiche

1. Crée la fiche :

   ```bash
   npm run content:new -- fiche "Module d'un nombre complexe"
   ```

   Ça crée `content/fiches/module-d-un-nombre-complexe.md`. Le nom du fichier vient du titre.

2. Ouvre le fichier et remplis l’en-tête, entre les deux lignes `---` (voir
   [l’en-tête](#len-tête-les-lignes-à-remplir) plus bas).

3. Écris la fiche sous l’en-tête, en Markdown :

   ```markdown
   ## Définition

   Pour $z = a + ib$, le **module** de $z$ est

   $$|z| = \sqrt{a^2 + b^2}.$$

   - premier point ;
   - deuxième point.
   ```

   - `## Titre` pour un titre de partie, `**gras**`, `*italique*`, `- ` pour une liste.
   - Une formule dans la phrase entre `$ … $`, une formule centrée entre `$$ … $$`.
   - Pour écrire un vrai signe dollar : `\$`.
   - Pas d’images pour l’instant, et le HTML écrit dans une fiche s’affiche comme du texte.

4. Vérifie (voir [plus bas](#vérifier-avant-de-faire-un-commit)).

## Ajouter une animation faite avec Claude

1. **Demande l’animation à Claude.** Dis-lui ce que tu veux montrer, et ajoute ces consignes :

   > Un seul fichier HTML, sans fichier à côté. Si tu as besoin d’une bibliothèque (p5.js,
   > D3, KaTeX…), charge-la seulement depuis cdnjs.cloudflare.com ou cdn.jsdelivr.net. Pas de
   > Google Fonts (garde les polices système), pas d’image ni de son venant d’un autre site.
   > La page sera affichée dans un cadre isolé : n’utilise pas localStorage, sessionStorage,
   > les cookies, fetch vers un autre site, alert/prompt/confirm, les formulaires ni les liens
   > qui ouvrent une autre page (tout ça est bloqué). La page doit tenir dans 360 px de large
   > sans que les boutons passent sur deux lignes, défiler verticalement si elle est haute, et suivre le mode
   > sombre avec prefers-color-scheme (l’app lui transmet son propre thème). Écris les maths
   > avec KaTeX, jamais en texte brut du genre u_n ou 10^-5.

2. **Télécharge le fichier `.html`** que Claude a fait (bouton de téléchargement de l’artefact).

3. **Crée l’animation dans le projet :**

   ```bash
   npm run content:new -- animation "Cercle unité"
   ```

   Ça crée deux fichiers :

   - `content/animations/cercle-unite.html` : la page, à remplacer ;
   - `content/animations/cercle-unite.meta.json` : l’en-tête, à remplir.

4. **Mets le code de Claude à la place de la page vide.** Soit tu ouvres le `.html` téléchargé,
   tu copies tout et tu colles par-dessus tout le contenu de `cercle-unite.html` ; soit, dans le
   terminal (adapte le nom du fichier téléchargé) :

   ```bash
   cp ~/Downloads/animation.html content/animations/cercle-unite.html
   ```

5. **Remplis `cercle-unite.meta.json`** : les mêmes champs qu’une fiche, plus `aspect`, la forme
   de l’animation (`"16:9"` pour une animation large, `"1:1"` pour un carré, `"3:4"` pour une
   animation haute). Sans `aspect` (`""`), l’animation prend toute la place. Une animation haute
   (`"9:16"`, `"3:4"`) est vue comme une page de téléphone : elle prend toute la largeur du
   téléphone et défile dans son cadre.

6. Vérifie (voir [plus bas](#vérifier-avant-de-faire-un-commit)). Si `content:check` signale
   une « adresse externe », l’animation charge quelque chose d’un autre site : dans l’app, ce
   sera bloqué. Redemande à Claude une version sans cette adresse.

## L’en-tête : les lignes à remplir

| Champ         | Quoi                                                                 | Exemple                             |
| ------------- | -------------------------------------------------------------------- | ----------------------------------- |
| `title`       | Le titre affiché                                                     | `"Module d’un nombre complexe"`     |
| `chapter`     | Le chapitre (voir la liste ci-dessous)                               | `dev-mpsi-maths-complexes`          |
| `summary`     | Une phrase qui dit ce qu’on y trouve                                 | `"Définition et trois propriétés."` |
| `source`      | D’où ça vient                                                        | `"Écrit par Léo"`                   |
| `licence`     | La licence (voir plus bas)                                           | `own`                               |
| `author`      | Qui l’a écrit                                                        | `"Léo"`                             |
| `verified`    | `true` si c’est relu et vérifié, sinon `false`                       | `false`                             |
| `verified_by` | Le prénom de qui a vérifié (obligatoire si `verified: true`)         | `"Léo"`                             |
| `verified_at` | La date de la vérification, au format AAAA-MM-JJ (obligatoire aussi) | `2026-12-20`                        |
| `aspect`      | Animations seulement, facultatif : largeur:hauteur                   | `"16:9"`                            |

Les chapitres possibles (ceux de `src/data/sampleChapters.ts`) :
`dev-mpsi-maths-ensembles`, `dev-mpsi-maths-sommes`, `dev-mpsi-maths-complexes`,
`dev-mpsi-maths-limites`, `dev-mpsi-maths-derivation`.

## Les licences

Chaque élément dit **d’où il vient** (`source`) et **sous quelle licence** (`licence`). Seules
ces licences sont acceptées :

| Licence           | Quand                                                                           |
| ----------------- | ------------------------------------------------------------------------------- |
| `own`             | Tu l’as écrit toi-même (une animation que tu as demandée à Claude compte aussi) |
| `CC0`             | L’auteur a renoncé à tous ses droits : libre                                    |
| `CC-BY`           | Libre, à condition de citer l’auteur et la source                               |
| `CC-BY-SA`        | Comme CC-BY, et ce qu’on en fait reste sous la même licence                     |
| `Licence Ouverte` | La licence des documents publics français (Etalab) : libre, en citant la source |

Tu peux écrire la version : `CC-BY 4.0`, `CC-BY-SA 4.0`, `Licence Ouverte 2.0`.

Pour `CC-BY`, `CC-BY-SA` et `Licence Ouverte`, l’app affiche sous l’élément l’auteur, la source
et la licence. C’est ce que ces licences demandent : remplis bien `author` et `source`.

**Refusé par `content:check` :**

- **Les annales et sujets de concours.** Les sujets appartiennent à leurs auteurs et aux écoles
  (ou aux banques d’épreuves). On peut s’en inspirer pour écrire ses propres exercices, pas les
  recopier. Le mot « annales » ou « concours » dans la licence ou la source est refusé.
- **NC** (« pas d’usage commercial ») : l’app pourrait un jour avoir une partie payante, et on
  ne veut pas avoir à retirer du contenu ce jour-là.
- **ND** (« pas de modification ») : on doit pouvoir corriger une erreur.
- **« Tous droits réservés »**, ou pas de licence du tout : on n’a pas le droit de republier.

Dans le doute, n’ajoute pas l’élément : écris ta propre version.

## Marquer comme vérifié

Avant de passer un élément en `verified: true`, relis-le en entier, dans l’app (`npm run web`),
en thème clair et en thème sombre, sur une largeur de téléphone :

- les maths sont justes, et conformes au programme ;
- chaque formule s’affiche bien ;
- pour une animation : elle marche au doigt, elle est lisible sur un petit écran, rien ne
  déborde, elle ne montre rien de faux quand on pousse les curseurs à fond ;
- la source et la licence sont exactes.

Puis change trois lignes :

```
verified: true
verified_by: "Léo"
verified_at: 2026-12-20
```

Dans un `.meta.json`, c’est la même chose en JSON :
`"verified": true, "verified_by": "Léo", "verified_at": "2026-12-20"`.

Si tu modifies un élément déjà vérifié, relis-le à nouveau et mets la nouvelle date.

## Vérifier avant de faire un commit

```bash
npm run content:check
```

- `✓ Contenu OK` : tout va bien.
- `✗ content/fiches/… : …` : une erreur, avec le fichier et la raison, en français. Corrige
  puis relance. S’il reste une erreur, la CI échoue (sur une pull request vers `main`) et rien
  n’est mis en ligne.
- `⚠ … : …` : un avertissement (une adresse externe dans une animation, un champ inconnu).
  Ça ne bloque pas, mais lis-le.

Ensuite, pour voir le résultat :

```bash
npm run web
```

Les brouillons s’affichent avec le badge « Brouillon ». Si l’app tournait déjà, lance
`npm run content:build` pour qu’elle prenne en compte tes changements.

Enfin, le commit :

```bash
git add content/
git commit -m "content: fiche module d'un nombre complexe"
```

## Ce que l’app fait pour la sécurité

Une animation est une page HTML qu’on ne contrôle pas ligne à ligne. L’app la montre donc dans
un cadre fermé (`iframe` avec `sandbox="allow-scripts"` seulement) : elle peut faire tourner son
code, mais pas lire les données de l’app, ni ouvrir une autre page, ni envoyer un formulaire.
En plus, `content:build` ajoute à chaque page une règle (Content-Security-Policy) qui bloque
tout ce qui ne vient pas de cdnjs.cloudflare.com ou cdn.jsdelivr.net.

Les fiches sont transformées en HTML au moment du build, sans laisser passer de HTML écrit à la
main. Les maths y sont dessinées par KaTeX, avec sa feuille de style et ses polices servies par
l’app elle-même (copiées dans `public/katex/` par `content:build`, aucun CDN). L’app télécharge
ces polices (environ 300 Ko) une fois ouverte : une fiche ouverte ensuite, même sans réseau,
garde ses formules. Une animation, elle, a besoin du réseau pour se charger (et de ses
bibliothèques sur le CDN, s’il y en a).

## Où va quoi

| Fichier                                | Rôle                                                        |
| -------------------------------------- | ----------------------------------------------------------- |
| `content/fiches/<nom>.md`              | Une fiche (tu l’écris)                                      |
| `content/animations/<nom>.html`        | Une animation (la page de Claude)                           |
| `content/animations/<nom>.meta.json`   | Son en-tête (tu le remplis)                                 |
| `src/data/library.generated.ts`        | Généré par `content:build`, jamais commité, ne pas modifier |
| `public/content/animations/<nom>.html` | Copié par `content:build`, jamais commité                   |
| `scripts/content/`                     | Le code des commandes `content:*`                           |
