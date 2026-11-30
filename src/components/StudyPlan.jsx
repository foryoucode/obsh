import React, { useState } from "react";
import { planQuestions } from "../plan.mjs";
import {
  BookOpen,
  ChevronRight,
  Check,
  Flag,
  Target,
  Repeat2,
  PenLine,
  Lightbulb,
  Eye,
  EyeOff,
  ArrowLeft,
  Play,
  Layers3,
  FileText,
} from "lucide-react";
const steps = [
  ["read", "Разобрал объяснение"],
  ["recall", "Воспроизвёл без подсказки"],
  ["practice", "Проверил на заданиях"],
];
export default function StudyPlan({
  course,
  progress,
  setProgress,
  onTopic,
  onPractice,
  onCards,
}) {
  const plan = course.studyPlan;
  const [chapter, setChapter] = useState("all"),
    [minutes, setMinutes] = useState(5);
  const state = progress.planState || {},
    unit = plan.units.find((u) => u.id === state.activeId);
  const finished = (u) => steps.every(([key]) => state.checks?.[u.id]?.[key]);
  const next = plan.units.find((u) => !finished(u)) || plan.units[0];
  function open(id) {
    setProgress((p) => ({
      ...p,
      planState: { ...p.planState, activeId: id, currentId: id },
    }));
    window.scrollTo(0, 0);
  }
  function back() {
    setProgress((p) => ({
      ...p,
      planState: { ...p.planState, activeId: null },
    }));
    window.scrollTo(0, 0);
  }
  const check = (id, key) =>
    setProgress((p) => ({
      ...p,
      planState: {
        ...p.planState,
        checks: {
          ...p.planState?.checks,
          [id]: {
            ...p.planState?.checks?.[id],
            [key]: !p.planState?.checks?.[id]?.[key],
          },
        },
      },
    }));
  const note = (key, value) =>
    setProgress((p) => ({ ...p, notes: { ...p.notes, [key]: value } }));
  function practice(u) {
    const count = minutes === 5 ? 3 : minutes === 10 ? 5 : 8;
    const selection = planQuestions(course, progress, u, count);
    onPractice({ ids: selection.map((q) => q.id), title: u.title });
  }
  const index = unit ? plan.units.indexOf(unit) : -1;
  if (unit)
    return (
      <div className="plan-lesson" key={unit.id}>
        <button className="back-link" onClick={back}>
          <ArrowLeft size={17} />К плану
        </button>
        <div className="page-heading">
          <div>
            <span className="eyebrow">
              ШАГ {index + 1} ИЗ {plan.units.length} ·{" "}
              {plan.chapters.find((c) => c.id === unit.chapter)?.title}
            </span>
            <h1>{unit.title}</h1>
            <p>
              {unit.kind === "review"
                ? "Проверь связи между темами и перенеси ошибки в заметки."
                : "Пойми логику, воспроизведи её и проверь на примере."}
            </p>
          </div>
        </div>
        <details className="panel plan-session-guide">
          <summary>
            <Flag size={21} />
            <b>Как пройти шаг · мои отметки</b>
          </summary>
          <p>
            {unit.kind === "review"
              ? "Попробуй объяснить каждую тему без конспекта. Затем проверь слабые места и реши несколько заданий."
              : "Сначала объясни тему сам. Прочитай только то, что не удалось восстановить. Затем закрой конспект и проверь себя."}
          </p>
          <div className="plan-checks">
            {steps.map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={!!state.checks?.[unit.id]?.[key]}
                  onChange={() => check(unit.id, key)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <small>
            Это твои отметки работы. Они не заменяют проверку знаний и не
            повышают результат тренажёра.
          </small>
        </details>
        {unit.kind === "review" ? (
          <section className="panel">
            <h2>Карта повторения</h2>
            <div className="plan-review-topics">
              {unit.topicIds.map((id) => {
                const t = course.topics.find((t) => t.id === id);
                return (
                  <details key={id}>
                    <summary>{t.title}</summary>
                    <p>
                      {t.term} — {t.definition}
                    </p>
                    <p>{t.correction}</p>
                    <button className="text-button" onClick={() => onTopic(id)}>
                      Открыть полный конспект <ChevronRight size={15} />
                    </button>
                  </details>
                );
              })}
            </div>
            <div className="inline-tip">
              <Lightbulb size={20} />
              <p>
                Для второй части: определи понятие, объясни причинную связь и
                приведи конкретный пример. Для №24 составляй сложный план по
                официальным критериям, а не список ключевых слов.
              </p>
            </div>
          </section>
        ) : (
          unit.topicIds.map((id) => (
            <Notebook
              key={id}
              topic={course.topics.find((t) => t.id === id)}
              questions={course.questions}
              onTopic={onTopic}
            />
          ))
        )}
        <section className="panel plan-notes">
          <span className="eyebrow">
            <PenLine size={14} /> МОЯ РАБОЧАЯ ТЕТРАДЬ
          </span>
          <h2>Сформулируй своими словами</h2>
          <p>
            Один точный пример и разобранная ошибка полезнее скопированного
            абзаца.
          </p>
          {[
            [
              "summary",
              "Суть темы",
              "Что это, какие признаки и как отличить от похожего?",
            ],
            [
              "example",
              "Мой пример из жизни",
              "Кто, что сделал и какое понятие это иллюстрирует?",
            ],
            [
              "mistake",
              "Ошибка → верное объяснение",
              "В чём ошибся, почему и как распознать в следующий раз?",
            ],
          ].map(([key, title, placeholder]) => (
            <label key={key} className="plan-note-field">
              <span>{title}</span>
              <textarea
                rows={3}
                value={progress.notes?.["plan:" + unit.id + ":" + key] || ""}
                placeholder={placeholder}
                onChange={(e) =>
                  note("plan:" + unit.id + ":" + key, e.target.value)
                }
              />
            </label>
          ))}
          <small>
            Автоматически сохраняется зашифрованно в этом браузере и входит в
            резервную копию прогресса.
          </small>
        </section>
        <section className="panel plan-actions">
          <h2>Закрепить этот шаг</h2>
          <div className="button-row">
            <button className="button primary" onClick={() => practice(unit)}>
              <Target size={18} />
              Задания по теме
            </button>
            <button
              className="button outline"
              onClick={() => onCards(unit.topicIds)}
            >
              <Repeat2 size={18} />
              Заучить карточки
            </button>
          </div>
          <p>
            Карточки используют FSRS и два круга воспроизведения, как в Rudi.
            Подтверждения в одном занятии не увеличивают интервал.
          </p>
        </section>
        <div className="plan-unit-nav">
          <button
            className="button outline"
            disabled={index === 0}
            onClick={() => open(plan.units[index - 1].id)}
          >
            <ArrowLeft size={17} />
            Предыдущий
          </button>
          <button
            className="button primary"
            onClick={() =>
              index + 1 < plan.units.length
                ? open(plan.units[index + 1].id)
                : back()
            }
          >
            {index + 1 < plan.units.length ? "Следующий шаг" : "К плану"}
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ТВОЙ МАРШРУТ · ЕГЭ 2027</span>
          <h1>План</h1>
          <p>
            Пять разделов, понятные конспекты и повторение, которое помещается в
            день.
          </p>
        </div>
        <span className="pill mint">{plan.units.length} шага</span>
      </div>
      <section className="goal-panel">
        <Target size={31} />
        <div>
          <h2>Цель — выше 75. Готовимся с запасом.</h2>
          <p>
            Тренировочный ориентир 80–90. Экономику проверяем заданиями; больше
            внимания — праву, политике и точности формулировок.
          </p>
        </div>
      </section>
      <section className="panel plan-start">
        <div>
          <span className="eyebrow">ПРОДОЛЖИТЬ МАРШРУТ</span>
          <h2>{next.title}</h2>
          <p>
            Отмечено полное прохождение шагов:{" "}
            {plan.units.filter(finished).length} / {plan.units.length}. Все темы
            доступны сразу.
          </p>
        </div>
        <button className="button primary" onClick={() => open(next.id)}>
          Открыть шаг <Play size={17} />
        </button>
      </section>
      <section className="panel plan-time">
        <h3>Сколько времени есть сейчас?</h3>
        <div className="segmented">
          {[5, 10, 20].map((n) => (
            <button
              key={n}
              aria-pressed={minutes === n}
              className={minutes === n ? "active" : ""}
              onClick={() => setMinutes(n)}
            >
              {n} минут
            </button>
          ))}
        </div>
        <p>
          {minutes === 5
            ? "Вспомни одну идею, проверь конспект, ответь на несколько вопросов."
            : minutes === 10
              ? "Один конспект, короткая практика и свои примеры."
              : "Разбор темы, письменный ответ и повторение карточек."}{" "}
          Можно остановиться в любой момент и вернуться позже.
        </p>
      </section>
      <div className="plan-chapters" aria-label="Разделы плана">
        <button
          className={chapter === "all" ? "active" : ""}
          onClick={() => setChapter("all")}
        >
          Весь план
        </button>
        {plan.chapters.map((c) => (
          <button
            key={c.id}
            className={chapter === c.id ? "active" : ""}
            onClick={() => setChapter(c.id)}
          >
            {c.title}
          </button>
        ))}
      </div>
      {plan.chapters
        .filter((c) => chapter === "all" || c.id === chapter)
        .map((c) => (
          <section key={c.id} className="plan-chapter">
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  РАЗДЕЛ {plan.chapters.indexOf(c) + 1}
                </span>
                <h2>{c.title}</h2>
              </div>
              <span className="pill">
                {
                  c.unitIds.filter((id) =>
                    finished(plan.units.find((u) => u.id === id)),
                  ).length
                }{" "}
                / {c.unitIds.length}
              </span>
            </div>
            <div className="plan-roadmap">
              {c.unitIds.map((id) => {
                const u = plan.units.find((u) => u.id === id),
                  n = plan.units.indexOf(u) + 1,
                  done = finished(u);
                return (
                  <button
                    key={id}
                    className={
                      "plan-unit " +
                      (done ? "done " : "") +
                      (u.kind === "review" ? "review" : "")
                    }
                    onClick={() => open(id)}
                  >
                    <span className="plan-number">
                      {done ? <Check size={20} /> : n}
                    </span>
                    <span>
                      <b>{u.title}</b>
                      <small>
                        {u.kind === "review"
                          ? "Проверка связей и ошибок"
                          : `${u.topicIds.length} конспект${u.topicIds.length > 1 ? "а" : ""} · теория и самопроверка`}
                      </small>
                    </span>
                    <ChevronRight size={19} />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      <section className="panel plan-method">
        <h2>Как пользоваться планом</h2>
        <ol>
          <li>
            <b>Диагностика.</b> Знакомую тему сначала проверь заданиями.
            Олимпиадная экономика — сильная сторона, но экзаменационные
            формулировки тоже требуют проверки.
          </li>
          <li>
            <b>Конспект и свой пример.</b> Разбирай непонятные связи. В рабочую
            тетрадь записывай формулировку своими словами, примеры и ошибки.
          </li>
          <li>
            <b>Первая и вторая части.</b> Чередуй тестовые задания с письменными
            объяснениями. Сверяй развёрнутые ответы с образцами и критериями.
          </li>
          <li>
            <b>Ежедневное воспроизведение.</b> Открывай карточки: сначала
            повторения, потом небольшой объём новых. Пропуск не нужно
            компенсировать марафоном.
          </li>
          <li>
            <b>Контроль.</b> Периодически решай свежий полный вариант с таймером
            и проверкой второй части. Отметки прочтения и самооценки не дают
            прогноза балла.
          </li>
        </ol>
        <button
          className="button outline"
          onClick={() => (location.hash = "course")}
        >
          <Layers3 size={18} />
          Все конспекты и поиск
        </button>
      </section>
      <details className="panel plan-sources">
        <summary>
          <FileText size={19} />
          На каких файлах построен план
        </summary>
        {plan.sources.map((s) => (
          <div key={s.index}>
            <h3>{s.name}</h3>
            <p>
              {s.role}. Страницы PDF: {s.pages.join(", ")}.
            </p>
          </div>
        ))}
        <ul>
          {plan.adaptations.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <p>
          Порядок взят из файлов, пояснения и упражнения подготовлены для
          приложения. PDF не считаются официальными критериями ФИПИ; нормы и
          формат экзамена сверяются отдельно.
        </p>
      </details>
    </>
  );
}
function Notebook({ topic, questions, onTopic }) {
  const [hidden, setHidden] = useState(false),
    [choice, setChoice] = useState(null);
  const q =
    questions.find(
      (q) =>
        q.topic === topic.id &&
        q.type === "single" &&
        q.source.kind === "author" &&
        !q.id.endsWith("-concept"),
    ) || questions.find((q) => q.topic === topic.id && q.type === "single");
  const ok = q && choice !== null && String(choice) === String(q.answer);
  return (
    <article className="panel notebook">
      <header>
        <span className="pill">Конспект</span>
        <h2>{topic.title}</h2>
        <button
          className="text-button"
          aria-expanded={!hidden}
          onClick={() => setHidden((v) => !v)}
        >
          {hidden ? <Eye size={17} /> : <EyeOff size={17} />}
          {hidden ? "Показать теорию" : "Скрыть и вспомнить"}
        </button>
      </header>
      {hidden ? (
        <div className="recall-curtain">
          <BookOpen size={28} />
          <h3>Теперь без подсказки</h3>
          <p>{topic.notebook?.recallPrompt}</p>
          <p>
            Назови ключевые признаки. Объясни одну причинную связь. Придумай
            собственный пример.
          </p>
          <button className="button outline" onClick={() => setHidden(false)}>
            Сверить с конспектом
          </button>
        </div>
      ) : (
        <div className="notebook-content">
          <div className="notebook-definition">
            <span className="eyebrow">КЛЮЧЕВОЕ ПОНЯТИЕ</span>
            <p>
              <b>{topic.term}</b> — {topic.definition}
            </p>
          </div>
          <h3>Что нужно понимать</h3>
          <ul className="notebook-points">
            {topic.points.map((p, i) => (
              <li key={p}>
                <span>{i + 1}</span>
                {p}
              </li>
            ))}
          </ul>
          <TheorySections topic={topic} />
          <div className="notebook-example">
            <Lightbulb size={20} />
            <div>
              <h3>На конкретном примере</h3>
              <p>{topic.example}</p>
            </div>
          </div>
          <details className="notebook-trap">
            <summary>Проверь утверждение: «{topic.trap}»</summary>
            <p>
              <b>Почему это ошибка:</b> {topic.correction}
            </p>
          </details>
          <div className="notebook-checkpoints">
            <h3>Быстрое воспроизведение</h3>
            {topic.notebook?.checkpoints?.map((c) => (
              <details key={c.title}>
                <summary>{c.title}: сначала объясни сам</summary>
                <p>{c.answer}</p>
              </details>
            ))}
          </div>
        </div>
      )}
      {q && (
        <div className="notebook-quiz">
          <span className="eyebrow">МИНИ-ПРОВЕРКА</span>
          <h3>{q.prompt}</h3>
          <div>
            {q.options.map((o, i) => (
              <button
                key={i}
                disabled={choice !== null}
                className={
                  "notebook-option " +
                  (choice !== null && String(i) === String(q.answer)
                    ? "correct"
                    : choice === i
                      ? "incorrect"
                      : "")
                }
                onClick={() => setChoice(i)}
              >
                <span>{i + 1}</span>
                {o}
              </button>
            ))}
          </div>
          {choice !== null && (
            <div className="notebook-feedback" role="status">
              <b>{ok ? "Верно." : "Разберём ошибку."}</b>
              <p>{q.explanation || topic.correction}</p>
              <small>
                Учебная самопроверка после конспекта. В статистику
                самостоятельных ответов не включается.
              </small>
              <button className="text-button" onClick={() => setChoice(null)}>
                Попробовать снова
              </button>
            </div>
          )}
        </div>
      )}
      <footer>
        <span>Номера ЕГЭ: {topic.examNumbers.join(", ")}</span>
        <button className="text-button" onClick={() => onTopic(topic.id)}>
          Тема и практика <ChevronRight size={15} />
        </button>
      </footer>
    </article>
  );
}

export function TheorySections({ topic }) {
  return (
    <>
      {topic.notebook?.sections?.map((s) => (
        <section className="notebook-section" key={s.title}>
          <h3>{s.title}</h3>
          {s.text && <p>{s.text}</p>}
          {s.rows && (
            <div className="notebook-table-wrap">
              <table>
                <thead>
                  <tr>
                    {s.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map((row, i) => (
                    <tr key={i}>
                      {row.map((cell, j) => (
                        <td key={j}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </>
  );
}
