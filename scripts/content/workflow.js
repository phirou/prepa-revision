// From a draft to the app: import, verify, status.
//
//   importDrafts   copies what is in _brouillons/ into content/, as drafts (verified: false)
//   verify         marks one fiche, animation or question (or a whole chapter) as verified
//   status         counts, per matière and chapter, what is verified and what is still a draft
//
// Nothing here ever writes into _brouillons/, and nothing here commits: Léo reads, verifies and
// commits himself. See CONTENT.md for the workflow.
const fs = require('node:fs');
const path = require('node:path');

const content = require('./lib');

const { ANIMATIONS_DIR, FICHES_DIR, QUESTIONS_DIR, ROOT, isFilled } = content;

const DRAFTS_DIR = '_brouillons';
/** A file name that is safe to write in content/questions/ (no slash, no space). */
const SAFE_NAME = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const CHAPTER_ID = /^[a-z0-9]+\.[a-z0-9]+\.[a-z0-9]+(?:-[a-z0-9]+)*$/;

function plural(count, word) {
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}

function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function readIfExists(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}

function parseJson(text) {
  try {
    return { data: JSON.parse(text) };
  } catch (error) {
    return { error: `JSON invalide (${error.message})` };
  }
}

// ------------------------------------------------------------------------------------------
// The header of a fiche, edited line by line (the rest of the file is left as it is)
// ------------------------------------------------------------------------------------------

function headerValue(value) {
  if (typeof value === 'boolean') return String(value);
  return /^[A-Za-z0-9_-]+$/.test(value) ? value : JSON.stringify(value);
}

/** Sets `fields` in the "--- … ---" header of a fiche. Missing keys are added at its end. */
function setHeader(text, fields) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r\n|\n/);
  let end = lines.findIndex((line, index) => index > 0 && line.startsWith('---'));
  if (end === -1) throw new Error('l’en-tête n’est pas fermé par une ligne « --- »');
  for (const [key, value] of Object.entries(fields)) {
    const line = `${key}: ${headerValue(value)}`;
    const at = lines.findIndex(
      (candidate, index) => index > 0 && index < end && new RegExp(`^${key}\\s*:`).test(candidate),
    );
    if (at === -1) {
      lines.splice(end, 0, line);
      end += 1;
    } else {
      lines[at] = line;
    }
  }
  return lines.join(eol);
}

// ------------------------------------------------------------------------------------------
// content:import
// ------------------------------------------------------------------------------------------

/** Every file under `dir`, any depth. Hidden files, links and node_modules are left alone. */
function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.isFile()) files.push(full);
  }
  return files.sort();
}

/** "mpsi.maths.series-numeriques-riemann" gives "mpsi-maths-series-numeriques-riemann". */
function slugOf(name) {
  return content.slugify(name);
}

function questionList(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && Array.isArray(data.questions)) return data.questions;
  return null;
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Copies the drafts of `from` (default: _brouillons/) into content/, as drafts.
 *
 * What a file is comes from its type, not from its folder:
 *   x.md with a "---" header        a fiche       -> content/fiches/<slug>.md
 *   x.html + x.meta.json            an animation  -> content/animations/<slug>.html + .meta.json
 *   any other x.json                questions     -> content/questions/<chapter-id>.json
 * <slug> is the file name in lowercase with dashes (dots are not allowed in a slug).
 *
 * Every imported item is a draft: verified is forced to false, whatever the draft says. A file
 * of content/ that holds something verified is never overwritten: it is reported as a conflict.
 * Nothing is checked here beyond "can it be read": content:check does that, right after.
 *
 * Returns { imported, unchanged, skipped, conflicts, errors, reset }, paths relative to `root`
 * (or to `from` for the drafts).
 */
