# Ajouter du contenu

L’app contient trois sortes de contenu :

- des **questions** (QCM et questions de cours), posées dans les sessions ;
- des **fiches** de révision, écrites en Markdown avec des formules LaTeX ;
- des **animations** interactives : une page HTML, par exemple faite avec Claude.

Pas de site d’administration : tout est dans des fichiers du dossier `content/`. Tu les
importes (ou tu les écris), tu les relis, tu les marques comme vérifiés, tu fais un commit.

**La règle d’or : rien n’est montré aux élèves tant que tu ne l’as pas relu et signé.** Ce qui
n’est pas vérifié est un **brouillon** : tu le vois dans l’app quand tu la lances sur ton
ordinateur (avec un badge « Brouillon »), mais il n’est jamais mis en ligne. C’est vrai pour
les fiches, les animations **et chaque question, une par une**.

## Le chemin habituel : des brouillons à l’app

Tes autres conversations Claude écrivent des brouillons. Tu les ranges dans le dossier
`_brouillons/` (à la racine du projet, jamais commité). Ensuite, cinq commandes :

```bash
npm run content:import
```

Copie tout ce qui est dans `_brouillons/` vers `content/`, en brouillon, et te dit ce qui
cloche (un chapitre inconnu, une formule cassée, un JSON invalide…). Corrige, ou renvoie
l’erreur à la conversation qui a écrit le fichier, puis relance.

```bash
npm run web
```

Ouvre l’app sur ton ordinateur. Va dans **Compte → Relecture des brouillons**, choisis un
chapitre : tu vois chaque question avec sa bonne réponse, l’erreur visée par chaque mauvaise
réponse et l’explication, plus les liens vers la fiche et les animations du chapitre.

```bash
npm run content:verify -- --chapter mpsi.maths.series-numeriques
```

Quand tu as tout relu : marque tout le chapitre comme vérifié. La commande liste ce qu’elle va
marquer et te demande de confirmer (`y`). Pour une seule question, une seule fiche ou une seule
animation : `npm run content:verify -- <son nom>` (l’écran Relecture affiche la commande exacte
à copier pour chacune).

```bash
npm run content:check
```

Vérifie tout une dernière fois. `Contenu OK` : tu peux commiter.

```bash
git add content/ && git commit -m "content: séries numériques"
```

C’est toi qui commites. Les commandes ne commitent jamais rien, et `_brouillons/` ne part
jamais dans git.

## Les commandes

| Commande                                         | Ce qu’elle fait                                                      |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| `npm run content:import`                         | Copie les brouillons de `_brouillons/` dans `content/`, puis vérifie |
| `npm run content:status`                         | Compte, par matière et par chapitre, ce qui est vérifié ou brouillon |
| `npm run content:verify -- <nom>`                | Marque une question, une fiche ou une animation comme vérifiée       |
| `npm run content:verify -- --chapter <chapitre>` | Marque tout un chapitre (après confirmation)                         |
| `npm run content:check`                          | Vérifie tout le contenu et dit précisément ce qui cloche             |
| `npm run web`                                    | Lance l’app sur ton ordinateur pour voir le résultat                 |
| `npm run content:new -- fiche "Titre"`           | Crée une fiche vide à remplir à la main                              |
| `npm run content:new -- animation "Titre"`       | Crée une animation vide à remplir (deux fichiers)                    |
| `npm run content:build`                          | Met à jour l’app avec le contenu (lancé tout seul par `npm run web`) |

## Ce que fait `content:import`

Il parcourt `_brouillons/` et tous ses sous-dossiers. Il reconnaît un fichier à son type, pas
à son dossier :

| Dans `_brouillons/`                    | Devient                                                              |
| -------------------------------------- | -------------------------------------------------------------------- |
| `x.md` qui commence par un en-tête     | une fiche : `content/fiches/<nom>.md`                                |
| `x.html` avec `x.meta.json` à côté     | une animation : `content/animations/<nom>.html` et `<nom>.meta.json` |
| un autre `x.json` (liste de questions) | des questions : `content/questions/<chapitre>.json`                  |

- **Le nom.** Pour une fiche ou une animation, `<nom>` est le nom du fichier en minuscules,
  avec des tirets à la place des points : `mpsi.maths.series-numeriques-riemann.html` devient
  `mpsi-maths-series-numeriques-riemann.html`. C’est ce nom que tu donnes à `content:verify`.
  Pour des questions, le fichier prend le nom de leur chapitre.
