#!/usr/bin/env node
// npm run content:check            checks content/ (exit code 1 if anything is wrong)
// npm run content:build            writes the app's index and the animation pages (drafts included)
// npm run content:build -- --production   same, verified items only (the deployed site)
// npm run content:new -- fiche "Titre"     creates a fiche to fill in
// npm run content:new -- animation "Titre" creates an animation to fill in
const content = require('./lib');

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

function runCheck() {
  const { problems, items, questions } = content.check();
  print(problems);
  const errors = problems.filter((problem) => problem.level === 'error').length;
  const warnings = problems.length - errors;
  if (errors > 0) {
    console.log(`\n${plural(errors, 'erreur')}, ${plural(warnings, 'avertissement')}. Corrige les erreurs puis relance npm run content:check.`);
    process.exitCode = 1;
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

const [command, ...args] = process.argv.slice(2);
if (command === 'check') runCheck();
else if (command === 'build') runBuild(args);
else if (command === 'new') runNew(args);
else {
  console.error('Commande inconnue. Utilise content:check, content:build ou content:new.');
  process.exitCode = 1;
}
