#!/usr/bin/env node
// npm run content:check            checks content/ (exit code 1 if anything is wrong)
// npm run content:build            writes the app's index and the animation pages (drafts included)
// npm run content:build -- --production   same, verified items only (the deployed site)
// npm run content:new -- fiche "Titre"     creates a fiche to fill in
// npm run content:new -- animation "Titre" creates an animation to fill in
// npm run content:import           copies the drafts of _brouillons/ into content/, then checks
// npm run content:verify -- <id>   marks one question, fiche or animation as verified
// npm run content:verify -- --chapter <chapter-id>   a whole chapter, after a y/N question
// npm run content:status           verified / draft counts, per matière and chapter
const path = require('node:path');
const readline = require('node:readline');

const content = require('./lib');
const workflow = require('./workflow');

function plural(count, word) {
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}

function print(problems) {
  for (const problem of problems) {
    const mark = problem.level === 'error' ? '✗' : '⚠';
    console.log(`${mark} ${problem.file} : ${problem.message}`);
  }
}

function count(list, singular, verifiedWord) {
  const verified = list.filter((entry) => entry.verified).length;
  const drafts = list.length - verified;
  return `${plural(list.length, singular)} (${verified} ${verifiedWord}${verified > 1 ? 's' : ''}, ${plural(drafts, 'brouillon')})`;
}

/** `strict`: an error makes the command fail (CI). After an import, errors are just reported. */
function runCheck({ strict = true } = {}) {
  const { problems, items, questions } = content.check();
  print(problems);
  const errors = problems.filter((problem) => problem.level === 'error').length;
  const warnings = problems.length - errors;
  if (errors > 0) {
    console.log(`\n${plural(errors, 'erreur')}, ${plural(warnings, 'avertissement')}. Corrige les erreurs puis relance npm run content:check.`);
    if (strict) process.exitCode = 1;
    return;
  }
  console.log(
    `${problems.length > 0 ? '\n' : ''}Contenu OK : ${count(items, 'élément', 'vérifié')}, ${count(questions, 'question', 'vérifiée')}${warnings > 0 ? `, ${plural(warnings, 'avertissement')}` : ''}.`,
  );
}

function runBuild(args) {
  const production = args.includes('--production');
  const { items, questions, problems } = content.build({ production });
  const errors = problems.filter((problem) => problem.level === 'error');
  // Never fails: what has an error is simply left out, and content:check (run in CI) says why.
  if (errors.length > 0) {
    console.log(
      `content:build : ${plural(errors.length, 'erreur')}, ce qui est concerné est laissé de côté. Lance npm run content:check pour le détail.`,
    );
  }
  console.log(
    `content:build : ${plural(items.length, 'élément')} et ${plural(questions.length, 'question')} dans l’app${production ? ' (vérifiés seulement)' : ''}.`,
  );
}