- **Tout arrive en brouillon.** Même si le brouillon dit `verified: true`, l’import remet
  `false`. Seul `content:verify` vérifie.
- **Rien de vérifié n’est écrasé.** Si le fichier d’arrivée contient déjà quelque chose de
  vérifié, l’import ne le touche pas et le signale comme **conflit**. Pour des questions, il te
  dit lesquelles sont nouvelles : ajoute-les à la main dans le fichier de `content/questions/`.
- **Un brouillon pas encore vérifié est remplacé** par sa nouvelle version (« mis à jour »).
- **Ignorés** : les `.md` sans en-tête (tes notes, tes check-lists), les `.zip`, le reste.
- **Erreurs (rien n’est copié)** : un JSON illisible, une animation sans son `.meta.json`, deux
  brouillons qui vont au même endroit.
- `_brouillons/` n’est jamais modifié.

À la fin, il lance `content:check` sur tout `content/` et affiche le résultat.

## Relire un chapitre

Lance `npm run web`, puis **Compte → Relecture des brouillons** (ce lien et cet écran
n’existent que sur ton ordinateur, jamais dans l’app publiée).

Pour chaque question du chapitre, l’écran montre :

- son identifiant, son type et sa difficulté ;
- l’énoncé, avec les formules dessinées ;
- la bonne réponse (marquée ✓) et, pour chaque mauvaise réponse, l’**erreur visée** ;
- l’explication, la source et la licence ;
- la commande `npm run content:verify -- …` à copier.

Ce qu’il faut regarder :

- les maths sont justes, et conformes au programme ;
- il y a bien une seule bonne réponse, et les mauvaises ne sont pas « presque justes » ;
- aucune réponse ne parle de la place d’une autre (« les deux précédentes », « ci-dessus ») :
  dans l’app, les réponses sont mélangées ;
- chaque formule s’affiche bien, en thème clair et en thème sombre, sur une largeur de
  téléphone ;
- pour une animation : elle marche au doigt, rien ne déborde, elle ne montre rien de faux quand
  on pousse les curseurs à fond ;
- la source et la licence sont exactes.

Tu peux aussi faire une vraie session : sur ton ordinateur, les questions en brouillon y
apparaissent, avec le badge « Brouillon ».

## Marquer comme vérifié

```bash
npm run content:verify -- mpsi.maths.series-numeriques-q03
npm run content:verify -- mpsi-maths-series-numeriques
npm run content:verify -- mpsi-maths-series-numeriques-riemann --by Camille
npm run content:verify -- --chapter mpsi.maths.series-numeriques
```

- Le nom est l’identifiant d’une question, ou le nom de fichier d’une fiche ou d’une animation.
  S’il n’existe pas, la commande te propose les noms proches ; elle ne devine jamais.
- Elle écrit `verified: true`, `verified_by` (« Léo », ou le prénom après `--by`) et
  `verified_at` (la date du jour).
- `--chapter` liste d’abord tout ce qu’il va marquer et attend ton `y`. Toute autre réponse
  annule.
- Ce qui a une erreur ne peut pas être vérifié : la commande dit laquelle.
- Ce qui est déjà vérifié garde sa signature et sa date.

À la main, c’est possible aussi : dans une fiche, trois lignes de l’en-tête ; dans un
`.meta.json` ou une question, les trois mêmes champs en JSON.

```
verified: true
verified_by: "Léo"
verified_at: 2026-12-20
```

Si tu modifies quelque chose de déjà vérifié, relis-le à nouveau et mets la nouvelle date.

Pour savoir où tu en es :

```bash
npm run content:status
```

## Les chapitres

La liste des filières, des matières et des chapitres est dans **`content/catalog.json`**. C’est
la seule liste : l’app, les commandes et les tests la lisent.

- Un identifiant de chapitre s’écrit `<filière>.<matière>.<nom>` :
  `mpsi.maths.series-numeriques`, `mp.maths.reduction`, `mpsi.physique.premier-principe`.
- Filières : `mpsi`, `mp`. Matières : `maths`, `physique`, `si`, `anglais`.
- Un élève de MP révise aussi tous les chapitres de MPSI. Un chapitre vu en première année
  s’écrit donc `mpsi.…`, même s’il sert en MP.
