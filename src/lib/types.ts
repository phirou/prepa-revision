// Content types, following the data model in PRODUCT.md (§4: chapters, questions, choices).

export type Chapter = {
  id: string;
  /** Shown to the user. */
  nom: string;
  /** Position in the programme. */
  ordre: number;
};

export type QuestionType = 'qcm' | 'cours';

export type QuestionStatut = 'a_valider' | 'valide' | 'signale';

export type Choice = {
  texte: string;
  correct: boolean;
};

export type Question = {
  id: string;
  chapter_id: string;
  type: QuestionType;
  enonce: string;
  /**
   * QCM: the options, at least one with `correct: true`.
   * Cours: a single choice with `correct: true`, holding the expected answer.
   */
  choices: Choice[];
  explication: string;
  /** 1 (easy) to 5 (hard). */
  difficulte: 1 | 2 | 3 | 4 | 5;
  statut: QuestionStatut;
};
