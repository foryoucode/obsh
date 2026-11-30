import test from "node:test";
import assert from "node:assert/strict";
import { EMPTY_PROGRESS, validateProgress } from "../src/engine.mjs";
import {
  memoryDay,
  memoryMaxInterval,
  memoryMidnight,
  freshMemoryCard,
  scheduleMemory,
  createMemoryDrill,
  recordMemoryDrill,
  finishMemoryToday,
  resumeMemoryRounds,
  isMemoryMastered,
  memoryStats,
  recordMemoryRating,
  advanceMemoryDrill,
} from "../src/memory.mjs";
const date = (s) => new Date(s + "T12:00:00+03:00");
const course = {
  topics: [{ id: "truth" }],
  questions: [],
  cards: [
    { id: "a", topic: "truth" },
    { id: "b", topic: "truth" },
  ],
  studyPlan: { units: [{ id: "plan-01" }] },
};
test("Moscow calendar midnight and the Rudi seasonal caps", () => {
  assert.equal(memoryDay(new Date("2026-11-30T21:00:00Z")), "2026-12-01");
  assert.equal(
    memoryMidnight("2026-12-01").toISOString(),
    "2026-11-30T21:00:00.000Z",
  );
  assert.equal(memoryMaxInterval(date("2027-01-31")), 14);
  assert.equal(memoryMaxInterval(date("2027-02-01")), 30);
  assert.equal(memoryMaxInterval(date("2027-05-01")), 14);
  assert.equal(memoryMaxInterval(date("2027-06-01")), 30);
});
test("two complete rounds and mistake resets two-success streak", () => {
  let s = createMemoryDrill(["a", "b", "c"]);
  for (const id of ["a", "b", "c"]) {
    assert.equal(s.ids[s.index], id);
    s = recordMemoryDrill(s, true);
    s.index++;
  }
  assert.deepEqual(s.ids, ["a", "b", "c", "a", "b", "c"]);
  assert.deepEqual(s.completed, []);
  s = recordMemoryDrill(s, false);
  s.index++;
  assert.equal(s.streaks.a, 0);
  for (const id of ["b", "c"]) {
    assert.equal(s.ids[s.index], id);
    s = recordMemoryDrill(s, true);
    s.index++;
  }
  assert.deepEqual(s.completed, ["b", "c"]);
  assert.equal(s.ids[s.index], "a");
  s = recordMemoryDrill(s, true);
  s.index++;
  assert.equal(s.completed.includes("a"), false);
  s = recordMemoryDrill(s, true);
  s.index++;
  assert.equal(s.index, s.ids.length);
  assert.deepEqual(s.completed, ["b", "c", "a"]);
});
test("same-session confirmations preserve FSRS strength and scheduled due", () => {
  const now = date("2026-11-30"),
    first = scheduleMemory(freshMemoryCard("a", now), 3, now);
  const confirm = scheduleMemory(first, 4, new Date(+now + 60000), {
    practice: true,
  });
  for (const key of [
    "stability",
    "difficulty",
    "intervalDays",
    "dueDate",
    "lastReviewed",
  ])
    assert.equal(confirm[key], first[key], key);
  assert.equal(confirm.history.length, 2);
  assert.equal(isMemoryMastered(confirm), false);
  const failed = scheduleMemory(confirm, 1, new Date(+now + 120000), {
    practice: true,
  });
  assert.equal(failed.stability, first.stability);
  assert.equal(failed.intervalDays, 1);
  assert.equal(memoryDay(failed.dueDate), "2026-12-01");
  assert.equal(failed.repetitions, 0);
});
test("extra correct future practice does not postpone; true delayed retrieval updates", () => {
  const now = date("2027-02-03");
  const c = scheduleMemory(freshMemoryCard("a", now), 4, now);
  assert.ok(c.intervalDays >= 1);
  const extra = scheduleMemory(c, 4, new Date(+now + 1000), { mode: "extra" });
  assert.equal(extra.dueDate, c.dueDate);
  assert.equal(extra.stability, c.stability);
  const due = scheduleMemory(c, 3, new Date(+new Date(c.dueDate) + 3600000));
  assert.ok(due.stability > c.stability);
});
test("Hard is correct but a failed answer overrides a favorable grade", () => {
  const now = date("2026-11-30");
  const c = freshMemoryCard("a", now);
  assert.equal(scheduleMemory(c, 2, now).history[0].correct, true);
  assert.equal(
    scheduleMemory(c, 4, now, { correct: false }).history[0].grade,
    1,
  );
});
test("excellent only removes remaining repeats today, does not prove mastery", () => {
  let s = recordMemoryDrill(createMemoryDrill(["a", "b"]), true);
  s = finishMemoryToday(s);
  assert.deepEqual(s.ids, ["a", "b"]);
  assert.deepEqual(s.completed, ["a"]);
});
test("resume groups remaining repetitions by round without changing answered prefix", () => {
  const s = {
    ...createMemoryDrill(["a", "b", "c"]),
    ids: ["a", "b", "c", "a", "a", "b", "c"],
    index: 2,
    result: { correct: true },
  };
  assert.deepEqual(resumeMemoryRounds(s).ids, [
    "a",
    "b",
    "c",
    "a",
    "b",
    "c",
    "a",
  ]);
  assert.equal(resumeMemoryRounds(s).index, 2);
});
test("mastery needs three distinct first attempts spanning 21 days after last failure", () => {
  let c = freshMemoryCard("a", date("2026-11-01"));
  for (const day of ["2026-11-01", "2026-11-11", "2026-11-22"])
    c = scheduleMemory(c, 3, date(day));
  assert.equal(isMemoryMastered(c), true);
  c = scheduleMemory(c, 1, date("2026-11-22"), { practice: true });
  c = scheduleMemory(c, 3, date("2026-11-22"), { practice: true });
  assert.equal(isMemoryMastered(c), false);
  for (const day of ["2026-11-23", "2026-12-04", "2026-12-14"])
    c = scheduleMemory(c, 3, date(day));
  assert.equal(isMemoryMastered(c), true);
});
test("new quota is global even inside a topic filter", () => {
  const now = date("2026-11-30"),
    p = EMPTY_PROGRESS();
  p.settings.newCardsPerDay = 1;
  p.memoryCards.a = scheduleMemory(freshMemoryCard("a", now), 3, now);
  const stats = memoryStats(course.cards, p, now, [course.cards[1]]);
  assert.equal(stats.newCount, 0);
  assert.equal(stats.introduced, 1);
});
test("old backups migrate without losing due dates or inventing mastery history", () => {
  const p = EMPTY_PROGRESS();
  delete p.memoryCards;
  delete p.cardSession;
  delete p.planState;
  p.reviews["c:a"] = {
    kind: "card",
    itemId: "a",
    topic: "truth",
    last: +date("2026-11-29"),
    due: +date("2026-12-02"),
    interval: 3,
    repetitions: 5,
    rating: "easy",
  };
  const restored = validateProgress(p, course);
  assert.equal(+new Date(restored.memoryCards.a.dueDate), p.reviews["c:a"].due);
  assert.equal(restored.memoryCards.a.history.length, 1);
  assert.equal(isMemoryMastered(restored.memoryCards.a), false);
});
test("encrypted backup payload restores answered session and notes, preventing duplicate rating", () => {
  let p = {
    ...EMPTY_PROGRESS(),
    cardSession: createMemoryDrill(["a", "b"]),
    notes: { "plan:plan-01:summary": "мой ответ" },
    planState: { activeId: "plan-01", checks: { "plan-01": { read: true } } },
  };
  p = recordMemoryRating(p, course.cards[0], 3, date("2026-11-30"));
  const restored = validateProgress(JSON.parse(JSON.stringify(p)), course);
  assert.equal(restored.cardSession.result.grade, 3);
  assert.equal(restored.cardSession.index, 0);
  assert.equal(restored.notes["plan:plan-01:summary"], "мой ответ");
  assert.equal(restored.planState.checks["plan-01"].read, true);
  assert.deepEqual(recordMemoryRating(restored, course.cards[0], 3), restored);
  const next = advanceMemoryDrill(restored);
  assert.equal(next.cardSession.ids[next.cardSession.index], "b");
  assert.equal(next.attempts.length, 0);
});
test("malformed backups reject invalid FSRS history and session references", () => {
  const p = EMPTY_PROGRESS();
  p.memoryCards.a = {
    ...freshMemoryCard("a"),
    history: [{ date: "no", grade: 3, correct: true }],
  };
  assert.throws(() => validateProgress(p, course));
  assert.throws(() =>
    validateProgress(
      { ...EMPTY_PROGRESS(), cardSession: createMemoryDrill(["unknown"]) },
      course,
    ),
  );
  assert.throws(() =>
    validateProgress(
      { ...EMPTY_PROGRESS(), planState: { activeId: "unknown", checks: {} } },
      course,
    ),
  );
});
