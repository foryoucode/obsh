import test from "node:test";
import assert from "node:assert/strict";
import { planQuestions } from "../src/plan.mjs";
const course = {
  questions: ["a", "b", "c"].flatMap((topic) =>
    [0, 1, 2].map((n) => ({
      id: topic + n,
      topic,
      type: n === 2 ? "open" : "single",
      source: { kind: "author" },
    })),
  ),
};
const unit = { topicIds: ["a", "b", "c"] };
test("combined source-plan lessons interleave topics and include written application", () => {
  const selected = planQuestions(course, { attempts: [] }, unit, 5);
  assert.deepEqual(
    selected.slice(0, 3).map((q) => q.topic),
    ["a", "b", "c"],
  );
  assert.equal(selected.at(-1).type, "open");
  assert.equal(new Set(selected.map((q) => q.id)).size, 5);
});
test("short sets rotate to less-practised topics rather than repeatedly testing the first", () => {
  const p = {
    attempts: [
      { qid: "a0", correct: true },
      { qid: "b0", correct: true },
      { qid: "a2", correct: true, self: true },
    ],
  };
  const selected = planQuestions(course, p, unit, 3);
  assert.equal(selected[0].topic, "c");
  assert.equal(selected.at(-1).topic, "c");
});
test("an incorrect item precedes previously correct items within its topic", () => {
  const p = {
    attempts: [
      { qid: "a0", correct: true },
      { qid: "a1", correct: false },
    ],
  };
  const selected = planQuestions(course, p, { topicIds: ["a"] }, 3);
  assert.equal(selected[0].id, "a1");
});
