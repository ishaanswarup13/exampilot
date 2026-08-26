/**
 * ExamPilot revision engine.
 *
 * Pure, DOM-free logic: safe to reuse from a future Expo/React Native client.
 * Nothing in this file may import React, browser APIs or Supabase.
 */

export type Subject = {
  id: string;
  name: string;
  color: string;
  short_code: string | null;
  notes: string | null;
};

export type Topic = {
  id: string;
  subject_id: string;
  title: string;
  confidence: number;
  estimated_minutes: number;
  syllabus_code: string | null;
  notes: string | null;
  /** ISO timestamp of the last completed revision, or null when never revised. */
  last_revised: string | null;
  revision_count: number;
};

export type Exam = {
  id: string;
  subject_id: string;
  title: string;
  exam_date: string;
};

export type Availability = {
  weekday: number;
  minutes: number;
};

export type SessionStatus = "planned" | "completed" | "missed";

export type StudySession = {
  id: string;
  subject_id: string;
  topic_id: string;
  scheduled_date: string;
  duration_minutes: number;
  status: SessionStatus;
  priority: number;
  reschedule_count: number;
};

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAY_INITIALS = ["S", "M", "T", "W", "T", "F", "S"];

export const DURATION_PRESETS = [20, 30, 45, 60];

export const CONFIDENCE_LABELS: Record<number, string> = {
  1: "Very weak",
  2: "Weak",
  3: "Okay",
  4: "Confident",
  5: "Very confident",
};

/* ------------------------------------------------------------------ dates */

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y!, (m ?? 1) - 1, d! + days);
  return toISODate(date);
}

export function weekdayOf(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d!).getDay();
}

export function daysUntil(iso: string, from = todayISO()): number {
  const parse = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y!, (m ?? 1) - 1, d!).getTime();
  };
  return Math.round((parse(iso) - parse(from)) / 86400000);
}

export function formatLongDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d!).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function formatWeekday(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d!).toLocaleDateString(undefined, { weekday: "long" });
}

/** Whole days since an ISO timestamp; null when the topic was never revised. */
export function daysSince(timestamp: string | null, now = new Date()): number | null {
  if (!timestamp) return null;
  const then = new Date(timestamp).getTime();
  if (Number.isNaN(then)) return null;
  return Math.max(0, Math.floor((now.getTime() - then) / 86400000));
}

export function lastRevisedLabel(topic: Topic, now = new Date()): string {
  const days = daysSince(topic.last_revised, now);
  if (days === null) return "Not revised yet";
  if (days === 0) return "Revised today";
  if (days === 1) return "Revised yesterday";
  return `Last revised ${days} days ago`;
}

/** Nearest upcoming exam per subject. */
export function nextExamBySubject(exams: Exam[], from = todayISO()): Map<string, Exam> {
  const map = new Map<string, Exam>();
  for (const exam of exams) {
    if (daysUntil(exam.exam_date, from) < 0) continue;
    const current = map.get(exam.subject_id);
    if (!current || exam.exam_date < current.exam_date) map.set(exam.subject_id, exam);
  }
  return map;
}

export function upcomingExams(exams: Exam[], from = todayISO()): Exam[] {
  return exams
    .filter((e) => daysUntil(e.exam_date, from) >= 0)
    .sort((a, b) => (a.exam_date < b.exam_date ? -1 : 1));
}

/* -------------------------------------------------------- priority factors */

/** Weak topics matter most: confidence 1 -> 5, confidence 5 -> 1. */
export function weaknessFactor(confidence: number): number {
  return 6 - Math.min(5, Math.max(1, confidence));
}

/**
 * Exam urgency. No exam -> a small constant so the topic still surfaces.
 * Exam tomorrow -> ~8.5, exam in 60 days -> ~0.9.
 */
export function urgencyFactor(examDate: string | undefined, from = todayISO()): number {
  if (!examDate) return 0.4;
  const days = Math.max(0, daysUntil(examDate, from));
  return 60 / (days + 6);
}

/**
 * The longer since a topic was revised, the more it matters again.
 * Never revised -> 1.5 (a clear but bounded boost).
 * Revised today -> 1.0, saturating at 1.5 after ~14 days.
 */
export function recencyFactor(topic: Topic, now = new Date()): number {
  const days = daysSince(topic.last_revised, now);
  if (days === null) return 1.5;
  return 1 + Math.min(1, days / 14) * 0.5;
}

/**
 * Spread effort across the syllabus: topics revised many times step back
 * so untouched topics get their turn. Never reaches zero.
 */