function importDrafts({ root = ROOT, from = path.join(root, DRAFTS_DIR) } = {}) {
  const report = { imported: [], unchanged: [], skipped: [], conflicts: [], errors: [], reset: 0 };
  if (!fs.existsSync(from) || !fs.statSync(from).isDirectory()) {
    throw new Error(`Le dossier ${path.relative(root, from) || from} n’existe pas : rien à importer.`);
  }

  const files = walk(from);
  const label = (file) => path.join(path.basename(from), path.relative(from, file));
  const taken = new Map();
  /** One destination per draft: the second draft that wants the same place is an error. */
  const claim = (destination, file) => {
    if (taken.has(destination)) {
      report.errors.push({
        from: label(file),
        message: `va au même endroit que ${taken.get(destination)} (${destination}) : garde un seul des deux`,
      });
      return false;
    }
    taken.set(destination, label(file));
    return true;
  };
  /** Writes `outputs` ({ relative path: text }) unless nothing changed. */
  const write = (kind, file, outputs, extra = {}) => {
    const targets = Object.keys(outputs);
    const before = targets.map((target) => readIfExists(path.join(root, target)));
    if (targets.every((target, index) => before[index] === outputs[target])) {
      report.unchanged.push({ kind, from: label(file), to: targets });
      return;
    }
    for (const target of targets) {
      fs.mkdirSync(path.dirname(path.join(root, target)), { recursive: true });
      fs.writeFileSync(path.join(root, target), outputs[target]);
    }
    report.imported.push({
      kind,
      from: label(file),
      to: targets,
      state: before.every((text) => text === null) ? 'new' : 'updated',
      ...extra,
    });
  };

  const lower = (file) => path.basename(file).toLowerCase();
  const metas = new Map(
    files
      .filter((file) => lower(file).endsWith('.meta.json'))
      .map((file) => [file.slice(0, -'.meta.json'.length), file]),
  );
  const pages = new Set();

  for (const file of files) {
    const name = lower(file);

    // ---- an animation: the page and its header, side by side
    if (name.endsWith('.html')) {
      const base = file.slice(0, -'.html'.length);
      pages.add(base);
      const metaFile = metas.get(base);
      if (!metaFile) {
        report.errors.push({
          from: label(file),
          message: `il manque ${path.basename(base)}.meta.json à côté (l’en-tête de l’animation)`,
        });
        continue;
      }
      const parsed = parseJson(fs.readFileSync(metaFile, 'utf8'));
      if (parsed.error || !isObject(parsed.data)) {
        report.errors.push({
          from: label(metaFile),
          message: parsed.error ?? 'le fichier doit contenir un objet JSON { … }',
        });
        continue;
      }
      const slug = slugOf(path.basename(base));
      if (slug === '') {
        report.errors.push({ from: label(file), message: 'nom de fichier sans lettre ni chiffre' });
        continue;
      }
      const htmlTarget = path.join(ANIMATIONS_DIR, `${slug}.html`);
      const metaTarget = path.join(ANIMATIONS_DIR, `${slug}.meta.json`);
      if (!claim(htmlTarget, file)) continue;

      const existing = readIfExists(path.join(root, metaTarget));
      const current = existing === null ? null : parseJson(existing).data;
      if (isObject(current) && current.verified === true) {
        report.conflicts.push({
          from: label(file),
          to: htmlTarget,
          reason: 'cette animation est déjà vérifiée dans content/ : elle n’est pas remplacée',
        });
        continue;
      }
      if (parsed.data.verified === true) report.reset += 1;
      write('animation', file, {
        [htmlTarget]: fs.readFileSync(file, 'utf8'),
        [metaTarget]: json({ ...parsed.data, verified: false, verified_by: '', verified_at: '' }),
      });
      continue;
    }
    if (name.endsWith('.meta.json')) continue; // handled with its page, or reported below

    // ---- questions
    if (name.endsWith('.json')) {
      const parsed = parseJson(fs.readFileSync(file, 'utf8'));
      if (parsed.error) {
        report.errors.push({ from: label(file), message: parsed.error });
        continue;
      }
      const list = questionList(parsed.data);
      if (list === null || list.length === 0 || !list.every(isObject)) {
        report.errors.push({
          from: label(file),
          message: 'ce n’est pas une liste de questions : [ { "id": …, "chapter": … }, … ]',
        });
        continue;
      }
      // The file is named after the chapter its questions give, when they all agree on a
      // well-formed one; otherwise after the draft. Whether that chapter exists is not decided
      // here: content:check says so, with a "tu voulais dire … ?".
      const chapters = [...new Set(list.map((question) => question.chapter))];
      const base = name.slice(0, -'.json'.length);
      const chapter =
        chapters.length === 1 && typeof chapters[0] === 'string' && CHAPTER_ID.test(chapters[0])
          ? chapters[0]
          : base;
      if (!SAFE_NAME.test(chapter)) {
        report.errors.push({
          from: label(file),
          message: 'renomme le fichier comme son chapitre (ex. mpsi.maths.series-numeriques.json)',
        });
        continue;
      }
      const target = path.join(QUESTIONS_DIR, `${chapter}.json`);
      if (!claim(target, file)) continue;

      const existing = readIfExists(path.join(root, target));
      const current = existing === null ? null : questionList(parseJson(existing).data);
      const verified = (current ?? []).filter((question) => isObject(question) && question.verified === true);
      if (verified.length > 0) {
        const known = new Set(current.map((question) => question && question.id));
        const added = list.map((question) => question.id).filter((id) => !known.has(id));
        report.conflicts.push({
          from: label(file),
          to: target,
          reason:
            `ce fichier a déjà ${plural(verified.length, 'question')} vérifiée${verified.length > 1 ? 's' : ''} : il n’est pas remplacé` +
            (added.length > 0
              ? `. Le brouillon a ${plural(added.length, 'question')} en plus (${added.join(', ')}) : ajoute-${added.length > 1 ? 'les' : 'la'} à la main dans ${target}`
              : ''),
        });
        continue;
      }
      report.reset += list.filter((question) => question.verified === true).length;
      const drafts = list.map((question) => {
        const { verified_by: by, verified_at: at, ...rest } = question;
        void by;
        void at;
        return { ...rest, verified: false };
      });
      write('questions', file, { [target]: json(drafts) }, { count: drafts.length });
      continue;
    }

    // ---- a fiche
    if (name.endsWith('.md')) {
      const text = fs.readFileSync(file, 'utf8');
      if (!/^﻿?---\r?\n/.test(text)) {
        report.skipped.push({
          from: label(file),
          reason: 'pas d’en-tête « --- » : ce n’est pas une fiche (notes, check-list…)',
        });
        continue;
      }
      const parsed = content.parseFrontMatter(text);
      if (parsed.error) {
        report.errors.push({ from: label(file), message: parsed.error });
        continue;
      }
      const slug = slugOf(name.slice(0, -'.md'.length));
      if (slug === '') {
        report.errors.push({ from: label(file), message: 'nom de fichier sans lettre ni chiffre' });
        continue;
      }
      const target = path.join(FICHES_DIR, `${slug}.md`);
      if (!claim(target, file)) continue;

      const existing = readIfExists(path.join(root, target));
      const current = existing === null ? null : content.parseFrontMatter(existing).data;
      if (current && current.verified === true) {
        report.conflicts.push({
          from: label(file),
          to: target,
          reason: 'cette fiche est déjà vérifiée dans content/ : elle n’est pas remplacée',
        });
        continue;
      }
      if (parsed.data.verified === true) report.reset += 1;
      write('fiche', file, {
        [target]: setHeader(text, { verified: false, verified_by: '', verified_at: '' }),
      });
      continue;
    }

    report.skipped.push({
      from: label(file),
      reason: name.endsWith('.zip')
        ? 'archive : elle n’est pas ouverte (décompresse-la si un fichier manque)'
        : 'type de fichier non pris en charge (seuls .md, .html + .meta.json et .json sont lus)',
    });
  }

  for (const [base, metaFile] of metas) {
    if (!pages.has(base)) {
      report.errors.push({
        from: label(metaFile),
        message: `il manque ${path.basename(base)}.html à côté (la page de l’animation)`,
      });
    }
  }
  return report;
}