function runNew([kind, ...words]) {
  try {
    const files = content.createItem(kind, words.join(' '));
    console.log(`Créé :\n${files.map((file) => `  ${file}`).join('\n')}`);
    console.log(
      kind === 'animation'
        ? '\nColle le code HTML de l’animation dans le .html, remplis le .meta.json, puis lance npm run content:check.'
        : '\nRemplis l’en-tête et écris la fiche, puis lance npm run content:check.',
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

const KIND = { fiche: 'fiche', animation: 'animation', questions: 'questions' };

function runImport(args) {
  const at = args.indexOf('--from');
  const from = at === -1 ? undefined : path.resolve(args[at + 1] ?? '');
  let report;
  try {
    report = workflow.importDrafts(from ? { from } : {});
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  const { imported, unchanged, skipped, conflicts, errors } = report;
  const line = (entry) =>
    `${entry.to.join(' + ')}  ←  ${entry.from}${entry.count ? ` (${plural(entry.count, 'question')})` : ''}`;
  const fresh = imported.filter((entry) => entry.state === 'new');
  const updated = imported.filter((entry) => entry.state === 'updated');
  const section = (title, list, format) => {
    if (list.length === 0) return;
    console.log(`\n${title} (${list.length}) :`);
    for (const entry of list) console.log(`  ${format(entry)}`);
  };
  console.log(`Import des brouillons de ${path.relative(content.ROOT, from ?? path.join(content.ROOT, workflow.DRAFTS_DIR))}/`);
  section('Importés', fresh, (entry) => `+ ${line(entry)}`);
  section('Mis à jour', updated, (entry) => `~ ${line(entry)}`);
  section('Ignorés', skipped, (entry) => `- ${entry.from} : ${entry.reason}`);
  section('Conflits, rien n’a été remplacé', conflicts, (entry) => `! ${entry.from} : ${entry.reason}`);
  section('Erreurs, rien n’a été copié', errors, (entry) => `✗ ${entry.from} : ${entry.message}`);

  const all = [...imported, ...unchanged];
  const of = (kind) => all.filter((entry) => entry.kind === kind).length;
  const questions = all.reduce((sum, entry) => sum + (entry.count ?? 0), 0);
  console.log(
    `\nRésumé : ${plural(imported.length, 'brouillon')} copié${imported.length > 1 ? 's' : ''} dans content/` +
      ` (${plural(of(KIND.fiche), 'fiche')}, ${plural(of(KIND.animation), 'animation')}, ${plural(of(KIND.questions), 'fichier')} de questions${questions ? ` soit ${plural(questions, 'question')}` : ''}),` +
      ` ${unchanged.length} déjà à jour, ${plural(skipped.length, 'ignoré')}, ${plural(conflicts.length, 'conflit')}, ${plural(errors.length, 'erreur')}.`,
  );
  if (report.reset > 0) {
    console.log(
      `${plural(report.reset, 'élément')} marqué${report.reset > 1 ? 's' : ''} « verified: true » dans les brouillons : remis en brouillon. Seul content:verify vérifie.`,
    );
  }
  console.log('Tout est en brouillon (verified: false). Rien n’est commité : c’est toi qui le fais.');

  console.log('\nVérification du contenu (npm run content:check) :');
  runCheck({ strict: false });
  content.build();
  console.log('\nSuite : npm run web, puis Compte → Relecture, pour relire chapitre par chapitre.');
}

function ask(question) {
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    let answered = false;
    prompt.question(question, (answer) => {
      answered = true;
      prompt.close();
      resolve(answer);
    });
    // No keyboard (a script, a closed input): that is a "no".
    prompt.on('close', () => {
      if (!answered) resolve('');
    });
  });
}

const NAMES = { question: 'question ', fiche: 'fiche    ', animation: 'animation' };

async function confirmChapter({ chapter, targets, leftOut }) {
  console.log(`Chapitre ${chapter} : ${plural(targets.length, 'élément')} à marquer comme vérifié${targets.length > 1 ? 's' : ''} :`);
  for (const target of targets) console.log(`  ${NAMES[target.kind]}  ${target.id}`);
  if (leftOut.length > 0) {
    console.log(`\nLaissé${leftOut.length > 1 ? 's' : ''} de côté (à corriger d’abord) :`);
    for (const entry of leftOut) console.log(`  ${NAMES[entry.kind]}  ${entry.id} : ${entry.reasons[0]}`);
  }
  const answer = await ask('\nAs-tu tout relu ? Marquer comme vérifié ? (y/N) ');
  return workflow.isYes(answer);
}

async function runVerify(args) {
  const options = { confirm: confirmChapter };
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--by') options.by = args[++i] ?? '';
    else if (args[i] === '--chapter') options.chapter = args[++i] ?? '';
    else rest.push(args[i]);
  }
  if (options.chapter === '') {
    console.error('Il manque l’identifiant du chapitre après --chapter.');
    process.exitCode = 1;
    return;
  }
  if (rest.length > 1) {
    console.error('Un seul nom à la fois. Pour tout un chapitre : npm run content:verify -- --chapter <id>');
    process.exitCode = 1;
    return;
  }
  let result;
  try {
    result = await workflow.verify({ ...options, target: rest[0] });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  const { done, already, leftOut, cancelled, by, date } = result;
  if (cancelled) {
    console.log('Annulé : rien n’a changé.');
    return;
  }
  if (done.length === 0) {
    if (already.length > 0 && leftOut.length === 0) console.log('Déjà vérifié : rien n’a changé.');
    else if (leftOut.length > 0) {
      console.log('Rien à marquer. À corriger d’abord :');
      for (const entry of leftOut) console.log(`  ${NAMES[entry.kind]}  ${entry.id} : ${entry.reasons[0]}`);
    } else console.log('Ce chapitre n’a encore aucun contenu.');
    return;
  }
  for (const entry of done) console.log(`✓ ${NAMES[entry.kind].trim()} « ${entry.id} » (${entry.file})`);
  console.log(`\n${plural(done.length, 'élément')} vérifié${done.length > 1 ? 's' : ''} par ${by} le ${date}.`);
  content.build();
  console.log('Regarde le changement avec git diff, puis commite content/.');
}

function runStatus() {
  const { matieres, errors } = workflow.status();
  const cell = (label, counts) => `${label} ${counts.verified}/${counts.verified + counts.draft}`.padEnd(18);
  const row = (name, counts) =>
    `  ${name.padEnd(46)} ${cell('fiches', counts.fiches)}${cell('animations', counts.animations)}${cell('questions', counts.questions)}`.trimEnd();
  console.log('Contenu par matière et par chapitre (vérifiés / total) :');
  for (const matiere of matieres) {
    console.log(`\n${matiere.label}`);
    for (const chapter of matiere.chapters) console.log(row(chapter.id, chapter));
    if (matiere.chapters.length > 0) console.log(row('Total', matiere.totals));
    if (matiere.empty > 0) console.log(`  ${plural(matiere.empty, 'chapitre')} sans contenu`);
  }
  if (errors > 0) {
    console.log(`\n${plural(errors, 'erreur')} : ce qui est en erreur n’est pas compté. Détail : npm run content:check`);
  }
}

const [command, ...args] = process.argv.slice(2);
if (command === 'check') runCheck();
else if (command === 'build') runBuild(args);
else if (command === 'new') runNew(args);
else if (command === 'import') runImport(args);
else if (command === 'verify') runVerify(args);
else if (command === 'status') runStatus();
else {
  console.error(
    'Commande inconnue. Utilise content:check, content:build, content:new, content:import, content:verify ou content:status.',
  );
  process.exitCode = 1;
}
