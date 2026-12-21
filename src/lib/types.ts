// Content types, following the data model in PRODUCT.md (§4: chapters, questions, choices).

export type Chapter = {
  id: string;
  /** Shown to the user. */
  nom: string;
  /** Position in the programme. */
  ordre: number;
};

/** The filières and matières of content/catalog.json. */
export type Filiere = 'mpsi' | 'mp';
export type Matiere = 'maths' | 'physique' | 'si' | 'anglais';

/** A chapter of the programme: it belongs to one filière and one matière. */
export type CatalogChapter = Chapter & { filiere: Filiere; matiere: Matiere };

export type QuestionType = 'qcm' | 'cours';

export type QuestionStatut = 'a_valider' | 'valide' | 'signale';

export type Choice = {
  texte: string;
  correct: boolean;
  /** QCM, wrong choices: the mistake this choice stands for. Shown to the person who reviews. */
  error_type?: string;
  /** `texte` rendered at build time (LaTeX and Markdown to HTML), when it is not plain text. */
  html?: string;
};

export type Question = {
  id: string;
  chapter_id: string;
  type: QuestionType;
  enonce: string;
  /** `enonce` rendered at build time, when it is not plain text. */
  enonceHtml?: string;
  /**
   * QCM: the options, at least one with `correct: true`.
   * Cours: a single choice with `correct: true`, holding the expected answer.
   */
  choices: Choice[];
  explication: string;
  /** `explication` rendered at build time, when it is not plain text. */
  explicationHtml?: string;
  /** 1 (easy) to 5 (hard). */
  difficulte: 1 | 2 | 3 | 4 | 5;
  statut: QuestionStatut;
  // Questions written in content/questions/ (see CONTENT.md) also carry where they come from
  // and who checked them. `verified` is per question: a draft is never served in production.
  source?: string;
  licence?: string;
  verified?: boolean;
  verifiedBy?: string | null;
  /** YYYY-MM-DD. */
  verifiedAt?: string | null;
};
