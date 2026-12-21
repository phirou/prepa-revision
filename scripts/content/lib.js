// The content pipeline: read content/, check it, turn it into what the app imports.
// Plain Node (CommonJS), no build step of its own. Used by cli.js and by the Jest tests.
//
//   content/catalog.json                    the filières, the matières and every chapter
//   content/fiches/<slug>.md                Markdown + LaTeX, with a front-matter header
//   content/animations/<slug>.html          an HTML page (made with Claude, for example)
//   content/animations/<slug>.meta.json     the same header fields, as JSON
//   content/questions/<chapter-id>.json     a list of questions (QCM and questions de cours)
//
// Output (both generated, never committed):
//   src/data/library.generated.ts           the typed index the app imports (fiches and
//                                           questions pre-rendered: Markdown and LaTeX to HTML)
//   public/content/animations/<slug>.html   served by the web build as-is
const fs = require('node:fs');
const path = require('node:path');

const katex = require('katex');
const MarkdownIt = require('markdown-it');

const ROOT = path.resolve(__dirname, '..', '..');

const FICHES_DIR = path.join('content', 'fiches');
const ANIMATIONS_DIR = path.join('content', 'animations');
const QUESTIONS_DIR = path.join('content', 'questions');
const CATALOG_FILE = path.join('content', 'catalog.json');
const INDEX_FILE = path.join('src', 'data', 'library.generated.ts');
const PUBLIC_DIR = path.join('public', 'content');
const KATEX_PUBLIC_DIR = path.join('public', 'katex');
const KATEX_DIST = path.dirname(require.resolve('katex/dist/katex.min.css'));

/** The only hosts an animation may load anything from. */
const ALLOWED_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];
/** Not a download: XML namespaces (xmlns="http://www.w3.org/2000/svg"). */
const IGNORED_HOSTS = ['www.w3.org'];

const FIELDS = [
  'title',
  'chapter',
  'summary',
  'source',
  'licence',
  'author',
  'verified',
  'verified_by',
  'verified_at',
];
const ANIMATION_FIELDS = [...FIELDS, 'aspect'];
const QUESTION_FIELDS = [
  'id',
  'chapter',
  'type',
  'enonce',
  'choices',
  'reponse',
  'explication',
  'difficulte',
  'source',
  'licence',
  'verified',
  'verified_by',
  'verified_at',
];
const CHOICE_FIELDS = ['texte', 'correct', 'error_type'];

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A question id: lowercase letters and digits, with dots and dashes inside (mpsi.maths.suites-q01). */
const QUESTION_ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
// The app shuffles the answers of a QCM each time it is asked: an answer that points at
// another one by its place no longer means anything.
const POSITIONAL =
  /ci-dessus|ci-dessous|(?:r[ée]ponse|proposition|affirmation)s? (?:pr[ée]c[ée]dente|suivante)s?|\b(?:the above|above answers?|answers? above|previous answers?)\b/i;
