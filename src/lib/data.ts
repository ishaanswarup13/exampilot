import { supabase } from "@/integrations/supabase/client";
import {
  buildDayPlan,
  findRedistributionDate,
  nextExamBySubject,
  todayISO,
  type Availability,
  type Exam,
  type StudySession,
  type Subject,
  type Topic,
} from "./planner";

export type PlannerData = {
  subjects: Subject[];
  topics: Topic[];
  exams: Exam[];
  availability: Availability[];
  sessions: StudySession[];
};

export const DEFAULT_AVAILABILITY: Availability[] = [
  { weekday: 0, minutes: 120 },
  { weekday: 1, minutes: 60 },
  { weekday: 2, minutes: 60 },
  { weekday: 3, minutes: 60 },
  { weekday: 4, minutes: 60 },
  { weekday: 5, minutes: 45 },
  { weekday: 6, minutes: 120 },
];

const SUBJECT_COLUMNS = "id, name, color, short_code, notes";
const TOPIC_COLUMNS =
  "id, subject_id, title, confidence, estimated_minutes, syllabus_code, notes, last_revised, revision_count";

export async function fetchPlannerData(): Promise<PlannerData> {
  const [subjects, topics, exams, availability, sessions] = await Promise.all([
    supabase.from("subjects").select(SUBJECT_COLUMNS).order("name"),
    supabase.from("topics").select(TOPIC_COLUMNS).order("created_at"),
    supabase.from("exams").select("id, subject_id, title, exam_date").order("exam_date"),
    supabase.from("availability").select("weekday, minutes").order("weekday"),
    supabase
      .from("sessions")
      .select(
        "id, subject_id, topic_id, scheduled_date, duration_minutes, status, priority, reschedule_count",
      )
      .order("priority", { ascending: false }),
  ]);

  const error =
    subjects.error || topics.error || exams.error || availability.error || sessions.error;
  if (error) throw error;

  return {
    subjects: (subjects.data ?? []) as Subject[],
    topics: (topics.data ?? []) as Topic[],
    exams: exams.data ?? [],
    availability: (availability.data ?? []) as Availability[],
    sessions: (sessions.data ?? []) as StudySession[],
  };
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw error ?? new Error("Not signed in");
  return data.user.id;
}

export async function generateTodaysSessions(data: PlannerData): Promise<number> {
  const date = todayISO();
  const plan = buildDayPlan({
    date,
    topics: data.topics,
    exams: data.exams,
    availability: data.availability.length ? data.availability : DEFAULT_AVAILABILITY,
    existing: data.sessions,
  });
  if (!plan.length) return 0;
  const user_id = await currentUserId();
  const { error } = await supabase.from("sessions").insert(plan.map((p) => ({ ...p, user_id })));
  if (error) throw error;
  return plan.length;
}

/**
 * Atomic revision completion: marks the session completed, stamps the topic as
 * revised, increments revision_count and (only when the student explicitly
 * chose one) saves a new confidence.
 *
 * The database function performs the `planned -> completed` transition
 * atomically and only touches the topic when that transition actually
 * happened, so double taps, retries and replayed requests can never increment
 * revision_count twice. Returns false when the session was already finished.
 */
export async function completeRevisionSession(args: {
  sessionId: string;
  confidence?: number | null;
}): Promise<boolean> {
  const { data, error } = await supabase.rpc("complete_revision_session", {
    p_session_id: args.sessionId,
    ...(typeof args.confidence === "number" ? { p_confidence: args.confidence } : {}),
  });
  if (error) throw error;
  return data !== false;
}

export async function resetSession(sessionId: string) {
  const { error } = await supabase
    .from("sessions")
    .update({ status: "planned" })
    .eq("id", sessionId);
  if (error) throw error;
}

/**
 * Marks a session missed and re-books the same topic on the next study day that
 * still has room strictly before the subject's exam.
 *
 * The client only *proposes* the replacement day (using the shared planner
 * rules); the database performs the miss + rebook in a single atomic
 * transaction, re-validates availability, load and the exam boundary from its
 * own data, and enforces "one original -> at most one replacement" with a
 * unique index. Double taps, retries and replayed requests therefore return the
 * existing replacement instead of creating a second one.
 */
export async function missSession(
  sessionId: string,
  data: PlannerData,
): Promise<{ rescheduledTo: string | null; alreadyHandled?: boolean; noSlot?: boolean }> {
  const session = data.sessions.find((s) => s.id === sessionId);
  if (!session) throw new Error("Session not found");

  const exam = nextExamBySubject(data.exams).get(session.subject_id);
  const availability = data.availability.length ? data.availability : DEFAULT_AVAILABILITY;
  const date = findRedistributionDate({
    session,
    examDate: exam?.exam_date,
    availability,
    allSessions: data.sessions.filter((s) => s.id !== sessionId),
  });

  const { data: result, error } = await supabase.rpc("miss_session_and_reschedule", {
    p_session_id: sessionId,
    p_today: todayISO(),
    ...(date ? { p_replacement_date: date } : {}),
  });
  if (error) throw error;

  const payload = (result ?? {}) as { outcome?: string; rescheduled_to?: string | null };
  return {
    rescheduledTo: payload.rescheduled_to ?? null,
    alreadyHandled:
      payload.outcome === "already_handled" || payload.outcome === "already_rescheduled",
    noSlot: payload.outcome === "no_slot",
  };
}

