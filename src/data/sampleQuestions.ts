/*
 * ⚠️ DEV PLACEHOLDERS — NOT VALIDATED CONTENT.
 *
 * Example MPSI Maths questions used only to build and test the revision loop.
 * They have not been reviewed by a teacher and must be replaced by the real,
 * validated question bank later. Every question is `statut: 'a_valider'`, so none
 * of it counts as published (PRODUCT.md §5: the app serves only `valide` questions).
 */
import type { Question } from '../lib/types';

export const sampleQuestions: Question[] = [
  {
    id: 'dev-q1',
    chapter_id: 'dev-mpsi-maths-complexes',
    type: 'qcm',
    enonce: 'Quel est le module de 1 + i ?',
    choices: [
      { texte: '2', correct: false },
      { texte: '√2', correct: true },
      { texte: '1', correct: false },
      { texte: '1/√2', correct: false },
    ],
    explication: '|1 + i| = √(1² + 1²) = √2.',
    difficulte: 1,
    statut: 'a_valider',
  },
  {
    id: 'dev-q2',
    chapter_id: 'dev-mpsi-maths-complexes',
    type: 'cours',
    enonce: 'Énoncer l’inégalité triangulaire dans ℂ.',
    choices: [{ texte: 'Pour tous z, z′ ∈ ℂ : |z + z′| ≤ |z| + |z′|.', correct: true }],
    explication:
      'Il y a égalité si et seulement si l’un des deux est nul ou s’ils ont le même argument (z′ = λz avec λ ≥ 0).',
    difficulte: 1,
    statut: 'a_valider',
  },
  {
    id: 'dev-q3',
    chapter_id: 'dev-mpsi-maths-derivation',
    type: 'qcm',
    enonce: 'Quelle est la dérivée de x ↦ ln(x² + 1) sur ℝ ?',
    choices: [
      { texte: 'x ↦ 1/(x² + 1)', correct: false },
      { texte: 'x ↦ 2x/(x² + 1)', correct: true },
      { texte: 'x ↦ 2x·ln(x² + 1)', correct: false },
      { texte: 'x ↦ 2/(x² + 1)', correct: false },
    ],
    explication: '(ln u)′ = u′/u avec u(x) = x² + 1 > 0 et u′(x) = 2x.',
    difficulte: 2,
    statut: 'a_valider',
  },
  {
    id: 'dev-q4',
    chapter_id: 'dev-mpsi-maths-ensembles',
    type: 'cours',
    enonce: 'Donner la définition d’une application f : E → F injective.',
    choices: [{ texte: 'Pour tous x, x′ ∈ E : f(x) = f(x′) ⇒ x = x′.', correct: true }],
    explication: 'Autrement dit, tout élément de F a au plus un antécédent par f.',
    difficulte: 1,
    statut: 'a_valider',
  },
  {
    id: 'dev-q5',
    chapter_id: 'dev-mpsi-maths-sommes',
    type: 'qcm',
    enonce: 'Pour n ≥ 1, que vaut 1 + 2 + … + n ?',
    choices: [
      { texte: 'n(n − 1)/2', correct: false },
      { texte: 'n²/2', correct: false },
      { texte: 'n(n + 1)/2', correct: true },
      { texte: 'n(n + 1)', correct: false },
    ],
    explication: 'En sommant la liste et la liste renversée : 2S = n(n + 1).',
    difficulte: 1,
    statut: 'a_valider',
  },
  {
    id: 'dev-q6',
    chapter_id: 'dev-mpsi-maths-limites',
    type: 'qcm',
    enonce: 'Que vaut la limite de sin(x)/x quand x tend vers 0 ?',
    choices: [
      { texte: '0', correct: false },
      { texte: '1', correct: true },
      { texte: '+∞', correct: false },
      { texte: 'Elle n’existe pas', correct: false },
    ],
    explication: 'C’est le taux d’accroissement de sin en 0, qui tend vers sin′(0) = cos(0) = 1.',
    difficulte: 2,
    statut: 'a_valider',
  },
  {
    id: 'dev-q7',
    chapter_id: 'dev-mpsi-maths-complexes',
    type: 'cours',
    enonce: 'Énoncer la formule de Moivre.',
    choices: [
      {
        texte: 'Pour tout θ ∈ ℝ et tout n ∈ ℤ : (cos θ + i sin θ)ⁿ = cos(nθ) + i sin(nθ).',
        correct: true,
      },
    ],
    explication: 'Elle découle de (e^{iθ})ⁿ = e^{inθ}.',
    difficulte: 2,
    statut: 'a_valider',
  },
];