/** A chapter id: <filière>.<matière>.<slug>, as in mpsi.maths.nombres-complexes. */
const CHAPTER_ID = /^([a-z0-9]+)\.([a-z0-9]+)\.([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ASPECT = /^(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)$/;

const ACCEPTED = 'own, CC0, CC-BY, CC-BY-SA, Licence Ouverte';

// ------------------------------------------------------------------------------------------
// Front-matter: a small subset of YAML, one "key: value" per line, which is all a header needs.
// ------------------------------------------------------------------------------------------

function parseValue(raw) {
  const value = raw.trim();
  if (value.startsWith('"')) {
    const end = value.lastIndexOf('"');
    if (end <= 0) throw new Error('guillemet " non fermé');
    return JSON.parse(value.slice(0, end + 1));
  }
  if (value.startsWith("'")) {
    const end = value.lastIndexOf("'");
    if (end <= 0) throw new Error("guillemet ' non fermé");
    return value.slice(1, end).replace(/''/g, "'");
  }
  // A comment after a bare value: "chapter: dev-mpsi-maths-sommes  # Sommes".
  const bare = value.replace(/\s+#.*$/, '').trim();
  if (bare === 'true') return true;
  if (bare === 'false') return false;
  return bare;
}

/**
 * Splits "---\nkey: value\n---\nbody". Returns { data, body } or { error }.
 */
function parseFrontMatter(text) {
  const source = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  if (!source.startsWith('---\n')) {
    return { error: 'le fichier doit commencer par une ligne « --- » suivie de l’en-tête' };
  }
  const end = source.indexOf('\n---', 3);
  if (end === -1) return { error: 'l’en-tête n’est pas fermé par une ligne « --- »' };

  const data = {};
  const lines = source.slice(4, end).split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    const match = /^([A-Za-z_][\w-]*)\s*:(.*)$/.exec(line);
    if (!match) {
      return { error: `ligne ${i + 2} de l’en-tête : « ${line.trim()} » n’est pas de la forme clé: valeur` };
    }
    try {
      data[match[1]] = parseValue(match[2]);
    } catch (error) {
      return { error: `ligne ${i + 2} de l’en-tête : ${error.message}` };
    }
  }
  const body = source.slice(end + 4).replace(/^[^\n]*\n/, '');
  return { data, body };
}

// ------------------------------------------------------------------------------------------
// Licences
// ------------------------------------------------------------------------------------------

/**
 * Reads the licence as written ("CC-BY 4.0", "cc by-sa", "Licence Ouverte 2.0"…).
 * Returns { ok: true, kind } with kind one of own, CC0, CC-BY, CC-BY-SA, Licence Ouverte,
 * or { ok: false, message } in French.
 */
function checkLicence(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return { ok: false, message: `licence manquante (licences acceptées : ${ACCEPTED})` };
  }
  const written = raw.trim();
  const lower = written.toLowerCase();
  if (/annale|concours/.test(lower)) {
    return {
      ok: false,
      message: `licence « ${written} » refusée : les sujets de concours (annales) appartiennent à leurs auteurs et aux écoles, on ne peut pas les republier`,
    };
  }
  if (/tous droits|all rights|copyright|©/.test(lower)) {
    return {
      ok: false,
      message: `licence « ${written} » refusée : « tous droits réservés » interdit de republier le contenu`,
    };
  }
  const compact = lower.replace(/[\s_/]+/g, '-').replace(/-+/g, '-');
  if (/(^|-)nc(-|$)/.test(compact)) {
    return {
      ok: false,
      message: `licence « ${written} » refusée : la clause NC (pas d’usage commercial) n’est pas acceptée`,
    };
  }
  if (/(^|-)nd(-|$)/.test(compact)) {
    return {
      ok: false,
      message: `licence « ${written} » refusée : la clause ND (pas de modification) n’est pas acceptée`,
    };
  }
  const version = '(?:-v?[\\d.]+)?(?:-fr|-international)?';
  const kinds = [
    ['own', new RegExp('^own$')],
    ['CC0', new RegExp(`^cc-?0${version}$`)],
    ['CC-BY', new RegExp(`^cc-by${version}$`)],
    ['CC-BY-SA', new RegExp(`^cc-by-sa${version}$`)],
    ['Licence Ouverte', new RegExp(`^(licence-ouverte|etalab)${version}$`)],
  ];
  for (const [kind, pattern] of kinds) {
    if (pattern.test(compact)) return { ok: true, kind };
  }
  return {
    ok: false,
    message: `licence « ${written} » non autorisée (licences acceptées : ${ACCEPTED})`,
  };
}

/** Licences that require the author and the source to be credited where the item is shown. */
function needsAttribution(kind) {
  return kind === 'CC-BY' || kind === 'CC-BY-SA' || kind === 'Licence Ouverte';
}

// ------------------------------------------------------------------------------------------
// Fiches: Markdown + LaTeX to HTML, at build time (the app ships no Markdown or KaTeX code)
// ------------------------------------------------------------------------------------------

const markdown = new MarkdownIt({ html: false, linkify: false, typographer: false });
// A remote image would be a request to a third party each time a fiche is opened.
markdown.disable('image');
const defaultLinkOpen =
  markdown.renderer.rules.link_open ??
  ((tokens, index, options, env, self) => self.renderToken(tokens, index, options));
markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  tokens[index].attrSet('target', '_blank');
  tokens[index].attrSet('rel', 'noopener noreferrer');
  return defaultLinkOpen(tokens, index, options, env, self);
};

function renderMath(tex, displayMode) {
  // KaTeX's own HTML (drawn with its CSS and fonts, served by the app itself: see katexAssets),
  // plus hidden MathML for screen readers. throwOnError: a typo in the LaTeX fails the check.
  return katex.renderToString(tex, {
    displayMode,
    output: 'htmlAndMathml',
    throwOnError: true,
    strict: false,
    trust: false,
  });
}

/**
 * Markdown with $inline$ and $$display$$ maths, to HTML. Raw HTML in the Markdown is shown as
 * text, never interpreted. "\$" writes a dollar sign. Throws on invalid LaTeX.
 */
/** Renders every $…$ and $$…$$ of `source` and puts a placeholder in its place. */
function extractMaths(source) {
  const maths = [];
  const keep = (html) => `KXMATH${maths.push(html) - 1}KX`;
  const text = source
    .replace(/(?<!\\)\$\$([\s\S]+?)(?<!\\)\$\$/g, (_, tex) => keep(renderMath(tex.trim(), true)))
    .replace(/(?<!\\)\$((?:\\.|[^$\\])+?)\$/g, (_, tex) => keep(renderMath(tex.trim(), false)));
  return { text, maths };
}

function renderFiche(source) {
  const { text, maths } = extractMaths(source);
  return markdown
    .render(text)
    .replace(/<p>KXMATH(\d+)KX<\/p>/g, (_, i) => maths[Number(i)])
    .replace(/KXMATH(\d+)KX/g, (_, i) => maths[Number(i)])
    .trim();
}

/**
 * A line of a question (statement, choice, answer, explanation), to HTML: LaTeX as in a fiche,
 * plus **bold**, *italics* and `code`. No block (no paragraph, no list): the app puts it inside
 * its own text. Raw HTML is shown as text. Throws on invalid LaTeX.
 */
function renderText(source) {
  const { text, maths } = extractMaths(source);
  return markdown.renderInline(text).replace(/KXMATH(\d+)KX/g, (_, i) => maths[Number(i)]);
}

/** The HTML of a line, or null when it is plain text: the app then shows the text itself. */
function htmlOrNull(source) {
  const html = renderText(source);
  return html === markdown.utils.escapeHtml(source) ? null : html;
}

/**
 * KaTeX's stylesheet, split for the app: the layout rules (bundled, so they are in the page at
 * once) and the font faces (declared at runtime, with the base path the site is really served
 * under). Only the woff2 files are used: every browser that runs the app reads them.
 */