/**
 * Manual override: pull a rescheduled future session back to today.
 * The database re-checks ownership, planned status, the future date and the
 * exam boundary, and only ever UPDATEs the existing row — never inserts a copy,
 * so repeated calls are safe. `override` is the student's deliberate
 * "Add anyway" choice and lets today exceed configured availability.
 */
export type MoveToTodayResult = {
  outcome: "moved" | "already_today" | "full" | "duplicate";
  remaining?: number | undefined;
};

export async function moveSessionToToday(
  sessionId: string,
  override = false,
): Promise<MoveToTodayResult> {
  const { data, error } = await supabase.rpc("move_session_to_today", {
    p_session_id: sessionId,
    p_today: todayISO(),
    p_override: override,
  });
  if (error) throw error;
  const payload = (data ?? {}) as { outcome?: string; remaining?: number };
  return {
    outcome: (payload.outcome as MoveToTodayResult["outcome"]) ?? "moved",
    remaining: payload.remaining,
  };
}

/* ----------------------------------------------------------------- subjects */

export type SubjectInput = {
  name: string;
  color: string;
  short_code?: string | null;
  notes?: string | null;
};

export async function addSubject(input: SubjectInput) {
  const user_id = await currentUserId();
  const { error } = await supabase.from("subjects").insert({
    user_id,
    name: input.name,
    color: input.color,
    short_code: input.short_code?.trim() || null,
    notes: input.notes?.trim() || null,
  });
  if (error) throw error;
}

export async function updateSubject(id: string, input: Partial<SubjectInput>) {
  const { error } = await supabase
    .from("subjects")
    .update({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.short_code !== undefined ? { short_code: input.short_code?.trim() || null } : {}),
      ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
    })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteSubject(id: string) {
  const { error } = await supabase.from("subjects").delete().eq("id", id);
  if (error) throw error;
}

/* ------------------------------------------------------------------- topics */

export type TopicInput = {
  subject_id: string;
  title: string;
  confidence: number;
  estimated_minutes: number;
  syllabus_code?: string | null;
  notes?: string | null;
};

export async function addTopic(input: TopicInput) {
  const user_id = await currentUserId();
  const { error } = await supabase.from("topics").insert({
    user_id,
    subject_id: input.subject_id,
    title: input.title,
    confidence: input.confidence,
    estimated_minutes: input.estimated_minutes,
    syllabus_code: input.syllabus_code?.trim() || null,
    notes: input.notes?.trim() || null,
  });
  if (error) throw error;
}

export async function updateTopic(id: string, input: Partial<Omit<TopicInput, "subject_id">>) {
  const { error } = await supabase
    .from("topics")
    .update({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.confidence !== undefined ? { confidence: input.confidence } : {}),
      ...(input.estimated_minutes !== undefined
        ? { estimated_minutes: input.estimated_minutes }
        : {}),
      ...(input.syllabus_code !== undefined
        ? { syllabus_code: input.syllabus_code?.trim() || null }
        : {}),
      ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
    })
    .eq("id", id);
  if (error) throw error;
}

export async function updateTopicConfidence(id: string, confidence: number) {
  const { error } = await supabase.from("topics").update({ confidence }).eq("id", id);
  if (error) throw error;
}

/** Deletes the topic's sessions first, respecting the sessions -> topics FK. */
export async function deleteTopic(id: string) {
  const { error: sessionError } = await supabase.from("sessions").delete().eq("topic_id", id);
  if (sessionError) throw sessionError;
  const { error } = await supabase.from("topics").delete().eq("id", id);
  if (error) throw error;
}

/* -------------------------------------------------------------------- exams */

export async function addExam(subject_id: string, title: string, exam_date: string) {
  const user_id = await currentUserId();
  const { error } = await supabase.from("exams").insert({ user_id, subject_id, title, exam_date });
  if (error) throw error;
}

export async function deleteExam(id: string) {
  const { error } = await supabase.from("exams").delete().eq("id", id);
  if (error) throw error;
}

export async function saveAvailability(entries: Availability[]) {
  const user_id = await currentUserId();
  const { error } = await supabase.from("availability").upsert(
    entries.map((e) => ({ ...e, user_id })),
    { onConflict: "user_id,weekday" },
  );
  if (error) throw error;
}

export type { Availability, Exam, StudySession, Subject, Topic };
