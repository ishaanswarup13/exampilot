import { describe, expect, it } from "vitest";
import {
  addDaysISO,
  availabilityMinutes,
  buildDayPlan,
  canStudyBeforeExam,
  checkMoveToToday,
  findRedistributionDate,
  occupiedMinutes,
  recencyFactor,
  remainingMinutes,
  topicPriority,
  urgencyFactor,
  type Availability,
  type Exam,
  type StudySession,
  type Topic,
} from "./planner";

const TODAY = "2026-03-01";

function makeTopic(overrides: Partial<Topic> = {}): Topic {
  return {
    id: "topic-1",
    subject_id: "subject-1",
    title: "Sample topic",
    confidence: 3,
    estimated_minutes: 30,
    syllabus_code: null,
    notes: null,
    last_revised: null,
    revision_count: 0,
    ...overrides,
  };
}

function makeExam(overrides: Partial<Exam> = {}): Exam {
  return {
    id: "exam-1",
    subject_id: "subject-1",
    title: "Paper 1",
    exam_date: "2026-04-01",
    ...overrides,
  };
}

function makeSession(overrides: Partial<StudySession> = {}): StudySession {
  return {
    id: "session-1",
    subject_id: "subject-1",
    topic_id: "topic-1",
    scheduled_date: TODAY,
    duration_minutes: 30,
    status: "planned",
    priority: 1,
    reschedule_count: 0,
    ...overrides,
  };
}

describe("1. weak topics outrank strong equivalent topics", () => {
  it("confidence 1 scores higher than confidence 5, all else equal", () => {
    const weak = topicPriority(makeTopic({ confidence: 1 }), "2026-04-01", TODAY);
    const strong = topicPriority(makeTopic({ confidence: 5 }), "2026-04-01", TODAY);
    expect(weak).toBeGreaterThan(strong);
  });
});

describe("2. exam urgency", () => {
  it("an exam in 2 days outranks an equivalent exam in 20 days", () => {
    const near = topicPriority(makeTopic(), "2026-03-03", TODAY);
    const far = topicPriority(makeTopic(), "2026-03-21", TODAY);
    expect(near).toBeGreaterThan(far);
  });
});

describe("3. recency for never-revised topics", () => {
  it("a never-revised topic gets the full recency boost", () => {
    expect(recencyFactor(makeTopic({ last_revised: null }))).toBe(1.5);
  });

  it("a topic revised today gets the minimum recency factor", () => {
    const now = new Date("2026-03-01T12:00:00Z");
    const topic = makeTopic({ last_revised: now.toISOString() });
    expect(recencyFactor(topic, now)).toBeCloseTo(1.0, 5);
  });

  it("recency saturates rather than diverging for very old topics", () => {
    const now = new Date("2026-03-01T00:00:00Z");
    const topic = makeTopic({ last_revised: "2020-01-01T00:00:00Z" });
    expect(recencyFactor(topic, now)).toBe(1.5);
  });
});

describe("4/5/6. capacity accounting by session status", () => {
  const sessions: StudySession[] = [
    makeSession({ id: "a", status: "planned", duration_minutes: 30 }),
    makeSession({ id: "b", status: "completed", duration_minutes: 20 }),
    makeSession({ id: "c", status: "missed", duration_minutes: 45 }),
  ];

  it("missed sessions do not consume daily capacity", () => {
    expect(occupiedMinutes(sessions, TODAY)).toBe(50); // 30 + 20, not +45
  });

  it("completed sessions do consume capacity", () => {
    const onlyCompleted = sessions.filter((s) => s.status === "completed");
    expect(occupiedMinutes(onlyCompleted, TODAY)).toBe(20);
  });

  it("planned sessions do consume capacity", () => {
    const onlyPlanned = sessions.filter((s) => s.status === "planned");
    expect(occupiedMinutes(onlyPlanned, TODAY)).toBe(30);
  });

  it("remainingMinutes subtracts occupied from available, floored at zero", () => {
    const availability: Availability[] = [
      { weekday: new Date(`${TODAY}T00:00:00`).getDay(), minutes: 40 },
    ];
    expect(remainingMinutes(sessions, availability, TODAY)).toBe(0); // 40 - 50 -> floored
  });
});

