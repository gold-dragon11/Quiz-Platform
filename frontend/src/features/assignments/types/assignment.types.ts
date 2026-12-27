import type { Difficulty } from '@/shared/types/enums';

/**
 * Assignment types, mirrored from the backend
 * (`src/assignments/types/assignment.types.ts` and CreateAssignmentDto).
 */

/** How the question list is assembled (docs/02-domain/assignment.md §5). */
export const QuestionSelectionMode = {
  /** The teacher picked specific questions. */
  MANUAL: 'MANUAL',
  /** N questions from one topic, chosen by the system. */
  TOPIC: 'TOPIC',
  /** A mix by difficulty, optionally narrowed to one topic. */
  DIFFICULTY: 'DIFFICULTY',
  /** Drawn from the topics this group gets wrong most often. */
  MISTAKES: 'MISTAKES',
  /** The group subject's NMT paper: one variant for everyone, on the paper's clock. */
  MOCK_EXAM: 'MOCK_EXAM',
} as const;
export type QuestionSelectionMode = (typeof QuestionSelectionMode)[keyof typeof QuestionSelectionMode];

/** Which attempt counts when more than one is allowed. */
export const ScoredAttempt = {
  FIRST: 'FIRST',
  LAST: 'LAST',
  BEST: 'BEST',
} as const;
export type ScoredAttempt = (typeof ScoredAttempt)[keyof typeof ScoredAttempt];

/** When the teaching notes become visible to the student. */
export const ExplanationVisibility = {
  IMMEDIATE: 'IMMEDIATE',
  AFTER_SUBMIT: 'AFTER_SUBMIT',
  AFTER_DUE: 'AFTER_DUE',
} as const;
export type ExplanationVisibility = (typeof ExplanationVisibility)[keyof typeof ExplanationVisibility];

/** A homework of more than fifty questions is a different thing. */
export const MAX_QUESTIONS_PER_ASSIGNMENT = 50;

/** The paper a mock exam assignment follows — tasks as the answer sheet counts them. */
export interface MockExamSummary {
  title: string;
  taskCount: number;
  maxTestPoints: number;
  minutes: number;
}

/** An assignment as its author sees it. */
export interface TeacherAssignment {
  id: string;
  groupId: string;
  title: string;
  description: string | null;
  openAt: string | null;
  dueAt: string;
  attemptsAllowed: number;
  scoredAttempt: ScoredAttempt;
  explanations: ExplanationVisibility;
  questionCount: number;
  /** Set when the work is the subject's NMT paper; null for ordinary homework. */
  mockExam: MockExamSummary | null;
  /** How many students it was issued to — frozen at issue. */
  targetCount: number;
  /** How many of them have completed it at least once. */
  submittedCount: number;
  createdAt: string;
}

/**
 * Where a student stands on one assignment. `SUBMITTED` wins over `OVERDUE`:
 * once the work is in, being late is a property of the submission.
 */
export type AssignmentStatus = 'SCHEDULED' | 'OPEN' | 'OVERDUE' | 'SUBMITTED';

/** An assignment as one of its recipients sees it. */
export interface StudentAssignment {
  id: string;
  title: string;
  description: string | null;
  group: { id: string; name: string };
  subject: { id: string; name: string; slug: string };
  teacherName: string | null;
  openAt: string | null;
  dueAt: string;
  questionCount: number;
  /** See TeacherAssignment.mockExam. */
  mockExam: MockExamSummary | null;
  attemptsAllowed: number;
  attemptsUsed: number;
  scoredAttempt: ScoredAttempt;
  status: AssignmentStatus;
  /** True when the attempt that counts landed after the deadline. */
  late: boolean;
  /** The attempt that counts; null until the work is in. */
  result: StudentAssignmentResult | null;
}

/** What a finished attempt came to, whoever is reading it. */
export interface AssignmentMark {
  correctAnswers: number;
  totalQuestions: number;
  /** Percent. */
  accuracy: number;
  /** Test points of a mock; null for ordinary homework. */
  testPoints: number | null;
  maxTestPoints: number | null;
  /** The 100–200 score; null below the threshold or for ordinary homework. */
  scaledScore: number | null;
}

/** The student's own mark, with the session whose review can be reopened. */
export interface StudentAssignmentResult extends AssignmentMark {
  sessionId: string;
}

/**
 * Body of POST /teacher/groups/:groupId/assignments.
 *
 * The question list and the recipients are resolved once and then frozen —
 * only the title, description and deadline can change afterwards.
 */
export interface CreateAssignmentPayload {
  title: string;
  description?: string;
  /** ISO timestamps. */
  openAt?: string;
  dueAt: string;
  attemptsAllowed?: number;
  scoredAttempt?: ScoredAttempt;
  explanations?: ExplanationVisibility;
  mode: QuestionSelectionMode;
  /** MANUAL only. */
  questionIds?: string[];
  /** Required for TOPIC, optional for DIFFICULTY. */
  topicId?: string;
  /** Required for TOPIC and MISTAKES. */
  count?: number;
  /** DIFFICULTY only — at least one above zero. */
  beginner?: number;
  intermediate?: number;
  advanced?: number;
  /** Omitted means every current member of the group. */
  studentIds?: string[];
}

/** One question as the manual picker lists it (GET /topics/:topicId/questions). */
export interface PickableQuestion {
  id: string;
  title: string;
  difficulty: Difficulty | null;
}