function katexAssets() {
  const css = fs.readFileSync(path.join(KATEX_DIST, 'katex.min.css'), 'utf8');
  const fonts = [];
  const layout = css.replace(/@font-face\{([^}]*)\}/g, (_, body) => {
    const read = (name) => new RegExp(`${name}:([^;]+)`).exec(body)?.[1].trim();
    const file = /url\(fonts\/([^)]+\.woff2)\)/.exec(body)?.[1];
    if (file) {
      fonts.push({
        family: read('font-family'),
        style: read('font-style') ?? 'normal',
        weight: read('font-weight') ?? '400',
        file,
      });
    }
    return '';
  });
  return { css: layout, fonts };
}

// ------------------------------------------------------------------------------------------
// Animations
// ------------------------------------------------------------------------------------------

/** Distinct hosts the page refers to, outside the allowed CDNs. */
function externalHosts(html) {
  const hosts = new Set();
  const pattern = /(?:https?:\/\/|["'(=]\s*\/\/)([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi;
  for (const match of html.matchAll(pattern)) {
    const host = match[1].toLowerCase();
    if (!ALLOWED_HOSTS.includes(host) && !IGNORED_HOSTS.includes(host)) hosts.add(host);
  }
  return [...hosts];
}

/**
 * What an animation must not use: it runs in a closed frame (sandbox="allow-scripts" only), where
 * these either throw or do nothing. Each is [pattern, what to say].
 */
const SANDBOX_RULES = [
  [/\b(?:localStorage|sessionStorage)\b/, 'localStorage / sessionStorage (la page plante dans le cadre fermé)'],
  [/\bdocument\.cookie\b/, 'document.cookie (les cookies sont interdits)'],
  [/\bindexedDB\b/, 'indexedDB (interdit dans le cadre fermé)'],
  [/(?:^|[^\w$.])(?:window\.)?(?:alert|confirm|prompt)\s*\(/, 'alert / confirm / prompt (les boîtes de dialogue sont bloquées)'],
  [/<form\b/i, 'un formulaire <form> (l’envoi est bloqué : utilise des boutons et des curseurs)'],
  [/\bwindow\.open\s*\(/, 'window.open (les nouvelles fenêtres sont bloquées)'],
  [/target\s*=\s*["']?_(?:blank|top|parent)/i, 'un lien target="_blank" ou "_top" (sortir du cadre est bloqué)'],
  [/\b(?:top|parent)\.location\b/, 'top.location / parent.location (sortir du cadre est bloqué)'],
];

/** The forbidden things an animation page uses, in French. Comments in the page count too. */
function sandboxIssues(html) {
  return SANDBOX_RULES.filter(([pattern]) => pattern.test(html)).map(([, label]) => label);
}

const CDNS = ALLOWED_HOSTS.map((host) => `https://${host}`).join(' ');

/**
 * Written into every animation page: whatever the page asks for, the browser loads nothing
 * from anywhere but the two CDNs, and sends nothing anywhere.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  `script-src 'unsafe-inline' 'unsafe-eval' ${CDNS}`,
  `style-src 'unsafe-inline' ${CDNS}`,
  `font-src data: ${CDNS}`,
  'img-src data: blob:',
  'media-src data: blob:',
  `connect-src ${CDNS}`,
  'worker-src blob:',
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

function withSecurityPolicy(html) {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}">`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (tag) => `${tag}${meta}`);
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (tag) => `${tag}<head>${meta}</head>`);
  }
  return `${meta}${html}`;
}

function parseAspect(value) {
  const match = ASPECT.exec(value);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  return width > 0 && height > 0 ? width / height : null;
}

// ------------------------------------------------------------------------------------------
// Reading content/
// ------------------------------------------------------------------------------------------

/**
 * content/catalog.json, checked. Returns { catalog, problems }: the catalog holds only what is
 * valid (filières, matières, chapters); the problems say what is wrong with the rest.
 */
function readCatalog(root = ROOT) {
  const file = CATALOG_FILE;
  const problems = [];
  const error = (message) => problems.push({ level: 'error', file, message });
  const catalog = { filieres: [], matieres: [], chapters: [] };

  let data;
  try {
    data = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  } catch (cause) {
    error(
      cause.code === 'ENOENT'
        ? 'fichier manquant : il liste les filières, les matières et les chapitres'
        : `JSON invalide (${cause.message})`,
    );
    return { catalog, problems };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    error('le fichier doit contenir un objet { filieres, matieres, chapters }');
    return { catalog, problems };
  }

  for (const key of ['filieres', 'matieres']) {
    const seen = new Set();
    for (const entry of Array.isArray(data[key]) ? data[key] : []) {
      if (!entry || !isFilled(entry.id) || !isFilled(entry.label) || !/^[a-z0-9]+$/.test(entry.id)) {
        error(`${key} : chaque entrée doit être de la forme { "id": "maths", "label": "Maths" }`);
      } else if (seen.has(entry.id)) {
        error(`${key} : « ${entry.id} » est écrit deux fois`);
      } else {
        seen.add(entry.id);
        catalog[key].push({ id: entry.id, label: entry.label.trim() });
      }
    }
    if (catalog[key].length === 0) error(`« ${key} » est vide ou manquant`);
  }

  const filieres = catalog.filieres.map((filiere) => filiere.id);
  const matieres = catalog.matieres.map((matiere) => matiere.id);
  const seen = new Set();
  for (const chapter of Array.isArray(data.chapters) ? data.chapters : []) {
    const id = chapter && typeof chapter.id === 'string' ? chapter.id : '';
    const parts = CHAPTER_ID.exec(id);
    if (!parts) {
      error(
        `chapitre « ${id} » : l’identifiant doit être de la forme filière.matière.nom-du-chapitre (ex. mpsi.maths.nombres-complexes)`,
      );
      continue;
    }
    const before = problems.length;
    if (seen.has(id)) error(`chapitre « ${id} » : identifiant écrit deux fois`);
    if (chapter.filiere !== parts[1] || chapter.matiere !== parts[2]) {
      error(
        `chapitre « ${id} » : « filiere » et « matiere » doivent reprendre le début de l’identifiant (${parts[1]}, ${parts[2]})`,
      );
    }
    if (!filieres.includes(parts[1])) {
      error(`chapitre « ${id} » : filière « ${parts[1]} » inconnue (${filieres.join(', ')})`);
    }
    if (!matieres.includes(parts[2])) {
      error(`chapitre « ${id} » : matière « ${parts[2]} » inconnue (${matieres.join(', ')})`);
    }
    if (!isFilled(chapter.title)) error(`chapitre « ${id} » : « title » manquant ou vide`);
    if (!Number.isInteger(chapter.order) || chapter.order < 1) {
      error(`chapitre « ${id} » : « order » doit être un entier à partir de 1`);
    }
    seen.add(id);
    if (problems.length === before) {
      catalog.chapters.push({
        id,
        filiere: parts[1],
        matiere: parts[2],
        title: chapter.title.trim(),
        order: chapter.order,
      });
    }
  }
  if (catalog.chapters.length === 0) error('« chapters » est vide ou manquant');
  return { catalog, problems };
}

/** The chapters an item can belong to: the ids of content/catalog.json. */
function readChapters(root = ROOT) {
  return readCatalog(root).catalog.chapters.map((chapter) => chapter.id);
}

/**
 * The chapter someone probably meant: the same matière and name under another filière
 * (mp.maths.series-numeriques for mpsi.maths.series-numeriques). Only ever suggested, never
 * applied: the id in the file is the one that counts.
 */
function suggestChapter(id, chapters) {
  const parts = CHAPTER_ID.exec(id);
  if (!parts) return null;
  const tail = `.${parts[2]}.${parts[3]}`;
  const twins = chapters.filter((known) => known !== id && CHAPTER_ID.test(known) && known.endsWith(tail));
  return twins.length === 1 ? twins[0] : null;
}

function unknownChapterMessage(id, chapters) {
  const guess = suggestChapter(id, chapters);
  if (guess) {
    return `chapitre « ${id} » inconnu. Tu voulais dire « ${guess} » ? Corrige l’identifiant dans le fichier (rien n’est deviné à ta place)`;
  }
  const parts = CHAPTER_ID.exec(id);
  const near = parts ? chapters.filter((known) => known.startsWith(`${parts[1]}.${parts[2]}.`)) : [];
  const listed = near.length > 0 ? near : chapters.length <= 12 ? chapters : [];
  return listed.length > 0
    ? `chapitre « ${id} » inconnu. Chapitres possibles : ${listed.join(', ')}`
    : `chapitre « ${id} » inconnu : les chapitres sont listés dans ${CATALOG_FILE}`;
}

function listFiles(dir) {
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => !name.startsWith('.')) : [];
}

/**
 * Everything in content/, as entries for validate(). Nothing is checked here except that a file
 * can be read and parsed.
 */
function loadEntries(root = ROOT) {
  const entries = [];

  const fichesDir = path.join(root, FICHES_DIR);
  for (const name of listFiles(fichesDir)) {
    const file = path.join(FICHES_DIR, name);
    if (!name.endsWith('.md')) {
      entries.push({ kind: 'other', file, slug: null });
      continue;
    }
    const parsed = parseFrontMatter(fs.readFileSync(path.join(root, file), 'utf8'));
    entries.push({
      kind: 'fiche',
      slug: name.slice(0, -'.md'.length),
      file,
      data: parsed.data ?? null,
      parseError: parsed.error ?? null,
      body: parsed.body ?? '',
    });
  }

  const animationsDir = path.join(root, ANIMATIONS_DIR);
  const names = listFiles(animationsDir);
  const slugs = new Set();
  for (const name of names) {
    if (name.endsWith('.meta.json')) slugs.add(name.slice(0, -'.meta.json'.length));
    else if (name.endsWith('.html')) slugs.add(name.slice(0, -'.html'.length));
    else entries.push({ kind: 'other', file: path.join(ANIMATIONS_DIR, name), slug: null });
  }
  for (const slug of [...slugs].sort()) {
    const htmlFile = path.join(ANIMATIONS_DIR, `${slug}.html`);
    const metaFile = path.join(ANIMATIONS_DIR, `${slug}.meta.json`);
    const html = names.includes(`${slug}.html`)
      ? fs.readFileSync(path.join(root, htmlFile), 'utf8')
      : null;
    let data = null;
    let parseError = null;
    if (names.includes(`${slug}.meta.json`)) {
      try {
        data = JSON.parse(fs.readFileSync(path.join(root, metaFile), 'utf8'));
        if (typeof data !== 'object' || data === null || Array.isArray(data)) {
          parseError = 'le fichier doit contenir un objet JSON { … }';
          data = null;
        }
      } catch (error) {
        parseError = `JSON invalide (${error.message})`;
      }
    }
    entries.push({
      kind: 'animation',
      slug,
      file: html === null ? metaFile : htmlFile,
      htmlFile,
      metaFile,
      data,
      parseError,
      html,
      hasMeta: names.includes(`${slug}.meta.json`),
    });
  }

  for (const name of listFiles(path.join(root, QUESTIONS_DIR)).sort()) {
    const file = path.join(QUESTIONS_DIR, name);
    if (!name.endsWith('.json')) {
      entries.push({ kind: 'other', file, slug: null });
      continue;
    }
    let data = null;
    let parseError = null;
    try {
      data = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    } catch (error) {
      parseError = `JSON invalide (${error.message})`;
    }
    entries.push({ kind: 'questions', file, name: name.slice(0, -'.json'.length), data, parseError });
  }
  return entries;
}

// ------------------------------------------------------------------------------------------
// Checking
// ------------------------------------------------------------------------------------------

function isFilled(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function isRealDate(value) {
  if (!DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function latexError(cause) {
  return String(cause.message).replace(/^KaTeX parse error: /, '');
}

/**
 * Checks one file of questions. Pushes its problems (each with the question's id) and returns
 * the questions with no error, in the shape the app uses (see Question in src/lib/types.ts).
 */
function validateQuestions(entry, chapters, seenIds, problems) {
  const fileError = (message) => problems.push({ level: 'error', file: entry.file, message });
  if (entry.parseError) {
    fileError(entry.parseError);
    return [];
  }
  if (!Array.isArray(entry.data)) {
    fileError('le fichier doit contenir une liste de questions : [ { … }, { … } ]');
    return [];
  }

  const valid = [];
  entry.data.forEach((raw, index) => {
    const id = raw && typeof raw.id === 'string' ? raw.id.trim() : '';
    const label = id ? `question « ${id} »` : `question n° ${index + 1}`;
    let failed = false;
    const error = (message) => {
      failed = true;
      problems.push({ level: 'error', file: entry.file, id: id || null, message: `${label} : ${message}` });
    };
    const warn = (message) =>
      problems.push({ level: 'warning', file: entry.file, id: id || null, message: `${label} : ${message}` });

    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      error('ce n’est pas un objet { "id": …, "chapter": …, … }');
      return;
    }
    for (const key of Object.keys(raw)) {
      if (!QUESTION_FIELDS.includes(key)) warn(`champ « ${key} » inconnu, il est ignoré`);
    }

    if (!id) {
      error('champ « id » manquant ou vide');
    } else if (!QUESTION_ID.test(id)) {
      error('« id » invalide : minuscules, chiffres, points et tirets seulement (ex. mpsi.maths.suites-reelles-q01)');
    } else if (seenIds.has(id)) {
      error(`l’id est déjà pris par une question de ${seenIds.get(id)} : chaque question doit avoir un id unique`);
    } else {
      seenIds.set(id, entry.file);
    }

    if (!isFilled(raw.chapter)) {
      error('champ « chapter » manquant ou vide');
    } else if (!chapters.includes(raw.chapter)) {
      error(unknownChapterMessage(raw.chapter, chapters));
    } else if (raw.chapter !== entry.name) {
      warn(`elle est dans ${entry.file} mais son chapitre est « ${raw.chapter} » : range-la dans ${path.join(QUESTIONS_DIR, `${raw.chapter}.json`)}`);
    }

    const isQcm = raw.type === 'qcm';
    if (raw.type !== 'qcm' && raw.type !== 'cours') {
      error(`« type » doit valoir "qcm" ou "cours"${raw.type === undefined ? '' : ` (trouvé : ${JSON.stringify(raw.type)})`}`);
    }
    if (!isFilled(raw.enonce)) error('champ « enonce » manquant ou vide');
    if (!isFilled(raw.explication)) error('champ « explication » manquant ou vide');
    if (!Number.isInteger(raw.difficulte) || raw.difficulte < 1 || raw.difficulte > 5) {
      error('« difficulte » doit être un entier de 1 (facile) à 5 (difficile)');
    }

    let choices = [];
    if (isQcm) {
      if (!Array.isArray(raw.choices) || raw.choices.length < 2) {
        error('un QCM a besoin de « choices » : une liste d’au moins 2 réponses');
      } else {
        const wellFormed = raw.choices.every(
          (choice) =>
            choice && typeof choice === 'object' && isFilled(choice.texte) && typeof choice.correct === 'boolean',
        );
        if (!wellFormed) {
          error('chaque réponse de « choices » doit être de la forme { "texte": "…", "correct": true ou false }');
        } else {
          choices = raw.choices;
          const right = choices.filter((choice) => choice.correct).length;
          if (right !== 1) {
            error(`${right} réponse${right > 1 ? 's' : ''} marquée${right > 1 ? 's' : ''} "correct": true : il en faut exactement une`);
          }
          if (choices.length !== 4) warn(`${choices.length} réponses au lieu de 4`);
          for (const choice of choices) {
            const place = String(choice.texte).match(POSITIONAL);
            if (place) {
              warn(
                `la réponse « ${choice.texte} » désigne une autre réponse par sa place (« ${place[0]} ») : ` +
                  'les réponses sont mélangées dans l’app, reformule-la',
              );
            }
            for (const key of Object.keys(choice)) {
              if (!CHOICE_FIELDS.includes(key)) warn(`champ « ${key} » inconnu dans une réponse, il est ignoré`);
            }
          }
        }
      }
    } else if (raw.type === 'cours') {
      if (!isFilled(raw.reponse)) error('une question de cours a besoin de « reponse » : la réponse attendue');
    }

    const licence = checkLicence(raw.licence);
    if (!licence.ok) error(licence.message);
    if (!isFilled(raw.source)) {
      error('champ « source » manquant ou vide');
    } else if (/annales?\b|sujets? de concours/i.test(raw.source)) {
      error(`source « ${raw.source} » refusée : les sujets de concours (annales) ne peuvent pas être republiés`);
    }

    if (typeof raw.verified !== 'boolean') {
      error('champ « verified » manquant : il vaut true (vérifiée) ou false (brouillon)');
    } else if (raw.verified) {
      if (!isFilled(raw.verified_by)) error('verified: true sans « verified_by » : passe par npm run content:verify');
      if (!isFilled(raw.verified_at)) error('verified: true sans « verified_at » : passe par npm run content:verify');
    }
    if (isFilled(raw.verified_at) && !isRealDate(raw.verified_at)) {
      error(`date « ${raw.verified_at} » invalide : format AAAA-MM-JJ (ex. 2026-12-20)`);
    }

    // LaTeX and Markdown to HTML, now: a typo in a formula fails here, with the question's id.
    const render = (field, text) => {
      if (!isFilled(text)) return null;
      try {
        return htmlOrNull(text);
      } catch (cause) {
        error(`formule LaTeX invalide dans « ${field} » : ${latexError(cause)}`);
        return null;
      }
    };
    const enonceHtml = render('enonce', raw.enonce);
    const explicationHtml = render('explication', raw.explication);
    const answers = isQcm
      ? choices.map((choice, position) => ({
          texte: choice.texte,
          correct: choice.correct,
          ...(isFilled(choice.error_type) ? { error_type: choice.error_type.trim() } : {}),
          html: render(`choices[${position}]`, choice.texte),
        }))
      : [{ texte: raw.reponse, correct: true, html: render('reponse', raw.reponse) }];

    if (failed) return;
    valid.push({
      id,
      chapter_id: raw.chapter,
      type: raw.type,
      enonce: raw.enonce,
      ...(enonceHtml ? { enonceHtml } : {}),
      choices: answers.map(({ html, ...choice }) => (html ? { ...choice, html } : choice)),
      explication: raw.explication,
      ...(explicationHtml ? { explicationHtml } : {}),
      difficulte: raw.difficulte,
      statut: raw.verified ? 'valide' : 'a_valider',
      source: raw.source.trim(),
      licence: raw.licence.trim(),
      verified: raw.verified,
      verifiedBy: raw.verified ? raw.verified_by.trim() : null,
      verifiedAt: raw.verified ? raw.verified_at : null,
    });
  });
  return valid;
}

/**
 * Checks every entry. Returns { problems, items, questions }: problems are { level: 'error' |
 * 'warning', file, message, id? } in French; items (fiches, animations) and questions are the
 * entries with no error, ready for the index.
 */
function validate(entries, chapters) {
  const problems = [];
  const items = [];
  const questions = [];
  const seen = new Map();
  const seenIds = new Map();

  for (const entry of entries) {
    const errors = [];
    const error = (message, file = entry.file) => {
      errors.push(message);
      problems.push({ level: 'error', file, message });
    };
    const warn = (message, file = entry.file) => problems.push({ level: 'warning', file, message });

    if (entry.kind === 'other') {
      warn(
        'fichier ignoré : seuls les .md (fiches), les .html + .meta.json (animations) et les .json (questions) sont lus',
      );
      continue;
    }

    if (entry.kind === 'questions') {
      questions.push(...validateQuestions(entry, chapters, seenIds, problems));
      continue;
    }

    if (!SLUG.test(entry.slug)) {
      error(
        `nom de fichier « ${entry.slug} » invalide : minuscules, chiffres et tirets seulement (ex. module-complexe)`,
      );
    }
    if (seen.has(entry.slug)) {
      error(`le nom « ${entry.slug} » est déjà pris par ${seen.get(entry.slug)} : chaque fiche et chaque animation doit avoir un nom unique`);
    } else {
      seen.set(entry.slug, entry.file);
    }

    if (entry.kind === 'animation') {
      if (entry.html === null) error(`fichier ${entry.htmlFile} manquant (la page de l’animation)`, entry.metaFile);
      if (!entry.hasMeta) error(`fichier ${entry.metaFile} manquant (l’en-tête de l’animation)`, entry.htmlFile);
    }

    const fileOfData = entry.kind === 'animation' ? entry.metaFile : entry.file;
    if (entry.parseError) error(entry.parseError, fileOfData);

    const data = entry.data;
    if (data) {
      const known = entry.kind === 'animation' ? ANIMATION_FIELDS : FIELDS;
      for (const key of Object.keys(data)) {
        if (!known.includes(key)) warn(`champ « ${key} » inconnu, il est ignoré`, fileOfData);
      }
      for (const key of ['title', 'chapter', 'source', 'author']) {
        if (!isFilled(data[key])) error(`champ « ${key} » manquant ou vide`, fileOfData);
      }
      // A fresh draft (content:new) has no summary yet: it still shows up, as a draft, so it
      // can be looked at in the app. It must be written before the item is marked as verified.
      if (!isFilled(data.summary)) {
        if (data.verified === true) {
          error('champ « summary » vide : écris le résumé avant de passer verified: true', fileOfData);
        } else {
          warn('résumé (« summary ») vide : à écrire avant de passer verified: true', fileOfData);
        }
      }

      if (isFilled(data.chapter) && !chapters.includes(data.chapter)) {
        error(unknownChapterMessage(data.chapter, chapters), fileOfData);
      }

      const licence = checkLicence(data.licence);
      if (!licence.ok) error(licence.message, fileOfData);

      if (isFilled(data.source) && /annales?\b|sujets? de concours/i.test(data.source)) {
        error(
          `source « ${data.source} » refusée : les sujets de concours (annales) ne peuvent pas être republiés`,
          fileOfData,
        );
      }

      if (typeof data.verified !== 'boolean') {
        error('champ « verified » manquant : il vaut true (vérifié) ou false (brouillon)', fileOfData);
      } else if (data.verified) {
        if (!isFilled(data.verified_by)) {
          error('verified: true sans « verified_by » : écris qui a vérifié (ex. verified_by: Léo)', fileOfData);
        }
        if (!isFilled(data.verified_at)) {
          error('verified: true sans « verified_at » : écris la date de vérification (ex. verified_at: 2026-12-20)', fileOfData);
        }
      }
      if (isFilled(data.verified_at) && !isRealDate(data.verified_at)) {
        error(`date « ${data.verified_at} » invalide : format AAAA-MM-JJ (ex. 2026-12-20)`, fileOfData);
      }

      if (entry.kind === 'animation' && data.aspect !== undefined && data.aspect !== null && data.aspect !== '') {
        if (typeof data.aspect !== 'string' || parseAspect(data.aspect) === null) {
          error(`aspect « ${data.aspect} » invalide : largeur:hauteur, ex. "16:9" ou "4:3"`, fileOfData);
        }
      }
    }

    let html = null;
    if (entry.kind === 'fiche' && data) {
      if (entry.body.trim() === '') error('la fiche est vide : écris le contenu sous l’en-tête');
      try {
        html = renderFiche(entry.body);
      } catch (cause) {
        error(`formule LaTeX invalide : ${latexError(cause)}`);
      }
    }

    if (entry.kind === 'animation' && entry.html !== null) {
      for (const host of externalHosts(entry.html)) {
        warn(
          `adresse externe « ${host} » : seuls ${ALLOWED_HOSTS.join(' et ')} sont autorisés, elle sera bloquée dans l’app`,
          entry.htmlFile,
        );
      }
      for (const issue of sandboxIssues(entry.html)) {
        warn(`l’animation utilise ${issue} : à retirer`, entry.htmlFile);
      }
    }

    if (errors.length === 0 && data) {
      const kind = checkLicence(data.licence).kind;
      const base = {
        kind: entry.kind,
        slug: entry.slug,
        title: data.title.trim(),
        chapter: data.chapter,
        summary: isFilled(data.summary) ? data.summary.trim() : '',
        source: data.source.trim(),
        licence: data.licence.trim(),
        licenceKind: kind,
        author: data.author.trim(),
        verified: data.verified,
        verifiedBy: data.verified && isFilled(data.verified_by) ? data.verified_by.trim() : null,
        verifiedAt: data.verified && isFilled(data.verified_at) ? data.verified_at : null,
      };
      items.push(
        entry.kind === 'fiche'
          ? { ...base, html }
          : { ...base, aspect: isFilled(data.aspect) ? parseAspect(data.aspect) : null, page: entry.html },
      );
    }
  }

  return { problems, items, questions };
}

/** Reads and checks content/: the catalogue first, then every item and question against it. */
function check(root = ROOT) {
  const { catalog, problems: catalogProblems } = readCatalog(root);
  const chapters = catalog.chapters.map((chapter) => chapter.id);
  const { problems, items, questions } = validate(loadEntries(root), chapters);
  // Questions in programme order (matière, then chapter), as a new user will meet them.
  const rank = new Map(
    catalog.chapters
      .map((chapter) => ({
        id: chapter.id,
        matiere: catalog.matieres.findIndex((matiere) => matiere.id === chapter.matiere),
        order: chapter.order,
      }))
      .sort((a, b) => a.matiere - b.matiere || a.order - b.order)
      .map((chapter, index) => [chapter.id, index]),
  );
  const ordered = questions
    .map((question, index) => ({ question, index }))
    .sort((a, b) => rank.get(a.question.chapter_id) - rank.get(b.question.chapter_id) || a.index - b.index)
    .map(({ question }) => question);
  return { problems: [...catalogProblems, ...problems], items, questions: ordered, catalog };
}

// ------------------------------------------------------------------------------------------
// Building
// ------------------------------------------------------------------------------------------

/**
 * The items that go into a build. Production: verified items only, so a draft never ships,
 * not even in the bundle. Development: drafts too (the app shows them with a "Brouillon" badge).
 */
function itemsForBuild(items, { production }) {
  return production ? items.filter((item) => item.verified) : items;
}

function indexSource(items, questions, katexStyles) {
  const entries = items.map((item) => {
    const { page, ...rest } = item;
    void page;
    return rest;
  });
  return [
    '// Généré par `npm run content:build` à partir de content/. Ne pas modifier à la main.',
    "import type { LibraryItem, MathFont } from '../lib/library';",
    "import type { Question } from '../lib/types';",
    '',
    `export const LIBRARY: LibraryItem[] = ${JSON.stringify(entries, null, 2)};`,
    '',
    '/** From content/questions/, statements and answers pre-rendered (LaTeX to HTML). */',
    `export const QUESTIONS: Question[] = ${JSON.stringify(questions, null, 2)};`,
    '',
    '/** KaTeX layout rules (katex.min.css without its @font-face rules). */',
    `export const KATEX_CSS: string = ${JSON.stringify(katexStyles.css)};`,
    '',
    '/** KaTeX font faces; the files are in public/katex/fonts/. */',
    `export const KATEX_FONTS: MathFont[] = ${JSON.stringify(katexStyles.fonts, null, 2)};`,
    '',
  ].join('\n');
}

/**
 * Writes the index and the animation pages. Items with an error are left out (content:check
 * says why). Returns { items, problems }.
 */
function build({ root = ROOT, production = false } = {}) {
  const { items, questions, problems } = check(root);
  const included = itemsForBuild(items, { production });
  // verified is per question: in production an unverified question is not even in the bundle.
  const includedQuestions = itemsForBuild(questions, { production });

  const katexStyles = katexAssets();
  fs.mkdirSync(path.dirname(path.join(root, INDEX_FILE)), { recursive: true });
  fs.writeFileSync(
    path.join(root, INDEX_FILE),
    indexSource(included, includedQuestions, katexStyles),
  );

  // KaTeX fonts, served by the app itself (no CDN): fiches keep their maths offline.
  const fontsDir = path.join(root, KATEX_PUBLIC_DIR, 'fonts');
  fs.rmSync(path.join(root, KATEX_PUBLIC_DIR), { recursive: true, force: true });
  fs.mkdirSync(fontsDir, { recursive: true });
  for (const font of katexStyles.fonts) {
    fs.copyFileSync(path.join(KATEX_DIST, 'fonts', font.file), path.join(fontsDir, font.file));
  }

  const publicDir = path.join(root, PUBLIC_DIR);
  fs.rmSync(publicDir, { recursive: true, force: true });
  const animations = included.filter((item) => item.kind === 'animation');
  if (animations.length > 0) {
    fs.mkdirSync(path.join(publicDir, 'animations'), { recursive: true });
    for (const item of animations) {
      fs.writeFileSync(
        path.join(publicDir, 'animations', `${item.slug}.html`),
        withSecurityPolicy(item.page),
      );
    }
  }
  return { items: included, questions: includedQuestions, problems };
}

// ------------------------------------------------------------------------------------------
// New item templates
// ------------------------------------------------------------------------------------------

function slugify(title) {
  return title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function ficheTemplate(title, chapters) {
  return `---
title: ${JSON.stringify(title)}
# Un identifiant de chapitre de content/catalog.json (ex. mpsi.maths.nombres-complexes)
chapter: ${chapters[0] ?? ''}
summary: ""
source: "Écrit par Léo"
# own, CC0, CC-BY, CC-BY-SA ou Licence Ouverte (voir CONTENT.md)
licence: own
author: "Léo"
# Passe à true seulement après avoir tout relu, avec ton prénom et la date.
verified: false
verified_by: ""
verified_at: ""
---

Écris la fiche ici. Les formules entre $ : $z = a + ib$, et centrées entre $$ :

$$|z| = \\sqrt{a^2 + b^2}$$
`;
}

function animationMeta(title, chapters) {
  return `${JSON.stringify(
    {
      title,
      chapter: chapters[0] ?? '',
      summary: '',
      source: 'Faite avec Claude par Léo',
      licence: 'own',
      author: 'Léo',
      verified: false,
      verified_by: '',
      verified_at: '',
      aspect: '16:9',
    },
    null,
    2,
  )}\n`;
}

const ANIMATION_PLACEHOLDER = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>À remplacer</title>
</head>
<body>
<p>Remplace tout ce fichier par le code HTML de l’animation.</p>
</body>
</html>
`;

/**
 * Creates a template. Returns the created files (relative paths). Throws (in French) if the
 * kind is unknown, the title is empty or the name is already taken.
 */
function createItem(kind, title, root = ROOT) {
  if (kind !== 'fiche' && kind !== 'animation') {
    throw new Error('Type inconnu : écris « fiche » ou « animation ».');
  }
  if (typeof title !== 'string' || title.trim() === '') {
    throw new Error('Il manque le titre, entre guillemets : npm run content:new -- fiche "Mon titre"');
  }
  const slug = slugify(title);
  if (slug === '') throw new Error('Ce titre ne donne pas de nom de fichier : ajoute des lettres.');
  const taken = loadEntries(root).some((entry) => entry.slug === slug);
  if (taken) throw new Error(`Le nom « ${slug} » est déjà pris : choisis un autre titre.`);

  const chapters = readChapters(root);
  if (kind === 'fiche') {
    const file = path.join(FICHES_DIR, `${slug}.md`);
    fs.mkdirSync(path.join(root, FICHES_DIR), { recursive: true });
    fs.writeFileSync(path.join(root, file), ficheTemplate(title.trim(), chapters));
    return [file];
  }
  const html = path.join(ANIMATIONS_DIR, `${slug}.html`);
  const meta = path.join(ANIMATIONS_DIR, `${slug}.meta.json`);
  fs.mkdirSync(path.join(root, ANIMATIONS_DIR), { recursive: true });
  fs.writeFileSync(path.join(root, html), ANIMATION_PLACEHOLDER);
  fs.writeFileSync(path.join(root, meta), animationMeta(title.trim(), chapters));
  return [html, meta];
}

module.exports = {
  ANIMATIONS_DIR,
  FICHES_DIR,
  QUESTIONS_DIR,
  ROOT,
  isFilled,
  sandboxIssues,
  unknownChapterMessage,
  ALLOWED_HOSTS,
  CONTENT_SECURITY_POLICY,
  build,
  check,
  checkLicence,
  createItem,
  externalHosts,
  itemsForBuild,
  katexAssets,
  loadEntries,
  needsAttribution,
  parseFrontMatter,
  readCatalog,
  readChapters,
  renderFiche,
  renderText,
  slugify,
  suggestChapter,
  validate,
  withSecurityPolicy,
};
