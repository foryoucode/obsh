import test from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_PROGRESS,
  DAY,
  checkAnswer,
  nextReview,
  recordAttempt,
  topicEvidence,
  sessionQuestions,
  validateProgress,
  rateCard,
  dayKey,
} from "../src/engine.mjs";
const course = {
  topics: [{ id: "truth" }],
  questions: [
    { id: "q1", topic: "truth", type: "multi", answer: ["1", "3"] },
    { id: "q2", topic: "truth", type: "open" },
    { id: "q3", topic: "truth", type: "single", answer: "0" },
  ],
};
test("multiple choice requires exact set, ignoring order and duplicate clicks", () => {
  const q = course.questions[0];
  assert.equal(checkAnswer(q, ["3", "1"]), true);
  assert.equal(checkAnswer(q, ["1"]), false);
  assert.equal(checkAnswer(q, ["1", "2", "3"]), false);
  assert.equal(checkAnswer(q, ["1", "1", "3"]), true);
});
test("short answers normalize speech-safe punctuation, matching ignores spaces", () => {
  assert.equal(
    checkAnswer(
      { type: "short", answer: "правоспособность" },
      " Правоспособность. ",
    ),
    true,
  );
  assert.equal(checkAnswer({ type: "matching", answer: "231" }, "2 3 1"), true);
  assert.equal(checkAnswer({ type: "open" }, "whatever"), null);
});
test("failed retrieval returns next day, not inside the same short session", () => {
  const now = 1000;
  const failed = nextReview({ repetitions: 4 }, "again", now);
  assert.equal(failed.due, now + DAY);
  assert.equal(failed.repetitions, 0);
  const first = nextReview(null, "good", now);
  const second = nextReview(first, "good", now + DAY);
  assert.equal(second.interval, 3);
  assert.equal(second.due, now + 4 * DAY);
});
test("hints and self-assessment do not become independent knowledge evidence", () => {
  let p = EMPTY_PROGRESS();
  p = recordAttempt(
    p,
    course.questions[0],
    { correct: true, hinted: true },
    100,
  );
  p = recordAttempt(p, course.questions[1], { correct: true, self: true }, 200);
  assert.equal(topicEvidence(p, "truth").correct, 0);
  assert.equal(topicEvidence(p, "truth").total, 1);
  assert.equal(p.reviews["q:q2"], undefined);
});
test("retention requires a successful unhinted answer after an actual delay", () => {
  let p = EMPTY_PROGRESS();
  const q = course.questions[2];
  p = recordAttempt(p, q, { correct: true }, 100);
  p = recordAttempt(p, q, { correct: true }, 101);
  assert.equal(topicEvidence(p, "truth").retained, 0);
  p = recordAttempt(p, q, { correct: true }, 100 + DAY);
  assert.equal(topicEvidence(p, "truth").retained, 1);
});
test("mistakes mode uses the latest objective answer", () => {
  let p = EMPTY_PROGRESS();
  p = recordAttempt(p, course.questions[2], { correct: false }, 100);
  assert.equal(sessionQuestions(course, p, { mode: "mistakes" }).length, 1);
  p = recordAttempt(p, course.questions[2], { correct: true }, 200);
  assert.equal(sessionQuestions(course, p, { mode: "mistakes" }).length, 0);
});
test("cards track self-ratings independently and imports reject unknown tasks", () => {
  let p = rateCard(
    EMPTY_PROGRESS(),
    { id: "c1", topic: "truth" },
    "good",
    1000,
  );
  assert.equal(p.attempts.length, 0);
  assert.equal(p.reviews["c:c1"].kind, "card");
  assert.equal(validateProgress(p, course).reviews["c:c1"].due, 1000 + DAY);
  assert.throws(() =>
    validateProgress(
      { ...p, attempts: [{ qid: "evil", at: 1, correct: true }] },
      course,
    ),
  );
  assert.throws(() =>
    validateProgress(
      { ...p, reviews: { x: { due: "not a date", kind: "card" } } },
      course,
    ),
  );
});
test("study day follows Moscow time across UTC midnight", () => {
  assert.equal(dayKey(Date.parse("2026-11-30T21:30:00Z")), "2026-12-01");
});
test("official partial credit treats one replaced multi-answer as one error", async () => {
  const { scoreObjective } = await import("../src/engine.mjs");
  const q = {
    type: "multi",
    answer: ["0", "1", "4"],
    maxPoints: 2,
    source: { kind: "official" },
  };
  assert.deepEqual(scoreObjective(q, ["0", "1", "4"]), { earned: 2, max: 2 });
  assert.equal(scoreObjective(q, ["0", "1", "3"]).earned, 1);
  assert.equal(scoreObjective(q, ["0", "1"]).earned, 1);
  assert.equal(scoreObjective(q, ["0", "2", "3"]).earned, 0);
  assert.equal(scoreObjective({ ...q, maxPoints: 1 }, ["0", "1"]).earned, 0);
  assert.equal(
    scoreObjective(
      {
        type: "matching",
        answer: "11222",
        maxPoints: 2,
        source: { kind: "official" },
      },
      "11221",
    ).earned,
    1,
  );
});
test("due reviews take priority over new items and future reviews", async () => {
  const { reviewRank } = await import("../src/engine.mjs");
  const now = Date.now();
  assert.ok(reviewRank({ due: now - 1 }, now) < reviewRank(undefined, now));
  assert.ok(reviewRank(undefined, now) < reviewRank({ due: now + DAY }, now));
  let p = recordAttempt(
    EMPTY_PROGRESS(),
    course.questions[2],
    { correct: true },
    now - 2 * DAY,
  );
  assert.equal(
    sessionQuestions(course, p, { mode: "objective", limit: 1 })[0].id,
    "q3",
  );
  assert.deepEqual(
    sessionQuestions(course, p, { mode: "due" }).map((q) => q.id),
    ["q3"],
  );
});
