import { readFile } from "node:fs/promises";
const course = JSON.parse(await readFile("private/course.json", "utf8"));
const fail = (m) => {
  throw new Error(m);
};
const topicIds = new Set(course.topics.map((t) => t.id));
for (const kind of ["topics", "questions", "cards"])
  if (new Set(course[kind].map((x) => x.id)).size !== course[kind].length)
    fail("Повтор ID: " + kind);
for (const q of course.questions) {
  if (!topicIds.has(q.topic)) fail("Неизвестная тема " + q.id);
  if (!q.prompt || !q.source?.kind) fail("Неполное задание " + q.id);
  if (["single", "multi"].includes(q.type)) {
    if (!Array.isArray(q.options) || q.options.length < 2)
      fail("Нет вариантов " + q.id);
    const answers = q.type === "multi" ? q.answer : [q.answer];
    if (
      !answers.length ||
      answers.some(
        (a) =>
          !Number.isInteger(Number(a)) ||
          Number(a) < 0 ||
          Number(a) >= q.options.length,
      )
    )
      fail("Некорректный ключ " + q.id);
  }
  if (q.type === "open" && (!q.modelAnswer || !q.rubric?.length))
    fail("Нет образца/критериев " + q.id);
}
const official = course.questions.filter((q) => q.source.kind === "official");
if (
  official.length !== 25 ||
  official.reduce((s, q) => s + q.maxPoints, 0) !== 58
)
  fail("Официальная демоверсия должна включать25заданий/58баллов");
if ((course.examGuide || []).length !== 25) fail("Нет полного разбора номеров");
for (const c of course.cards)
  if (!topicIds.has(c.topic)) fail("Неизвестная тема карточки");
console.log(
  `Содержание проверено: ${course.topics.length} тем, ${course.questions.length} заданий, ${course.cards.length} карточек.`,
);