- Si un fichier écrit `mp.maths.series-numeriques` alors que le chapitre s’appelle
  `mpsi.maths.series-numeriques`, `content:check` répond « Tu voulais dire
  « mpsi.maths.series-numeriques » ? ». Il ne corrige pas à ta place : change l’identifiant
  dans le fichier.
- Pour ajouter un chapitre, ajoute une ligne dans `content/catalog.json` (`order` donne sa
  place dans la matière).

## Les questions : le format

Un fichier par chapitre : `content/questions/<chapitre>.json`. C’est une liste de questions.

```json
[
  {
    "id": "mpsi.maths.series-numeriques-q01",
    "chapter": "mpsi.maths.series-numeriques",
    "type": "qcm",
    "enonce": "On sait que $u_n \\to 0$. Que peut-on dire de $\\sum u_n$ ?",
    "choices": [
      { "texte": "On ne peut rien conclure", "correct": true },
      {
        "texte": "Elle converge",
        "correct": false,
        "error_type": "nécessaire pris pour suffisant"
      },
      { "texte": "Elle diverge", "correct": false, "error_type": "condition inversée" },
      { "texte": "Elle converge si $u_n \\ge 0$", "correct": false, "error_type": "signe constant" }
    ],
    "explication": "Contre-exemple : $u_n = \\frac{1}{n}$ tend vers 0 et la série diverge.",
    "difficulte": 2,
    "source": "Notes de cours de Léo, rédigé avec Claude",
    "licence": "own",
    "verified": false
  },
  {
    "id": "mpsi.maths.series-numeriques-q02",
    "chapter": "mpsi.maths.series-numeriques",
    "type": "cours",
    "enonce": "Énoncer le critère de Riemann.",
    "reponse": "$\\sum \\frac{1}{n^\\alpha}$ converge si et seulement si $\\alpha > 1$.",
    "explication": "Par comparaison série-intégrale avec $t \\mapsto \\frac{1}{t^\\alpha}$.",
    "difficulte": 1,
    "source": "Notes de cours de Léo, rédigé avec Claude",
    "licence": "own",
    "verified": false
  }
]
```

