import { fireEvent, render, screen } from '@testing-library/react-native';

import { RevisionSession } from '../src/components/RevisionSession';
import { shuffled } from '../src/lib/shuffle';
import type { Question } from '../src/lib/types';

// Written the way the drafts are: the right answer first.
const question: Question = {
  id: 't-order-1',
  chapter_id: 't-chapter',
  type: 'qcm',
  enonce: 'Laquelle est la bonne ?',
  choices: [
    { texte: 'la bonne', correct: true },
    { texte: 'fausse 1', correct: false },
    { texte: 'fausse 2', correct: false },
    { texte: 'fausse 3', correct: false },
  ],
  explication: 'Parce que.',
  difficulte: 1,
  statut: 'a_valider',
};

const FILE_ORDER = question.choices.map((choice) => choice.texte);

/** The answers on screen, top to bottom. */
function shown(): string[] {
  return screen
    .getAllByRole('button')
    .map((button) => button.props.accessibilityLabel as string)
    .filter((label) => FILE_ORDER.includes(label));
}

const press = (label: string) => fireEvent.press(screen.getByRole('button', { name: label }));

afterEach(() => {
  jest.restoreAllMocks();
});

describe('shuffled', () => {
  test('the same items in a new list; the input is left alone', () => {
    const items = ['a', 'b', 'c', 'd'];
    const result = shuffled(items, () => 0);

    expect(result).not.toBe(items);
    expect([...result].sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(items).toEqual(['a', 'b', 'c', 'd']);
  });

  test('the order follows the random source', () => {
    expect(shuffled(['a', 'b', 'c', 'd'], () => 0)).toEqual(['b', 'c', 'd', 'a']);
    expect(shuffled(['a', 'b', 'c', 'd'], () => 0.999)).toEqual(['a', 'b', 'c', 'd']);
  });

  test('every item can land in every place', () => {
    // A small fixed generator, so the test never depends on luck.
    let seed = 1;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const places = new Map<string, Set<number>>();
    for (let round = 0; round < 200; round++) {
      shuffled(['a', 'b', 'c', 'd'], random).forEach((item, place) => {
        places.set(item, (places.get(item) ?? new Set<number>()).add(place));
      });
    }

    for (const item of ['a', 'b', 'c', 'd']) {
      expect([...(places.get(item) ?? [])].sort()).toEqual([0, 1, 2, 3]);
    }
  });

  test('nothing to shuffle: an empty list, a single item', () => {
    expect(shuffled([])).toEqual([]);
    expect(shuffled(['seule'])).toEqual(['seule']);
  });
});

describe('the answers of a QCM in a session', () => {
  test('are not shown in the order of the file', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    await render(<RevisionSession questions={[question]} onExit={jest.fn()} />);

    expect(shown()).toEqual(['fausse 1', 'fausse 2', 'fausse 3', 'la bonne']);
  });

  test('the right answer is still the right one, wherever it lands', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const onAnswer = jest.fn();
    await render(<RevisionSession questions={[question]} onExit={jest.fn()} onAnswer={onAnswer} />);

    await press('la bonne');

    expect(screen.getByText('Juste !')).toBeOnTheScreen();
    expect(screen.getByText('✓ la bonne')).toBeOnTheScreen();
    expect(onAnswer).toHaveBeenCalledWith(question, 'juste');
  });

  test('a wrong answer: marked, the right one is shown, and nothing moves', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const onAnswer = jest.fn();
    await render(<RevisionSession questions={[question]} onExit={jest.fn()} onAnswer={onAnswer} />);
    const before = shown();

    await press('fausse 2');

    expect(screen.getByText('Faux')).toBeOnTheScreen();
    expect(screen.getByText('✗ fausse 2')).toBeOnTheScreen();
    expect(screen.getByText('✓ la bonne')).toBeOnTheScreen();
    expect(onAnswer).toHaveBeenCalledWith(question, 'a_revoir');
    // Same order once answered: the correction is read where the answers were.
    expect(shown()).toEqual(before);
  });

  test('the order is drawn again each time the question comes up', async () => {
    const random = jest.spyOn(Math, 'random').mockReturnValue(0);
    const first = await render(<RevisionSession questions={[question]} onExit={jest.fn()} />);
    const firstOrder = shown();
    await first.unmount();

    random.mockReturnValue(0.999);
    await render(<RevisionSession questions={[question]} onExit={jest.fn()} />);

    expect(firstOrder).not.toEqual(FILE_ORDER);
    expect(shown()).toEqual(FILE_ORDER);
  });
});