describe("7. daily availability is respected", () => {
  it("buildDayPlan never books more than the day's configured minutes", () => {
    const availability: Availability[] = [
      { weekday: new Date(`${TODAY}T00:00:00`).getDay(), minutes: 50 },
    ];
    const topics = [
      makeTopic({ id: "t1", confidence: 1, estimated_minutes: 30 }),
      makeTopic({ id: "t2", confidence: 1, estimated_minutes: 30 }),
      makeTopic({ id: "t3", confidence: 1, estimated_minutes: 30 }),
    ];
    const plan = buildDayPlan({ date: TODAY, topics, exams: [], availability, existing: [] });
    const used = plan.reduce((sum, p) => sum + p.duration_minutes, 0);
    expect(used).toBeLessThanOrEqual(50);
    expect(plan.length).toBe(1); // only one 30-minute topic fits in 50 minutes
  });

  it("zero availability books nothing", () => {
    const availability: Availability[] = [
      { weekday: new Date(`${TODAY}T00:00:00`).getDay(), minutes: 0 },
    ];
    const plan = buildDayPlan({
      date: TODAY,
      topics: [makeTopic()],
      exams: [],
      availability,
      existing: [],
    });
    expect(plan).toEqual([]);
  });
});

describe("8. sessions are not scheduled after exams", () => {
  it("canStudyBeforeExam rejects the exam day and anything after it", () => {
    expect(canStudyBeforeExam("2026-04-01", "2026-04-01")).toBe(false);
    expect(canStudyBeforeExam("2026-04-02", "2026-04-01")).toBe(false);
    expect(canStudyBeforeExam("2026-03-31", "2026-04-01")).toBe(true);
  });

  it("buildDayPlan excludes topics whose subject's exam is today or passed", () => {
    const availability: Availability[] = [
      { weekday: new Date(`${TODAY}T00:00:00`).getDay(), minutes: 120 },
    ];
    const topics = [makeTopic({ confidence: 1 })];
    const exams = [makeExam({ exam_date: TODAY })]; // exam is today
    const plan = buildDayPlan({ date: TODAY, topics, exams, availability, existing: [] });
    expect(plan).toEqual([]);
  });

  it("findRedistributionDate never returns a date on or after the exam", () => {
    const availability: Availability[] = Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      minutes: 60,
    }));
    const date = findRedistributionDate({
      session: makeSession({ duration_minutes: 30 }),
      examDate: addDaysISO(TODAY, 2),
      availability,
      allSessions: [],
      from: TODAY,
    });
    expect(date).not.toBeNull();
    expect(date! < addDaysISO(TODAY, 2)).toBe(true);
  });

  it("findRedistributionDate returns null when no slot exists before the exam", () => {
    const availability: Availability[] = Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      minutes: 0, // no capacity anywhere
    }));
    const date = findRedistributionDate({
      session: makeSession({ duration_minutes: 30 }),
      examDate: addDaysISO(TODAY, 5),
      availability,
      allSessions: [],
      from: TODAY,
    });
    expect(date).toBeNull();
  });
});

describe("9. topics without exams are handled safely", () => {
  it("urgencyFactor returns a small finite constant, never NaN or Infinity", () => {
    const value = urgencyFactor(undefined, TODAY);
    expect(Number.isFinite(value)).toBe(true);
    expect(Number.isNaN(value)).toBe(false);
    expect(value).toBeGreaterThan(0);
  });

  it("topicPriority never crashes or produces NaN/Infinity without an exam", () => {
    const value = topicPriority(makeTopic(), undefined, TODAY);
    expect(Number.isFinite(value)).toBe(true);
    expect(value).toBeGreaterThan(0);
  });

  it("buildDayPlan schedules exam-less topics without fabricating urgency", () => {
    const availability: Availability[] = [
      { weekday: new Date(`${TODAY}T00:00:00`).getDay(), minutes: 60 },
    ];
    const plan = buildDayPlan({
      date: TODAY,
      topics: [makeTopic({ estimated_minutes: 30 })],
      exams: [],
      availability,
      existing: [],
    });
    expect(plan.length).toBe(1);
    expect(Number.isFinite(plan[0]!.priority)).toBe(true);
  });
});

