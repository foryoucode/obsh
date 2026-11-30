// The active Rudi PersonalApp uses ts-fsrs 5.4.2 and a two-success drill.
// Adaptation for theory: ratings are self-reported and never exam marks.
import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
} from "ts-fsrs";
const DAY = 86400000,
  OFFSET = 3 * 3600000;
export const MEMORY_VERSION = 2;
export const memoryDay = (date = new Date()) =>
  new Date(+new Date(date) + OFFSET).toISOString().slice(0, 10);
export const shiftMemoryDay = (key, n) =>
  new Date(Date.parse(key + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
export const memoryMidnight = (key) => new Date(key + "T00:00:00+03:00");
export const memoryDaysBetween = (a, b) =>
  Math.round(
    (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY,
  );
const modelTime = (date) => new Date(+new Date(date) + OFFSET);
export const memoryMaxInterval = (date = new Date()) => {
  const day = memoryDay(date);
  return day < "2027-02-01" || (day >= "2027-05-01" && day < "2027-06-01")
    ? 14
    : 30;
};
const scheduler = (date, fuzz = false) =>
  fsrs(
    generatorParameters({
      request_retention: 0.95,
      maximum_interval: memoryMaxInterval(date),
      enable_fuzz: fuzz,
      enable_short_term: false,
      learning_steps: [],
      relearning_steps: [],
    }),
  );
export function freshMemoryCard(id, now = new Date()) {
  return {
    id,
    state: "new",
    stability: 0,
    difficulty: 0,
    intervalDays: 0,
    dueDate: now.toISOString(),
    lastReviewed: null,
    repetitions: 0,
    lapses: 0,
    history: [],
    schedulerVersion: MEMORY_VERSION,
  };
}
function toModel(card, now) {
  if (!card.lastReviewed || card.state === "new")
    return createEmptyCard(modelTime(now));
  return {
    due: modelTime(card.dueDate),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: Math.max(
      0,
      memoryDaysBetween(memoryDay(card.lastReviewed), memoryDay(now)),
    ),
    scheduled_days: card.intervalDays,
    learning_steps: card.learningSteps || 0,
    reps: card.history.length,
    lapses: card.lapses,
    state:
      card.fsrsState ??
      (card.state === "learning" ? State.Learning : State.Review),
    last_review: modelTime(card.lastReviewed),
  };
}
export function isMemoryDue(card, now = new Date()) {
  return (
    !card?.lastReviewed ||
    card.state === "new" ||
    card.intervalDays === 0 ||
    memoryDay(card.dueDate) <= memoryDay(now)
  );
}
export function firstMemoryAttempts(card) {
  const days = new Map();
  for (const h of card?.history || []) {
    const day = memoryDay(h.date);
    if (!days.has(day)) days.set(day, h);
  }
  return [...days.values()];
}
export function isMemoryMastered(card) {
  if (!card?.history?.length) return false;
  const failed = card.history.filter((h) => !h.correct).at(-1);
  const since = failed ? memoryDay(failed.date) : "";
  const correct = firstMemoryAttempts(card).filter(
    (h) => h.correct && memoryDay(h.date) > since,
  );
  return (
    correct.length >= 3 &&
    memoryDaysBetween(
      memoryDay(correct[0].date),
      memoryDay(correct.at(-1).date),
    ) >= 21 &&
    card.history.at(-1).correct
  );
}
export function scheduleMemory(card, grade, now = new Date(), options = {}) {
  if (![1, 2, 3, 4].includes(grade))
    throw new Error("Некорректная оценка карточки.");
  const correct = options.correct ?? grade !== Rating.Again;
  const rating = correct ? Math.max(Rating.Hard, grade) : Rating.Again;
  const practice =
    !!options.practice ||
    ((options.mode || "daily") !== "daily" &&
      correct &&
      card.state !== "new" &&
      !isMemoryDue(card, now));
  const next = practice
    ? toModel(card, now)
    : scheduler(now, options.fuzz ?? false).next(
        toModel(card, now),
        modelTime(now),
        rating,
      ).card;
  const interval = practice
    ? card.intervalDays
    : Math.max(1, Math.min(memoryMaxInterval(now), next.scheduled_days));
  const result = {
    ...card,
    schedulerVersion: MEMORY_VERSION,
    fsrsState: next.state,
    learningSteps: next.learning_steps,
    stability: next.stability,
    difficulty: next.difficulty,
    intervalDays: interval,
    dueDate: practice
      ? card.dueDate
      : memoryMidnight(shiftMemoryDay(memoryDay(now), interval)).toISOString(),
    lastReviewed: practice ? card.lastReviewed : now.toISOString(),
    repetitions: correct ? card.repetitions + 1 : 0,
    lapses: card.lapses + (correct ? 0 : 1),
    state: practice
      ? card.state
      : next.state === State.Review
        ? "review"
        : "learning",
    history: [
      ...card.history,
      {
        date: now.toISOString(),
        grade: rating,
        correct,
        practice,
        mode: options.mode || "daily",
        draft: options.draft || "",
        self: true,
      },
    ],
  };
  if (practice && !correct) {
    result.intervalDays = 1;
    result.dueDate = memoryMidnight(
      shiftMemoryDay(memoryDay(now), 1),
    ).toISOString();
  }
  if (result.state === "review" || result.state === "mastered")
    result.state = isMemoryMastered(result) ? "mastered" : "review";
  return result;
}
export function createMemoryDrill(ids, now = new Date(), scope = "daily") {
  return {
    version: MEMORY_VERSION,
    ids: [...new Set(ids)],
    index: 0,
    correct: 0,
    attempts: 0,
    streaks: {},
    completed: [],
    day: memoryDay(now),
    scope,
    flipped: false,
    draft: "",
    result: null,
  };
}
export function recordMemoryDrill(drill, correct) {
  const id = drill.ids[drill.index];
  if (!id) return drill;
  const streak = correct ? (drill.streaks[id] || 0) + 1 : 0;
  const ids = [...drill.ids],
    completed = [...drill.completed];
  if (streak >= 2) {
    if (!completed.includes(id)) completed.push(id);
  } else ids.push(id);
  return {
    ...drill,
    ids,
    completed,
    streaks: { ...drill.streaks, [id]: streak },
    correct: drill.correct + (correct ? 1 : 0),
    attempts: drill.attempts + 1,
  };
}
export function finishMemoryToday(drill) {
  const id = drill.ids[drill.index];
  return {
    ...drill,
    ids: [
      ...drill.ids.slice(0, drill.index + 1),
      ...drill.ids.slice(drill.index + 1).filter((x) => x !== id),
    ],
    completed: drill.completed.includes(id)
      ? drill.completed
      : [...drill.completed, id],
  };
}
export function resumeMemoryRounds(drill) {
  const end = drill.index + (drill.result ? 1 : 0),
    prefix = drill.ids.slice(0, end),
    counts = new Map(),
    ranks = new Map([...new Set(drill.ids)].map((id, i) => [id, i]));
  for (const id of prefix) counts.set(id, (counts.get(id) || 0) + 1);
  const tail = drill.ids.slice(end).map((id) => {
    const round = counts.get(id) || 0;
    counts.set(id, round + 1);
    return { id, round };
  });
  tail.sort((a, b) => a.round - b.round || ranks.get(a.id) - ranks.get(b.id));
  return { ...drill, ids: [...prefix, ...tail.map((x) => x.id)] };
}
export function migrateMemory(progress, cards, now = new Date()) {
  const memoryCards = { ...(progress.memoryCards || {}) };
  let changed = false;
  for (const item of cards) {
    const legacy = progress.reviews["c:" + item.id];
    if (memoryCards[item.id] || !legacy?.last) continue;
    const at = new Date(legacy.last);
    if (!Number.isFinite(+at)) continue;
    const quality =
      legacy.rating === "again" ? 1 : legacy.rating === "easy" ? 4 : 3;
    const seeded = scheduleMemory(freshMemoryCard(item.id, at), quality, at);
    memoryCards[item.id] = {
      ...seeded,
      dueDate: new Date(legacy.due).toISOString(),
      intervalDays: legacy.interval,
      lastReviewed: at.toISOString(),
      history: seeded.history.map((h) => ({ ...h, legacy: true })),
    };
    changed = true;
  }
  return changed || !progress.memoryCards
    ? { ...progress, memoryCards, cardSession: progress.cardSession || null }
    : progress;
}
export function memoryStats(
  cards,
  progress,
  now = new Date(),
  scopeCards = cards,
) {
  const today = memoryDay(now),
    all = progress.memoryCards || {},
    quota = Math.max(
      1,
      Math.min(20, Number(progress.settings?.newCardsPerDay) || 5),
    );
  const introduced = cards.filter(
    (c) =>
      all[c.id]?.history?.length &&
      memoryDay(all[c.id].history[0].date) === today,
  ).length;
  const fresh = scopeCards.filter((c) => !all[c.id]?.history?.length);
  const due = scopeCards
    .filter((c) => all[c.id]?.history?.length && isMemoryDue(all[c.id], now))
    .sort(
      (a, b) =>
        Number(memoryDay(all[b.id].dueDate) < today) -
          Number(memoryDay(all[a.id].dueDate) < today) ||
        (all[b.id].lapses || 0) - (all[a.id].lapses || 0),
    );
  const unseen = fresh.slice(0, Math.max(0, quota - introduced));
  return {
    newCount: unseen.length,
    newRemaining: fresh.length,
    quota,
    introduced,
    dueCount: due.length,
    overdue: due.filter((c) => memoryDay(all[c.id].dueDate) < today).length,
    mastered: scopeCards.filter((c) => isMemoryMastered(all[c.id])).length,
    queue: [...due, ...unseen].map((c) => c.id),
    dueIds: due.map((c) => c.id),
  };
}
export function recordMemoryRating(progress, item, grade, now = new Date()) {
  const drill = progress.cardSession;
  if (!drill || drill.result) return progress;
  const id = drill.ids[drill.index];
  if (id !== item.id) return progress;
  const before = progress.memoryCards?.[id] || freshMemoryCard(id, now),
    practice = drill.ids.slice(0, drill.index).includes(id);
  const next = scheduleMemory(before, grade, now, {
    practice,
    mode: drill.scope === "daily" ? "daily" : "extra",
    draft: drill.draft,
    fuzz: true,
  });
  const recorded = recordMemoryDrill(drill, grade !== 1);
  return {
    ...progress,
    memoryCards: { ...progress.memoryCards, [id]: next },
    reviews: {
      ...progress.reviews,
      ["c:" + id]: {
        kind: "card",
        itemId: id,
        topic: item.topic,
        interval: next.intervalDays,
        due: +new Date(next.dueDate),
        last: +now,
        repetitions: next.repetitions,
        rating:
          grade === 1
            ? "again"
            : grade === 2
              ? "hard"
              : grade === 4
                ? "easy"
                : "good",
      },
    },
    cardSession: {
      ...recorded,
      result: {
        correct: grade !== 1,
        grade,
        dueDate: next.dueDate,
        practice: next.history.at(-1).practice,
      },
      flipped: true,
    },
  };
}
export function advanceMemoryDrill(progress, excellent = false) {
  const drill = progress.cardSession;
  if (!drill?.result) return progress;
  const next =
    excellent && drill.result.correct ? finishMemoryToday(drill) : drill;
  return {
    ...progress,
    cardSession: {
      ...next,
      index: next.index + 1,
      flipped: false,
      draft: "",
      result: null,
    },
  };
}
export function validateMemory(progress, course) {
  const known = new Set((course.cards || []).map((c) => c.id)),
    all = progress.memoryCards || {};
  const stamp = (s) =>
    typeof s === "string" && s.length >= 10 && Number.isFinite(+new Date(s));
  const integer = (n) => Number.isInteger(n) && n >= 0;
  if (!all || typeof all !== "object" || Array.isArray(all))
    throw new Error("Повреждено расписание карточек.");
  for (const [id, c] of Object.entries(all)) {
    if (
      !known.has(id) ||
      !c ||
      c.id !== id ||
      !["new", "learning", "review", "mastered"].includes(c.state) ||
      !Array.isArray(c.history) ||
      c.history.length > 5000 ||
      !stamp(c.dueDate) ||
      (c.lastReviewed !== null && !stamp(c.lastReviewed)) ||
      !Number.isFinite(c.stability) ||
      c.stability < 0 ||
      !Number.isFinite(c.difficulty) ||
      c.difficulty < 0 ||
      c.difficulty > 10 ||
      !Number.isFinite(c.intervalDays) ||
      c.intervalDays < 0 ||
      !integer(c.repetitions) ||
      !integer(c.lapses) ||
      (c.fsrsState !== undefined && ![0, 1, 2, 3].includes(c.fsrsState)) ||
      c.history.some(
        (h) =>
          !h ||
          !stamp(h.date) ||
          typeof h.correct !== "boolean" ||
          ![1, 2, 3, 4].includes(h.grade),
      )
    )
      throw new Error("Повреждены данные карточки.");
  }
  const s = progress.cardSession;
  if (
    s &&
    (s.version !== MEMORY_VERSION ||
      !Array.isArray(s.ids) ||
      !s.ids.length ||
      s.ids.length > 10000 ||
      s.ids.some((id) => !known.has(id)) ||
      !integer(s.index) ||
      s.index > s.ids.length ||
      !integer(s.correct) ||
      !integer(s.attempts) ||
      !Array.isArray(s.completed) ||
      s.completed.some((id) => !s.ids.includes(id)) ||
      !s.streaks ||
      typeof s.streaks !== "object" ||
      Object.entries(s.streaks).some(
        ([id, n]) => !s.ids.includes(id) || !integer(n),
      ) ||
      !["daily", "extra"].includes(s.scope) ||
      typeof s.flipped !== "boolean" ||
      typeof s.draft !== "string" ||
      (s.result &&
        (typeof s.result.correct !== "boolean" ||
          ![1, 2, 3, 4].includes(s.result.grade) ||
          !stamp(s.result.dueDate))))
  )
    throw new Error("Повреждена сессия карточек.");
  return {
    ...progress,
    memoryCards: all,
    cardSession: s ? resumeMemoryRounds(s) : null,
  };
}
