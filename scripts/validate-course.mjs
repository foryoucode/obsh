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
const plan = course.studyPlan;
if (
  !plan ||
  plan.version !== 1 ||
  plan.chapters.length !== 5 ||
  !plan.sources?.length
)
  fail("Нет предметного плана и источников");
const units = new Map(plan.units.map((u) => [u.id, u]));
if (units.size !== plan.units.length) fail("Повтор шага плана");
const assigned = plan.chapters.flatMap((c) => c.unitIds);
if (new Set(assigned).size !== units.size || assigned.length !== units.size)
  fail("Неполная карта разделов плана");
for (const chapter of plan.chapters)
  for (const id of chapter.unitIds) {
    const unit = units.get(id);
    if (!unit || unit.chapter !== chapter.id) fail("Неправильный раздел " + id);
  }
for (const unit of plan.units) {
  if (
    !unit.title ||
    !["lesson", "review"].includes(unit.kind) ||
    !unit.topicIds.length ||
    unit.topicIds.some((id) => !topicIds.has(id))
  )
    fail("Неполный шаг " + unit.id);
  if (!unit.sourcePages?.length)
    fail("Не указана страница источника " + unit.id);
}
const covered = new Set(plan.units.flatMap((u) => u.topicIds));
if (course.topics.some((t) => !covered.has(t.id)))
  fail("Не все темы представлены в плане");
for (const t of course.topics) {
  if (
    !t.notebook?.recallPrompt ||
    t.notebook.sections.length < 2 ||
    t.notebook.checkpoints.length < 3
  )
    fail("Неполный конспект " + t.id);
  if (t.notebook.sections.some((s) => !s.title || (!s.text && !s.rows?.length)))
    fail("Пустой раздел конспекта " + t.id);
  if (
    !course.cards.some((c) => c.topic === t.id) ||
    !course.questions.some((q) => q.topic === t.id)
  )
    fail("Нет закрепления " + t.id);
}
console.log(
  `План проверен: ${units.size} шага, все ${topicIds.size} тем имеют конспекты и закрепление.`,
);