describe("10. zero-topic / zero-availability cases do not crash", () => {
  it("no topics -> empty plan", () => {
    const availability: Availability[] = [
      { weekday: new Date(`${TODAY}T00:00:00`).getDay(), minutes: 60 },
    ];
    expect(
      buildDayPlan({ date: TODAY, topics: [], exams: [], availability, existing: [] }),
    ).toEqual([]);
  });

  it("no availability configured for any weekday -> empty plan", () => {
    expect(
      buildDayPlan({
        date: TODAY,
        topics: [makeTopic()],
        exams: [],
        availability: [],
        existing: [],
      }),
    ).toEqual([]);
  });

  it("availabilityMinutes defaults to 0 for an unconfigured weekday", () => {
    expect(availabilityMinutes([], TODAY)).toBe(0);
  });
});

describe("11. existing sessions prevent duplicate scheduling", () => {
  it("a topic already booked (planned) today is not booked again", () => {
    const availability: Availability[] = [
      { weekday: new Date(`${TODAY}T00:00:00`).getDay(), minutes: 120 },
    ];
    const topic = makeTopic({ id: "dup", estimated_minutes: 30 });
    const existing = [makeSession({ topic_id: "dup", scheduled_date: TODAY, status: "planned" })];
    const plan = buildDayPlan({ date: TODAY, topics: [topic], exams: [], availability, existing });
    expect(plan).toEqual([]);
  });

  it("a topic whose only session that day was missed is free to be booked again", () => {
    const availability: Availability[] = [
      { weekday: new Date(`${TODAY}T00:00:00`).getDay(), minutes: 120 },
    ];
    const topic = makeTopic({ id: "dup", estimated_minutes: 30 });
    const existing = [makeSession({ topic_id: "dup", scheduled_date: TODAY, status: "missed" })];
    const plan = buildDayPlan({ date: TODAY, topics: [topic], exams: [], availability, existing });
    expect(plan.length).toBe(1);
  });
});

describe("checkMoveToToday", () => {
  const availability: Availability[] = [
    { weekday: new Date(`${TODAY}T00:00:00`).getDay(), minutes: 60 },
  ];

  it("rejects a session that is not planned", () => {
    const session = makeSession({ status: "completed", scheduled_date: addDaysISO(TODAY, 3) });
    const result = checkMoveToToday({
      session,
      exams: [],
      availability,
      allSessions: [session],
      today: TODAY,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects when the relevant exam is today or has passed", () => {
    const session = makeSession({ scheduled_date: addDaysISO(TODAY, 3) });
    const exams = [makeExam({ exam_date: TODAY })];
    const result = checkMoveToToday({
      session,
      exams,
      availability,
      allSessions: [session],
      today: TODAY,
    });
    expect(result.ok).toBe(false);
  });

  it("flags overflow when today's capacity is already used, without blocking the move", () => {
    const session = makeSession({
      id: "future",
      duration_minutes: 30,
      scheduled_date: addDaysISO(TODAY, 3),
    });
    const already = makeSession({ id: "today-1", duration_minutes: 60, scheduled_date: TODAY });
    const result = checkMoveToToday({
      session,
      exams: [],
      availability,
      allSessions: [session, already],
      today: TODAY,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.overflow).toBe(true);
      expect(result.remaining).toBe(0);
    }
  });

  it("allows a normal move when capacity is free", () => {
    const session = makeSession({ duration_minutes: 30, scheduled_date: addDaysISO(TODAY, 3) });
    const result = checkMoveToToday({
      session,
      exams: [],
      availability,
      allSessions: [session],
      today: TODAY,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.overflow).toBe(false);
  });
});
