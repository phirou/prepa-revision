import { fireEvent, render, screen } from '@testing-library/react-native';

import { RevisionSession } from '../src/components/RevisionSession';
import type { Question } from '../src/lib/types';

// Test fixtures, independent of the sample bank.
const qcm: Question = {
  id: 't-qcm-1',
  chapter_id: 't-chapter',
  type: 'qcm',
  enonce: 'Combien font 2 + 2 ?',
  choices: [
    { texte: '3', correct: false },
    { texte: '4', correct: true },
    { texte: '5', correct: false },
  ],
  explication: 'Deux plus deux font quatre.',
  difficulte: 1,
  statut: 'a_valider',
};

const qcm2: Question = {
  ...qcm,
  id: 't-qcm-2',
  enonce: 'Combien font 3 × 3 ?',
  choices: [
    { texte: '6', correct: false },
    { texte: '9', correct: true },
  ],
  explication: 'Trois fois trois font neuf.',
};

const cours: Question = {
  id: 't-cours-1',
  chapter_id: 't-chapter',
  type: 'cours',
  enonce: 'Définir un nombre pair.',
  choices: [{ texte: 'Un entier n tel que n = 2k avec k entier.', correct: true }],
  explication: 'Les pairs sont les multiples de 2.',
  difficulte: 1,
  statut: 'a_valider',
};

const press = (label: string) => fireEvent.press(screen.getByRole('button', { name: label }));

test('answering a QCM correctly shows "juste" and the explication', async () => {
  await render(<RevisionSession questions={[qcm]} onExit={jest.fn()} />);

  await press('4');

  expect(screen.getByText('Juste !')).toBeOnTheScreen();
  expect(screen.getByText('Deux plus deux font quatre.')).toBeOnTheScreen();
  expect(screen.queryByText('Faux')).not.toBeOnTheScreen();
  // Choices are locked once answered.
  expect(screen.getByRole('button', { name: '3' })).toBeDisabled();
});

test('answering a QCM wrong shows "faux", the right answer and the explication', async () => {
  await render(<RevisionSession questions={[qcm]} onExit={jest.fn()} />);

  await press('5');

  expect(screen.getByText('Faux')).toBeOnTheScreen();
  expect(screen.getByText('Deux plus deux font quatre.')).toBeOnTheScreen();
  expect(screen.queryByText('Juste !')).not.toBeOnTheScreen();
});

test('advancing through a session reaches the summary with the right counts', async () => {
  const onExit = jest.fn();
  await render(<RevisionSession questions={[qcm, qcm2, cours]} onExit={onExit} />);

  expect(screen.getByText('Question 1 / 3')).toBeOnTheScreen();
  await press('4'); // juste
  await press('Suivante');

  expect(screen.getByText('Question 2 / 3')).toBeOnTheScreen();
  await press('6'); // faux
  await press('Suivante');

  expect(screen.getByText('Question 3 / 3')).toBeOnTheScreen();
  // Before the reveal, a muted hint asks the user to recall the answer first.
  expect(screen.getByText('Énonce-la dans ta tête, puis vérifie.')).toBeOnTheScreen();
  await press('Voir la réponse');
  expect(screen.queryByText('Énonce-la dans ta tête, puis vérifie.')).not.toBeOnTheScreen();
  expect(screen.getByText('Un entier n tel que n = 2k avec k entier.')).toBeOnTheScreen();
  await press('Je savais'); // juste
  await press('Terminer');

  expect(screen.getByText('Session terminée')).toBeOnTheScreen();
  expect(screen.getByText('Questions vues : 3')).toBeOnTheScreen();
  expect(screen.getByText('Justes : 2')).toBeOnTheScreen();
  expect(screen.getByText('À revoir : 1')).toBeOnTheScreen();

  await press("Revenir à l'accueil");
  expect(onExit).toHaveBeenCalledTimes(1);
});