// ------------------------------------------------------------------------------------------
// content:verify
// ------------------------------------------------------------------------------------------

/** Today on this computer, as YYYY-MM-DD (not UTC: at 00:30 in Paris it is already tomorrow). */
function localDate(now = new Date()) {
  const two = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

const KIND_LABEL = { question: 'question', fiche: 'fiche', animation: 'animation' };

/** Everything that can be verified, valid or not: { kind, id, file, chapter, verified }. */
function findAll(root) {
  const found = [];
  for (const entry of content.loadEntries(root)) {
    if (entry.kind === 'questions' && Array.isArray(entry.data)) {
      for (const question of entry.data) {
        if (!isObject(question) || typeof question.id !== 'string') continue;
        found.push({
          kind: 'question',
          id: question.id.trim(),
          file: entry.file,
          chapter: question.chapter,
          verified: question.verified === true,
        });
      }
    } else if (entry.kind === 'fiche' || entry.kind === 'animation') {
      // Listed even when its header cannot be read: verify then says what is wrong with it.
      found.push({
        kind: entry.kind,
        id: entry.slug,
        file: entry.kind === 'animation' ? entry.metaFile : entry.file,
        chapter: entry.data ? entry.data.chapter : undefined,
        verified: Boolean(entry.data) && entry.data.verified === true,
      });
    }
  }
  return found;
}

/** Why a target cannot be verified yet (French), or [] when it can. */
function blockers(target, checked) {
  const valid =
    target.kind === 'question'
      ? checked.questions.find((question) => question.id === target.id)
      : checked.items.find((item) => item.kind === target.kind && item.slug === target.id);
  if (!valid) {
    const reasons = checked.problems
      .filter(
        (problem) =>
          problem.level === 'error' &&
          (target.kind === 'question'
            ? problem.file === target.file && problem.id === target.id
            : problem.file.startsWith(target.file.replace(/\.(?:meta\.json|md)$/, '.'))),
      )
      .map((problem) => problem.message);
    return reasons.length > 0 ? reasons : ['le contenu a une erreur : lance npm run content:check'];
  }
  if (target.kind !== 'question' && valid.summary === '') {
    return ['le résumé (« summary ») est vide : écris-le d’abord'];
  }
  return [];
}

function mark(root, target, by, date) {
  const file = path.join(root, target.file);
  const text = fs.readFileSync(file, 'utf8');
  if (target.kind === 'fiche') {
    fs.writeFileSync(file, setHeader(text, { verified: true, verified_by: by, verified_at: date }));
    return;
  }
  const data = JSON.parse(text);
  if (target.kind === 'animation') {
    fs.writeFileSync(file, json({ ...data, verified: true, verified_by: by, verified_at: date }));
    return;
  }
  const updated = data.map((question) =>
    isObject(question) && typeof question.id === 'string' && question.id.trim() === target.id
      ? { ...question, verified: true, verified_by: by, verified_at: date }
      : question,
  );
  fs.writeFileSync(file, json(updated));
}

/**
 * Marks as verified (verified: true, verified_by, verified_at = today, local date):
 *   { target }    one question (its id), one fiche or one animation (its slug)
 *   { chapter }   everything of a chapter, after `confirm` said yes. `confirm` receives
 *                 { chapter, targets, leftOut } and resolves to true or false.
 * Only what passes content:check can be verified. Never guesses: an unknown name is an error,
 * with the closest names when there are some.
 *
 * Resolves to { done, already, leftOut, cancelled, by, date }. Throws (in French) when there is
 * nothing it can do.
 */
async function verify({ root = ROOT, target, chapter, by = 'Léo', now = new Date(), confirm } = {}) {
  if (!isFilled(by)) throw new Error('Il manque le prénom après --by (ex. --by Léo).');
  const signature = by.trim();
  const date = localDate(now);
  const checked = content.check(root);
  const all = findAll(root);
  const result = { done: [], already: [], leftOut: [], cancelled: false, by: signature, date };

  if (isFilled(chapter)) {
    const known = checked.catalog.chapters.map((entry) => entry.id);
    if (!known.includes(chapter)) {
      const twin = content.suggestChapter(chapter, known);
      throw new Error(
        `Chapitre « ${chapter} » inconnu.${twin ? ` Tu voulais dire « ${twin} » ?` : ' La liste des chapitres est dans content/catalog.json.'}`,
      );
    }
    const mine = all.filter((entry) => entry.chapter === chapter);
    const targets = [];
    for (const entry of mine) {
      if (entry.verified) {
        result.already.push(entry);
        continue;
      }
      const reasons = blockers(entry, checked);
      if (reasons.length > 0) result.leftOut.push({ ...entry, reasons });
      else targets.push(entry);
    }
    if (targets.length === 0) return result;
    const agreed = confirm ? await confirm({ chapter, targets, leftOut: result.leftOut }) : false;
    if (!agreed) {
      result.cancelled = true;
      return result;
    }
    for (const entry of targets) mark(root, entry, signature, date);
    result.done = targets;
    return result;
  }

  if (!isFilled(target)) {
    throw new Error(
      'Dis quoi vérifier : npm run content:verify -- <id de question ou nom de fiche/animation>, ou --chapter <id de chapitre>.',
    );
  }
  const matches = all.filter((entry) => entry.id === target);
  if (matches.length > 1) {
    throw new Error(
      `« ${target} » désigne plusieurs choses (${matches.map((entry) => `${KIND_LABEL[entry.kind]} dans ${entry.file}`).join(', ')}) : renomme l’une des deux.`,
    );
  }
  if (matches.length === 0) {
    if (checked.catalog.chapters.some((entry) => entry.id === target)) {
      throw new Error(
        `« ${target} » est un chapitre. Pour tout vérifier d’un coup : npm run content:verify -- --chapter ${target}`,
      );
    }
    const slug = content.slugify(target);
    const near = all.filter(
      (entry) => entry.id === slug || entry.id.startsWith(`${target}-`) || entry.id.startsWith(`${slug}-`),
    );
    throw new Error(
      `Rien ne s’appelle « ${target} » dans content/.` +
        (near.length > 0
          ? ` Tu voulais dire ${near
              .slice(0, 5)
              .map((entry) => `« ${entry.id} » (${KIND_LABEL[entry.kind]})`)
              .join(' ou ')} ?`
          : ' Les noms sont affichés dans l’écran Relecture et par npm run content:status.'),
    );
  }

  const [entry] = matches;
  if (entry.verified) {
    result.already.push(entry);
    return result;
  }
  const reasons = blockers(entry, checked);
  if (reasons.length > 0) {
    throw new Error(
      `La ${KIND_LABEL[entry.kind]} « ${entry.id} » ne peut pas être vérifiée pour l’instant :\n${reasons.map((reason) => `  ✗ ${reason}`).join('\n')}`,
    );
  }
  mark(root, entry, signature, date);
  result.done = [entry];
  return result;
}

// ------------------------------------------------------------------------------------------
// content:status
// ------------------------------------------------------------------------------------------

function tally() {
  return { verified: 0, draft: 0 };
}

/**
 * Counts what passes content:check, per matière and chapter:
 * { matieres: [{ id, label, chapters: [{ id, title, fiches, animations, questions }], empty,
 *   totals }], errors } where each count is { verified, draft }. Only chapters that have
 * something are listed; `empty` is how many have nothing yet.
 */
function status(root = ROOT) {
  const { items, questions, catalog, problems } = content.check(root);
  const rows = new Map(
    catalog.chapters.map((chapter) => [
      chapter.id,
      { id: chapter.id, title: chapter.title, fiches: tally(), animations: tally(), questions: tally() },
    ]),
  );
  const count = (chapter, group, verified) => {
    const row = rows.get(chapter);
    if (row) row[group][verified ? 'verified' : 'draft'] += 1;
  };
  for (const item of items) {
    count(item.chapter, item.kind === 'fiche' ? 'fiches' : 'animations', item.verified);
  }
  for (const question of questions) count(question.chapter_id, 'questions', question.verified);

  const size = (cell) => cell.verified + cell.draft;
  const matieres = catalog.matieres.map((matiere) => {
    const all = catalog.chapters
      .filter((chapter) => chapter.matiere === matiere.id)
      .sort((a, b) => a.order - b.order)
      .map((chapter) => rows.get(chapter.id));
    const chapters = all.filter((row) => size(row.fiches) + size(row.animations) + size(row.questions) > 0);
    const totals = { fiches: tally(), animations: tally(), questions: tally() };
    for (const row of chapters) {
      for (const group of ['fiches', 'animations', 'questions']) {
        totals[group].verified += row[group].verified;
        totals[group].draft += row[group].draft;
      }
    }
    return { id: matiere.id, label: matiere.label, chapters, empty: all.length - chapters.length, totals };
  });
  return { matieres, errors: problems.filter((problem) => problem.level === 'error').length };
}

/** The answer to "(y/N)": yes only when it is said. Anything else, an empty line included, is no. */
function isYes(answer) {
  return /^(?:y|yes|o|oui)$/i.test(String(answer).trim());
}

module.exports = { DRAFTS_DIR, importDrafts, isYes, localDate, setHeader, status, verify };
