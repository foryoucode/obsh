import { validateMemory, migrateMemory } from "./memory.mjs";
export const DAY = 86400000;
export const EMPTY_PROGRESS = () => ({
  version: 1,
  attempts: [],
  reviews: {},
  completed: [],
  opened: [],
  notes: {},
  session: null,
  memoryCards: {},
  cardSession: null,
  planState: { activeId: null, checks: {} },
  createdAt: Date.now(),
  settings: { dailyGoal: 5, newCardsPerDay: 5 },
});
export function normalize(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[.,!?:;«»"'()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function checkAnswer(question, value) {
  if (question.type === "open") return null;
  if (question.type === "multi") {
    const actual = [...new Set(Array.isArray(value) ? value : [])]
      .map(String)
      .sort();
    const expected = [...new Set(question.answer)].map(String).sort();
    return (
      actual.length === expected.length &&
      actual.every((v, i) => v === expected[i])
    );
  }
  if (question.type === "matching")
    return (
      normalize(value).replace(/\s/g, "") ===
      normalize(question.answer).replace(/\s/g, "")
    );
  if (question.type === "short")
    return [question.answer, ...(question.accept || [])].some(
      (v) => normalize(v) === normalize(value),
    );
  return String(value) === String(question.answer);
}
export function scoreObjective(question, value) {
  if (question.type === "open") return null;
  const max =
    question.source?.kind === "official" ? question.maxPoints || 1 : 1;
  if (checkAnswer(question, value)) return { earned: max, max };
  if (max === 2 && question.type === "multi") {
    const actual = new Set((Array.isArray(value) ? value : []).map(String));
    const expected = new Set(question.answer.map(String));
    const missing = [...expected].filter((x) => !actual.has(x)).length;
    const extra = [...actual].filter((x) => !expected.has(x)).length;
    return { earned: Math.max(missing, extra) === 1 ? 1 : 0, max };
  }
  if (max === 2 && question.type === "matching") {
    const actual = normalize(value).replace(/\s/g, ""),
      expected = String(question.answer);
    return {
      earned:
        actual.length === expected.length &&
        [...expected].filter((x, i) => x !== actual[i]).length === 1
          ? 1
          : 0,
      max,
    };
  }
  return { earned: 0, max };
}
export function nextReview(previous, rating, now = Date.now()) {
  // Self-reports remain separate from objectively checked answers. No immediate looping.
  const success = rating === "good" || rating === "easy";
  const repetitions = success ? (previous?.repetitions || 0) + 1 : 0;
  const intervals = [1, 3, 7, 16, 35, 70];
  const interval = success
    ? intervals[Math.min(repetitions - 1, intervals.length - 1)] *
      (rating === "easy" ? 1.4 : 1)
    : 1;
  return {
    repetitions,
    interval,
    due: now + interval * DAY,
    last: now,
    rating,
  };
}
export function recordAttempt(
  progress,
  question,
  { answer, correct, hinted = false, self = false },
  now = Date.now(),
) {
  const attempt = {
    id: crypto.randomUUID(),
    qid: question.id,
    topic: question.topic,
    at: now,
    correct: !!correct,
    hinted,
    self,
    kind: question.type,
    source: question.source?.kind || "author",
  };
  const reviews = { ...progress.reviews };
  if (!self)
    reviews["q:" + question.id] = {
      ...nextReview(
        reviews["q:" + question.id],
        correct && !hinted ? "good" : "again",
        now,
      ),
      kind: "question",
      itemId: question.id,
      topic: question.topic,
    };
  return {
    ...progress,
    attempts: [...progress.attempts, attempt].slice(-20000),
    reviews,
  };
}
export function rateCard(progress, card, rating, now = Date.now()) {
  return {
    ...progress,
    reviews: {
      ...progress.reviews,
      ["c:" + card.id]: {
        ...nextReview(progress.reviews["c:" + card.id], rating, now),
        kind: "card",
        itemId: card.id,
        topic: card.topic,
      },
    },
  };
}
export function dueReviews(progress, now = Date.now()) {
  return Object.values(progress.reviews)
    .filter((r) => r.due <= now)
    .sort((a, b) => a.due - b.due);
}
export function reviewRank(review, now = Date.now()) {
  return !review ? 1 : review.due <= now ? 0 : 2;
}
export function topicEvidence(progress, topic) {
  const attempts = progress.attempts.filter(
    (a) => a.topic === topic && !a.self,
  );
  const latest = new Map();
  for (const attempt of attempts) latest.set(attempt.qid, attempt);
  const values = [...latest.values()];
  const correct = values.filter((a) => a.correct && !a.hinted).length;
  const retained = values.filter(
    (a) =>
      a.correct &&
      !a.hinted &&
      attempts.some(
        (b) => b.qid === a.qid && b.correct && !b.hinted && a.at - b.at >= DAY,
      ),
  ).length;
  return {
    total: values.length,
    correct,
    retained,
    accuracy: values.length ? correct / values.length : null,
  };
}
export function recommendedTopics(course, progress) {
  const due = new Set(dueReviews(progress).map((r) => r.topic));
  return [...course.topics].sort((a, b) => {
    function score(t) {
      const e = topicEvidence(progress, t.id);
      return (
        (due.has(t.id) ? 80 : 0) +
        (t.priority || 0) +
        (e.accuracy === null ? 12 : (1 - e.accuracy) * 30) -
        (progress.completed.includes(t.id) ? 30 : 0)
      );
    }
    return score(b) - score(a);
  });
}
export function sessionQuestions(
  course,
  progress,
  { topic = null, number = null, mode = "mixed", limit = 5 } = {},
) {
  let pool = course.questions.filter(
    (q) =>
      (!topic || q.topic === topic) && (!number || q.examNumber === number),
  );
  if (mode === "objective") pool = pool.filter((q) => q.type !== "open");
  if (mode === "written") pool = pool.filter((q) => q.type === "open");
  if (mode === "official")
    pool = pool.filter((q) => q.source?.kind === "official");
  if (mode === "mistakes") {
    const latest = new Map();
    for (const a of progress.attempts.filter((a) => !a.self))
      latest.set(a.qid, a);
    pool = pool.filter((q) => latest.has(q.id) && !latest.get(q.id).correct);
  }
  if (mode === "due") {
    const ids = new Set(
      dueReviews(progress)
        .filter((r) => r.kind === "question")
        .map((r) => r.itemId),
    );
    pool = pool.filter((q) => ids.has(q.id));
  }
  const attempts = new Map();
  for (const a of progress.attempts) attempts.set(a.qid, a);
  return pool
    .sort((a, b) => {
      const aa = attempts.get(a.id),
        bb = attempts.get(b.id);
      return (
        reviewRank(progress.reviews["q:" + a.id]) -
          reviewRank(progress.reviews["q:" + b.id]) ||
        (aa ? (aa.correct ? 2 : 1) : 0) - (bb ? (bb.correct ? 2 : 1) : 0) ||
        (aa?.at || 0) - (bb?.at || 0)
      );
    })
    .slice(0, limit);
}
export function validateProgress(value, course) {
  if (
    !value ||
    value.version !== 1 ||
    !Array.isArray(value.attempts) ||
    !Array.isArray(value.completed) ||
    !value.reviews ||
    typeof value.reviews !== "object" ||
    Array.isArray(value.reviews)
  )
    throw new Error("Этот файл не похож на резервную копию прогресса.");
  if (value.attempts.length > 20000)
    throw new Error("В файле слишком много записей.");
  const allowed = new Set(course.questions.map((q) => q.id));
  if (
    value.attempts.some(
      (a) =>
        !a ||
        !allowed.has(a.qid) ||
        typeof a.correct !== "boolean" ||
        !Number.isFinite(a.at),
    )
  )
    throw new Error("В резервной копии есть некорректные ответы.");
  const topics = new Set(course.topics.map((t) => t.id));
  if (value.completed.some((t) => !topics.has(t)))
    throw new Error("В копии есть неизвестные темы.");
  for (const review of Object.values(value.reviews))
    if (
      !review ||
      !Number.isFinite(review.due) ||
      !Number.isFinite(review.interval) ||
      !["question", "card"].includes(review.kind)
    )
      throw new Error("Повреждены данные повторений.");
  const state = value.planState || { activeId: null, checks: {} };
  const units = new Set((course.studyPlan?.units || []).map((u) => u.id));
  if (
    typeof state !== "object" ||
    (state.activeId && !units.has(state.activeId)) ||
    (state.currentId && !units.has(state.currentId)) ||
    !state.checks ||
    typeof state.checks !== "object" ||
    Array.isArray(state.checks)
  )
    throw new Error("Повреждены отметки плана.");
  for (const [id, checks] of Object.entries(state.checks))
    if (
      !units.has(id) ||
      !checks ||
      typeof checks !== "object" ||
      Object.entries(checks).some(
        ([k, v]) =>
          !["read", "recall", "practice"].includes(k) || typeof v !== "boolean",
      )
    )
      throw new Error("Повреждены отметки шага.");
  const clean = {
    ...EMPTY_PROGRESS(),
    ...value,
    session: null,
    planState: state,
    settings: {
      dailyGoal: 5,
      ...value.settings,
      newCardsPerDay: Math.max(
        1,
        Math.min(20, Number(value.settings?.newCardsPerDay) || 5),
      ),
    },
    notes: Object.fromEntries(
      Object.entries(value.notes || {}).filter(
        ([k, v]) => typeof v === "string",
      ),
    ),
  };
  return migrateMemory(validateMemory(clean, course), course.cards || []);
}
export function dayKey(at) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(
    new Date(at),
  );
}
export function todayAttempts(progress, now = Date.now()) {
  return progress.attempts.filter((a) => dayKey(a.at) === dayKey(now));
}