export function revisionBalanceFactor(revisionCount: number, completedToday = 0): number {
  return 1 / (1 + 0.35 * Math.max(0, revisionCount) + 0.5 * Math.max(0, completedToday));
}

/**
 * priority = weakness x urgency x recency x revisionBalance
 * Deterministic, no AI, no external calls.
 */
export function topicPriority(
  topic: Topic,
  examDate: string | undefined,
  from = todayISO(),
  extraCompletions = 0,
  now = new Date(),
): number {
  const value =
    weaknessFactor(topic.confidence) *
    urgencyFactor(examDate, from) *
    recencyFactor(topic, now) *
    revisionBalanceFactor(topic.revision_count, extraCompletions);
  return Number(value.toFixed(3));
}

export function availabilityMinutes(availability: Availability[], iso: string): number {
  const wd = weekdayOf(iso);
  return availability.find((a) => a.weekday === wd)?.minutes ?? 0;
}

/**
 * Minutes on a given calendar day that genuinely consume study capacity.
 * Planned and completed sessions count; missed sessions never do, because they
 * have been (or are about to be) redistributed to another day.
 */
export function occupiedMinutes(sessions: StudySession[], iso: string): number {
  return sessions
    .filter((s) => s.scheduled_date === iso && s.status !== "missed")
    .reduce((sum, s) => sum + s.duration_minutes, 0);
}

export function remainingMinutes(
  sessions: StudySession[],
  availability: Availability[],
  iso: string,
): number {
  return Math.max(0, availabilityMinutes(availability, iso) - occupiedMinutes(sessions, iso));
}

export type MoveToTodayCheck =
  | { ok: true; needed: number; remaining: number; overflow: boolean }
  | { ok: false; reason: string };

/**
 * Pure eligibility check for the "Move to Today" override.
 * `overflow: true` means the move is allowed but exceeds today's availability,
 * so the UI should ask the student to confirm.
 */
export function checkMoveToToday(args: {
  session: StudySession;
  exams: Exam[];
  availability: Availability[];
  allSessions: StudySession[];
  today?: string;
}): MoveToTodayCheck {
  const today = args.today ?? todayISO();
  const { session, exams, availability, allSessions } = args;

  if (session.status !== "planned")
    return { ok: false, reason: "This session is no longer planned." };
  if (session.scheduled_date <= today)
    return { ok: false, reason: "This session is already scheduled for today or earlier." };

  const exam = nextExamBySubject(exams, today).get(session.subject_id);
  if (!canStudyBeforeExam(today, exam?.exam_date))
    return { ok: false, reason: "That exam is today or has already passed." };

  const others = allSessions.filter((s) => s.id !== session.id);
  const remaining = remainingMinutes(others, availability, today);
  return {
    ok: true,
    needed: session.duration_minutes,
    remaining,
    overflow: session.duration_minutes > remaining,
  };
}

/* ---------------------------------------------------------- subject stats */

export type SubjectStats = {
  topicCount: number;
  /** Average confidence 1-5, null when there are no topics. */
  averageConfidence: number | null;
  /** % of topics revised at least once, null when there are no topics. */
  revisionCoverage: number | null;
  revisedCount: number;
  weakTopicCount: number;
  nextExam: Exam | undefined;
  daysUntilExam: number | null;
};

export function topicIsRevised(topic: Topic): boolean {
  return topic.revision_count > 0 || topic.last_revised !== null;
}

export function subjectStats(
  subjectId: string,
  topics: Topic[],
  exams: Exam[],
  from = todayISO(),
): SubjectStats {
  const mine = topics.filter((t) => t.subject_id === subjectId);
  const revised = mine.filter(topicIsRevised).length;
  const nextExam = nextExamBySubject(exams, from).get(subjectId);
  return {
    topicCount: mine.length,
    averageConfidence: mine.length
      ? Number((mine.reduce((sum, t) => sum + t.confidence, 0) / mine.length).toFixed(1))
      : null,
    revisionCoverage: mine.length ? Math.round((revised / mine.length) * 100) : null,
    revisedCount: revised,
    weakTopicCount: mine.filter((t) => t.confidence <= 2).length,
    nextExam,
    daysUntilExam: nextExam ? daysUntil(nextExam.exam_date, from) : null,
  };
}

/* -------------------------------------------------------------- scheduling */

export type PlannedSession = {
  subject_id: string;
  topic_id: string;
  scheduled_date: string;
  duration_minutes: number;
  priority: number;
};

/**
 * A revision session is only useful strictly before the exam day.
 * If the exam is today (or already passed) there is nothing left to book.
 */
export function canStudyBeforeExam(date: string, examDate: string | undefined): boolean {
  if (!examDate) return true;
  return date < examDate;
}