| Champ         | Quoi                                                                             |
| ------------- | -------------------------------------------------------------------------------- |
| `id`          | Unique dans toute l’app. Minuscules, chiffres, points, tirets                    |
| `chapter`     | Un identifiant de `content/catalog.json`                                         |
| `type`        | `"qcm"` ou `"cours"`                                                             |
| `enonce`      | La question                                                                      |
| `choices`     | QCM seulement : les réponses, chacune `texte` + `correct`                        |
| `error_type`  | Dans une mauvaise réponse, facultatif : l’erreur qu’elle vise (vue en Relecture) |
| `reponse`     | Question de cours seulement : la réponse attendue                                |
| `explication` | Pourquoi, en une ou deux phrases. Obligatoire                                    |
| `difficulte`  | Un entier de 1 (facile) à 5 (difficile)                                          |
| `source`      | D’où ça vient                                                                    |
| `licence`     | Voir [les licences](#les-licences)                                               |
| `verified`    | `true` ou `false`, **pour cette question**                                       |
| `verified_by` | Qui a vérifié (écrit par `content:verify`)                                       |
| `verified_at` | Quand, au format AAAA-MM-JJ (écrit par `content:verify`)                         |

Ce que `content:check` exige :

- le fichier est du JSON valide, une liste ;
- chaque `id` est unique (dans tous les fichiers) ;
- le chapitre existe ;
- un QCM a **exactement une** réponse `"correct": true` (un avertissement s’il n’a pas 4
  réponses) ;
- `difficulte` va de 1 à 5 ;
- la licence est acceptée, l’explication est là ;
- chaque formule LaTeX est valide. Sinon : le fichier, l’identifiant de la question et le
  champ sont donnés.

Les formules : `$ … $` dans la phrase, `$$ … $$` pour une formule centrée, dans l’énoncé, les
réponses et l’explication. Comme c’est du JSON, **chaque `\` s’écrit `\\`** : `\\frac{1}{n}`.
`**gras**` et `*italique*` marchent aussi. Les formules sont dessinées au moment du build, avec
les mêmes polices que les fiches.

Une question en erreur est laissée de côté ; les autres questions du fichier restent.

**L’ordre des réponses ne compte pas.** Dans une session, les réponses d’un QCM sont mélangées
à chaque fois que la question est posée : la bonne réponse peut être écrite en premier dans le
fichier, l’élève ne la verra pas toujours à la même place. L’écran Relecture, lui, garde l’ordre
du fichier. N’écris donc pas « les deux réponses précédentes » ou « aucune des réponses
ci-dessus » : `content:check` t’avertit, reformule (« aucune des autres réponses »).

Quand une question disparaît ou change d’identifiant, les réponses déjà données par les élèves
à l’ancienne ne sont pas effacées de leur appareil : elles ne comptent simplement plus.

## Écrire une fiche à la main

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

2. **Range les deux fichiers dans `_brouillons/`** : la page `.html` et son en-tête
   `.meta.json`, avec le même nom (`mpsi.maths.series-numeriques-riemann.html` et
   `mpsi.maths.series-numeriques-riemann.meta.json`). `npm run content:import` fait le reste.

   Sans passer par `_brouillons/` : `npm run content:new -- animation "Cercle unité"` crée
   `content/animations/cercle-unite.html` (la page, à remplacer par celle de Claude) et
   `content/animations/cercle-unite.meta.json` (l’en-tête, à remplir).

3. **L’en-tête `.meta.json`** a les mêmes champs qu’une fiche, plus `aspect`, la forme de
   l’animation (`"16:9"` pour une animation large, `"1:1"` pour un carré, `"3:4"` pour une
   animation haute). Sans `aspect` (`""`), l’animation prend toute la place. Une animation haute
   (`"9:16"`, `"3:4"`) est vue comme une page de téléphone : elle prend toute la largeur du
   téléphone et défile dans son cadre.

4. Vérifie (voir [plus bas](#vérifier-avant-de-faire-un-commit)). `content:check` avertit si
   l’animation :

   - charge quelque chose d’un autre site (« adresse externe ») : dans l’app, ce sera bloqué ;
   - utilise une chose interdite dans le cadre isolé (localStorage, cookies, alert, formulaire,
     lien qui ouvre une autre page).

   Dans les deux cas, redemande à Claude une version sans.

## L’en-tête : les lignes à remplir

Pour une fiche (entre les lignes `---`) et pour une animation (dans le `.meta.json`).

| Champ         | Quoi                                                                 | Exemple                             |
| ------------- | -------------------------------------------------------------------- | ----------------------------------- |
| `title`       | Le titre affiché                                                     | `"Module d’un nombre complexe"`     |
| `chapter`     | Le chapitre (un identifiant de `content/catalog.json`)               | `mpsi.maths.nombres-complexes`      |
| `summary`     | Une phrase qui dit ce qu’on y trouve                                 | `"Définition et trois propriétés."` |
| `source`      | D’où ça vient                                                        | `"Écrit par Léo"`                   |
| `licence`     | La licence (voir plus bas)                                           | `own`                               |
| `author`      | Qui l’a écrit                                                        | `"Léo"`                             |
| `verified`    | `true` si c’est relu et vérifié, sinon `false`                       | `false`                             |
| `verified_by` | Le prénom de qui a vérifié (obligatoire si `verified: true`)         | `"Léo"`                             |
| `verified_at` | La date de la vérification, au format AAAA-MM-JJ (obligatoire aussi) | `2026-12-20`                        |
| `aspect`      | Animations seulement, facultatif : largeur:hauteur                   | `"16:9"`                            |

Le résumé (`summary`) peut rester vide dans un brouillon, mais il faut l’écrire avant de
vérifier.

## Les licences

Chaque élément et chaque question dit **d’où il vient** (`source`) et **sous quelle licence**
(`licence`). Seules ces licences sont acceptées :

| Licence           | Quand                                                                           |
| ----------------- | ------------------------------------------------------------------------------- |
| `own`             | Tu l’as écrit toi-même (une animation que tu as demandée à Claude compte aussi) |
| `CC0`             | L’auteur a renoncé à tous ses droits : libre                                    |
| `CC-BY`           | Libre, à condition de citer l’auteur et la source                               |
| `CC-BY-SA`        | Comme CC-BY, et ce qu’on en fait reste sous la même licence                     |
| `Licence Ouverte` | La licence des documents publics français (Etalab) : libre, en citant la source |

Tu peux écrire la version : `CC-BY 4.0`, `CC-BY-SA 4.0`, `Licence Ouverte 2.0`.

Pour `CC-BY`, `CC-BY-SA` et `Licence Ouverte`, l’app affiche sous une fiche ou une animation
l’auteur, la source et la licence. C’est ce que ces licences demandent : remplis bien `author`
et `source`.

**Refusé par `content:check` :**

- **Les annales et sujets de concours.** Les sujets appartiennent à leurs auteurs et aux écoles
  (ou aux banques d’épreuves). On peut s’en inspirer pour écrire ses propres exercices, pas les
  recopier. Le mot « annales » ou « concours » dans la licence ou la source est refusé.
- **NC** (« pas d’usage commercial ») : l’app pourrait un jour avoir une partie payante, et on
  ne veut pas avoir à retirer du contenu ce jour-là.
- **ND** (« pas de modification ») : on doit pouvoir corriger une erreur.
- **« Tous droits réservés »**, ou pas de licence du tout : on n’a pas le droit de republier.

Dans le doute, n’ajoute pas l’élément : écris ta propre version.

## Vérifier avant de faire un commit

```bash
npm run content:check
```

- `Contenu OK` : tout va bien.
- `✗ content/… : …` : une erreur, avec le fichier et la raison, en français (et l’identifiant
  de la question, pour une question). Corrige puis relance. S’il reste une erreur, la CI échoue
  (sur une pull request vers `main`) et rien n’est mis en ligne.
- `⚠ … : …` : un avertissement (une adresse externe dans une animation, un QCM qui n’a pas 4
  réponses, un champ inconnu). Ça ne bloque pas, mais lis-le.

Ensuite, pour voir le résultat :

```bash
npm run web
```

Les brouillons s’affichent avec le badge « Brouillon ». Si l’app tournait déjà, `content:import`
et `content:verify` la mettent à jour tout seuls ; après une modification à la main, lance
`npm run content:build`.

Enfin, le commit :

```bash
git add content/
git commit -m "content: séries numériques"
```

Ce qui est mis en ligne : seulement ce qui est vérifié. S’il n’y a encore aucune question
vérifiée, l’app publiée affiche « Le contenu arrive bientôt ».

## Ce que l’app fait pour la sécurité

Une animation est une page HTML qu’on ne contrôle pas ligne à ligne. L’app la montre donc dans
un cadre fermé (`iframe` avec `sandbox="allow-scripts"` seulement) : elle peut faire tourner son
code, mais pas lire les données de l’app, ni ouvrir une autre page, ni envoyer un formulaire.
En plus, `content:build` ajoute à chaque page une règle (Content-Security-Policy) qui bloque
tout ce qui ne vient pas de cdnjs.cloudflare.com ou cdn.jsdelivr.net.

Les fiches et les questions sont transformées en HTML au moment du build, sans laisser passer
de HTML écrit à la main. Les maths y sont dessinées par KaTeX, avec sa feuille de style et ses
polices servies par l’app elle-même (copiées dans `public/katex/` par `content:build`, aucun
CDN). L’app télécharge ces polices (environ 300 Ko) une fois ouverte : une fiche ou une question
ouverte ensuite, même sans réseau, garde ses formules. Une animation, elle, a besoin du réseau
pour se charger (et de ses bibliothèques sur le CDN, s’il y en a).

Les brouillons ne sont pas seulement cachés dans l’app publiée : ils n’y sont pas du tout. Le
build de production ne met dans l’app que ce qui est vérifié.

## Où va quoi

| Fichier                                | Rôle                                                        |
| -------------------------------------- | ----------------------------------------------------------- |
| `_brouillons/`                         | Tes brouillons, en vrac. Jamais commité, jamais modifié     |
| `content/catalog.json`                 | Les filières, les matières et les chapitres                 |
| `content/questions/<chapitre>.json`    | Les questions d’un chapitre                                 |
| `content/fiches/<nom>.md`              | Une fiche                                                   |
| `content/animations/<nom>.html`        | Une animation (la page de Claude)                           |
| `content/animations/<nom>.meta.json`   | Son en-tête                                                 |
| `src/data/library.generated.ts`        | Généré par `content:build`, jamais commité, ne pas modifier |
| `public/content/animations/<nom>.html` | Copié par `content:build`, jamais commité                   |
| `scripts/content/`                     | Le code des commandes `content:*`                           |
