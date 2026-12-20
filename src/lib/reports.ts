// "Signaler une erreur" on a question (PRODUCT.md §2: reports feed the moderation queue).
// Offline-first like the answers: a report is saved on the device first, then sent to the
// `reports` table when possible. Works without an account (user_id stays null) and without
// Supabase keys (reports then simply wait on the device).
import { getAuth, isNetworkError, subscribeAuth } from './auth';
import { getJSON, setJSON } from './storage';
import { getSupabase } from './supabase';
import { subscribeWake } from './wake';

export const REPORTS_QUEUE_KEY = 'reports.queue.v1';
export const MAX_DESCRIPTION_LENGTH = 500;
/** Beyond this, the oldest waiting reports are dropped: the queue cannot grow forever. */
const MAX_QUEUE_LENGTH = 50;

/** Same values as the check constraint on reports.type. */
export const REPORT_TYPES = [
  { value: 'enonce', label: 'Énoncé' },
  { value: 'reponse', label: 'Réponse' },
  { value: 'explication', label: 'Explication' },
  { value: 'autre', label: 'Autre' },
] as const;

export type ReportType = (typeof REPORT_TYPES)[number]['value'];

/** A report waiting on the device. No user id here: it is added, if any, when sending. */
export type QueuedReport = {
  /** Chosen on the device, so sending the same report twice cannot create two rows. */
  id: string;
  question_id: string;
  type: ReportType;
  description: string | null;
};

export type ReportInput = { questionId: string; type: string | null; description: string };

export type ReportCheck =
  { ok: true; report: Omit<QueuedReport, 'id'> } | { ok: false; message: string };

/** Checks a report before it is queued. The database enforces the same rules. */
export function validateReport({ questionId, type, description }: ReportInput): ReportCheck {
  if (questionId.trim() === '') return { ok: false, message: 'Question inconnue.' };
  const known = REPORT_TYPES.find((option) => option.value === type);
  if (!known) return { ok: false, message: 'Choisis le type de problème.' };
  const text = description.trim();
  if (text.length > MAX_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      message: `Le commentaire est limité à ${MAX_DESCRIPTION_LENGTH} caractères.`,
    };
  }
  return {
    ok: true,
    report: { question_id: questionId, type: known.value, description: text || null },
  };
}

function newId(): string {
  const crypto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (typeof crypto?.randomUUID === 'function') return crypto.randomUUID();
  // Not a secret, only a way to tell two reports apart: Math.random is enough.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function isQueuedReport(value: unknown): value is QueuedReport {
  if (typeof value !== 'object' || value === null) return false;
  const report = value as Record<string, unknown>;
  return (
    typeof report.id === 'string' &&
    typeof report.question_id === 'string' &&
    REPORT_TYPES.some((option) => option.value === report.type) &&
    (report.description === null || typeof report.description === 'string')
  );
}

/** The reports waiting on this device, oldest first. */
export async function getQueuedReports(): Promise<QueuedReport[]> {
  const saved = await getJSON<unknown>(REPORTS_QUEUE_KEY);
  return Array.isArray(saved) ? saved.filter(isQueuedReport) : [];
}

// Queue changes run one after the other, so two of them never overwrite each other.
let queueWork: Promise<unknown> = Promise.resolve();

function changeQueue(change: (queue: QueuedReport[]) => QueuedReport[]): Promise<boolean> {
  const done = queueWork.then(async () =>
    setJSON(REPORTS_QUEUE_KEY, change(await getQueuedReports())),
  );
  queueWork = done.catch(() => undefined);
  return done;
}

export type SubmitResult = { ok: true } | { ok: false; message: string };

/**
 * Files a report: checks it, saves it on the device, then tries to send it without waiting.
 * "ok" means it is safely queued, not that the server has it yet.
 */
export async function submitReport(input: ReportInput): Promise<SubmitResult> {
  const check = validateReport(input);
  if (!check.ok) return check;
  const queued = { id: newId(), ...check.report };
  const saved = await changeQueue((queue) => [...queue, queued].slice(-MAX_QUEUE_LENGTH));
  if (!saved) {
    return { ok: false, message: 'Le signalement n’a pas pu être enregistré. Réessaie.' };
  }
  void flushReports();
  return { ok: true };
}

/** Postgres refused the row itself (bad value, broken constraint): retrying cannot help. */
function isRejected(error: { code?: string }): boolean {
  return typeof error.code === 'string' && /^(22|23)/.test(error.code);
}

async function sendQueue(): Promise<number> {
  const supabase = getSupabase();
  const queue = await getQueuedReports();
  if (!supabase || queue.length === 0) return queue.length;

  const handled = new Set<string>();
  for (const report of queue) {
    try {
      // No .select(): users may insert reports but never read them back.
      const { error } = await supabase
        .from('reports')
        .insert({ ...report, user_id: getAuth().userId });
      if (!error || error.code === '23505') {
        // 23505 = this id is already there: an earlier attempt did reach the server.
        handled.add(report.id);
      } else if (isRejected(error)) {
        console.warn('reports: dropped a report the server refused', error.code);
        handled.add(report.id);
      } else {
        if (!isNetworkError(error)) console.warn('reports: could not send, will retry', error);
        break;
      }
    } catch {
      break;
    }
  }

  if (handled.size > 0) {
    await changeQueue((current) => current.filter((report) => !handled.has(report.id)));
  }
  return (await getQueuedReports()).length;
}

let sending: Promise<number> | null = null;

/** Sends the waiting reports. Never throws; resolves to how many are still waiting. */
export function flushReports(): Promise<number> {
  sending ??= sendQueue()
    .catch(() => -1)
    .finally(() => {
      sending = null;
    });
  return sending;
}

let stopListening: (() => void) | null = null;

/** Sends waiting reports at app start, on sign-in, back to foreground and back online. */
export function initReports() {
  if (stopListening) return;
  const flush = () => void flushReports();
  const stops = [subscribeAuth(flush), subscribeWake(flush)];
  stopListening = () => stops.forEach((stop) => stop());
  flush();
}

/** Back to the state of a fresh app start. Saved data is untouched. For tests. */
export function resetReports() {
  stopListening?.();
  stopListening = null;
  sending = null;
  queueWork = Promise.resolve();
}