/**
 * Builds the revision queue for a single day: highest priority topics first,
 * skipping topics already scheduled that day, capped by the day's free time.
 */
export function buildDayPlan(args: {
  date: string;
  topics: Topic[];
  exams: Exam[];
  availability: Availability[];
  existing: StudySession[];
  now?: Date;
}): PlannedSession[] {
  const { date, topics, exams, availability, existing } = args;
  const now = args.now ?? new Date();
  const capacity = availabilityMinutes(availability, date);
  if (capacity <= 0) return [];

  // A missed session has been moved elsewhere: it must not keep occupying the
  // original day's minutes, and its topic is free to be booked again.
  const sameDay = existing.filter((s) => s.scheduled_date === date && s.status !== "missed");
  let used = sameDay.reduce((sum, s) => sum + s.duration_minutes, 0);
  const takenTopics = new Set(sameDay.map((s) => s.topic_id));
  const nextExams = nextExamBySubject(exams, date);

  // Sessions already completed in this planning window damp the topic further.
  const completedCounts = new Map<string, number>();
  for (const s of existing) {
    if (s.status === "completed") {
      completedCounts.set(s.topic_id, (completedCounts.get(s.topic_id) ?? 0) + 1);
    }
  }

  const candidates = topics
    .filter((t) => !takenTopics.has(t.id))
    .map((t) => {
      const exam = nextExams.get(t.subject_id);
      return {
        topic: t,
        exam,
        priority: topicPriority(t, exam?.exam_date, date, completedCounts.get(t.id) ?? 0, now),
      };
    })
    // Never book revision for a subject whose exam is today or in the past.
    .filter((c) => c.priority > 0 && canStudyBeforeExam(date, c.exam?.exam_date))
    .sort((a, b) => b.priority - a.priority);

  const plan: PlannedSession[] = [];
  for (const candidate of candidates) {
    const duration = Math.max(15, candidate.topic.estimated_minutes);
    if (used + duration > capacity) continue;
    used += duration;
    plan.push({
      subject_id: candidate.topic.subject_id,
      topic_id: candidate.topic.id,
      scheduled_date: date,
      duration_minutes: duration,
      priority: candidate.priority,
    });
    if (capacity - used < 15) break;
  }
  return plan;
}

/**
 * Finds the next day with room for a missed session, strictly before the
 * subject's exam date. Returns null when no such day exists.
 */
export function findRedistributionDate(args: {
  session: StudySession;
  examDate?: string | undefined;
  availability: Availability[];
  allSessions: StudySession[];
  from?: string | undefined;
}): string | null {
  const { session, examDate, availability, allSessions } = args;
  const from = args.from ?? todayISO();
  const horizon = examDate ? Math.max(0, daysUntil(examDate, from)) : 21;

  for (let offset = 1; offset <= horizon; offset++) {
    const date = addDaysISO(from, offset);
    if (!canStudyBeforeExam(date, examDate)) break;
    const capacity = availabilityMinutes(availability, date);
    if (capacity <= 0) continue;
    const booked = allSessions
      .filter((s) => s.scheduled_date === date && s.status !== "missed")
      .reduce((sum, s) => sum + s.duration_minutes, 0);
    if (booked + session.duration_minutes <= capacity) return date;
  }
  return null;
}

/* ------------------------------------------------------------------ colors */

export const SUBJECT_COLORS = [
  { value: "accent", label: "Terracotta" },
  { value: "warning", label: "Mustard" },
  { value: "success", label: "Sage" },
  { value: "ink", label: "Ink" },
  { value: "soft", label: "Pencil" },
];

export function subjectBorderClass(color: string): string {
  switch (color) {
    case "warning":
      return "border-warning";
    case "success":
      return "border-success";
    case "ink":
      return "border-ink";
    case "soft":
      return "border-soft";
    default:
      return "border-accent";
  }
}

export function subjectDotClass(color: string): string {
  switch (color) {
    case "warning":
      return "bg-warning";
    case "success":
      return "bg-success";
    case "ink":
      return "bg-ink";
    case "soft":
      return "bg-soft";
    default:
      return "bg-accent";
  }
}

/** Confidence colour language: 1-2 terracotta, 3 mustard, 4-5 sage. */
export function confidenceBlockClass(confidence: number): string {
  if (confidence <= 2) return "bg-accent";
  if (confidence === 3) return "bg-warning";
  return "bg-success";
}

export function confidenceTextClass(confidence: number): string {
  if (confidence <= 2) return "text-accent";
  if (confidence === 3) return "text-warning";
  return "text-success";
}
