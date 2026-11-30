import React, { useState, useEffect, useRef } from "react";
import {
  BookOpen,
  ChevronRight,
  Repeat2,
  Play,
  Pause,
  CheckCheck,
  Check,
  ShieldCheck,
  Target,
} from "lucide-react";
import {
  memoryStats,
  createMemoryDrill,
  recordMemoryRating,
  advanceMemoryDrill,
  isMemoryMastered,
} from "../memory.mjs";
export default function MemoryCards({
  course,
  progress,
  setProgress,
  topicId,
  topicIds,
  onBack,
}) {
  const [block, setBlock] = useState("all"),
    [now, setNow] = useState(() => new Date());
  const guard = useRef(false);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  const topicMap = new Map(course.topics.map((t) => [t.id, t]));
  const pool = course.cards
    .filter(
      (c) =>
        (!topicId || c.topic === topicId) &&
        (!topicIds || topicIds.includes(c.topic)) &&
        (block === "all" || topicMap.get(c.topic)?.block === block),
    )
    .sort(
      (a, b) =>
        (topicMap.get(b.topic)?.priority || 0) -
        (topicMap.get(a.topic)?.priority || 0),
    );
  const stats = memoryStats(course.cards, progress, now, pool),
    s = progress.cardSession;
  const card =
    s && s.index < s.ids.length
      ? course.cards.find((c) => c.id === s.ids[s.index])
      : null;
  const done = s && s.index >= s.ids.length;
  const unique = s ? new Set(s.ids).size : 0;
  const nextDate = s?.result?.dueDate
    ? new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: "long",
        timeZone: "Europe/Moscow",
      }).format(new Date(s.result.dueDate))
    : "";
  const patch = (update) =>
    setProgress((p) => ({
      ...p,
      cardSession: { ...p.cardSession, ...update },
    }));
  function begin(mode = "daily") {
    const freshStats = memoryStats(course.cards, progress, new Date(), pool);
    const ids =
      mode === "due"
        ? freshStats.dueIds
        : mode === "extra"
          ? [...pool]
              .sort(
                (a, b) =>
                  Number(!!progress.memoryCards?.[a.id]?.history.length) -
                  Number(!!progress.memoryCards?.[b.id]?.history.length),
              )
              .slice(0, 5)
              .map((c) => c.id)
          : freshStats.queue;
    if (!ids.length) return;
    guard.current = false;
    setProgress((p) => ({
      ...p,
      cardSession: createMemoryDrill(
        ids,
        new Date(),
        mode === "daily" || mode === "due" ? "daily" : "extra",
      ),
    }));
    window.scrollTo(0, 0);
  }
  function rate(grade) {
    if (guard.current || s?.result) return;
    guard.current = true;
    setProgress((p) => recordMemoryRating(p, card, grade, new Date()));
  }
  function advance(excellent = false) {
    guard.current = false;
    setProgress((p) => advanceMemoryDrill(p, excellent));
    window.scrollTo(0, 0);
  }
  if (s && !done && card)
    return (
      <div className="memory-session">
        <div className="session-top">
          <button
            className="icon-button"
            aria-label="Прервать и сохранить карточки"
            onClick={() => {
              if (onBack) onBack();
              else location.hash = "plan";
            }}
          >
            <Pause size={21} />
          </button>
          <div>
            <b>Заучивание теории</b>
            <span>
              Завершено {s.completed.length} из {unique} карточек ·{" "}
              {s.index < unique ? "первый круг" : "подтверждение"}
            </span>
          </div>
          <span className="pill mint">FSRS · 95%</span>
        </div>
        <div className="session-progress">
          <span style={{ width: (s.completed.length / unique) * 100 + "%" }} />
        </div>
        <article
          className={"flashcard memory-card " + (s.flipped ? "flipped" : "")}
        >
          <span className="pill">
            {course.topics.find((t) => t.id === card.topic)?.title}
          </span>
          <span className="eyebrow">
            {s.flipped ? "СРАВНИ СВОЙ ОТВЕТ" : "СНАЧАЛА ВСПОМНИ САМОСТОЯТЕЛЬНО"}
          </span>
          <h2>{card.front}</h2>
          {s.flipped && (
            <>
              <div className="memory-answer">{card.back}</div>
              {card.detail && <p>{card.detail}</p>}
            </>
          )}
        </article>
        {!s.flipped ? (
          <>
            <details className="memory-draft">
              <summary>Записать ответ своими словами</summary>
              <textarea
                aria-label="Черновик ответа на карточку"
                rows="3"
                placeholder="Необязательно. Можно сначала сформулировать мысленно."
                value={s.draft || ""}
                onChange={(e) => patch({ draft: e.target.value })}
              />
              <small>Черновик сохраняется вместе с прогрессом.</small>
            </details>
            <button
              className="button primary full"
              onClick={() => patch({ flipped: true })}
            >
              Показать ответ <BookOpen size={17} />
            </button>
          </>
        ) : s.result ? (
          <>
            <div
              className={
                "memory-result " + (s.result.correct ? "positive" : "negative")
              }
              role="status"
            >
              <CheckCheck size={21} />
              <div>
                <b>
                  {s.result.correct
                    ? "Ответ отмечен верным"
                    : "Вернёмся к этой карточке в конце круга"}
                </b>
                <p>
                  {s.result.practice
                    ? "Подтверждение не увеличивает стабильность FSRS."
                    : "Расписание обновлено по первой попытке."}{" "}
                  Следующее плановое повторение: {nextDate}.
                </p>
              </div>
            </div>
            <button
              className="button primary full"
              onClick={() => advance(false)}
            >
              Продолжить <ChevronRight size={17} />
            </button>
            {s.result.correct && (
              <button
                className="text-button excellent"
                onClick={() => advance(true)}
              >
                <CheckCheck size={17} />
                Знаю отлично · убрать оставшиеся повторы на сегодня
              </button>
            )}
          </>
        ) : (
          <>
            <p className="memory-question">
              Удалось вспомнить <b>до</b> открытия ответа?
            </p>
            <div className="memory-ratings">
              {[
                [1, "Не вспомнил", "Ошибка сбросит серию"],
                [2, "С трудом", "Верно, но с усилием"],
                [3, "Уверенно", "Верный самостоятельный ответ"],
                [4, "Легко", "Вспомнил без усилий"],
              ].map(([grade, title, subtitle]) => (
                <button
                  key={grade}
                  className={
                    "button " +
                    (grade === 3 ? "primary" : grade === 1 ? "outline" : "soft")
                  }
                  onClick={() => rate(grade)}
                >
                  <b>{title}</b>
                  <small>{subtitle}</small>
                </button>
              ))}
            </div>
          </>
        )}
        <p className="fine-print">
          <ShieldCheck size={13} /> Два успешных воспроизведения подряд в разных
          кругах. Оценки карточек — самопроверка, а не экспертная оценка ЕГЭ.
        </p>
      </div>
    );
  if (done)
    return (
      <section className="panel memory-done">
        <span className="success-orbit">
          <CheckCheck size={40} />
        </span>
        <h1>Набор на сегодня завершён.</h1>
        <p>
          {s.completed.length} карточек прошли тренировку. Самооценка первого
          ответа за день учитывается отдельно от подтверждений.
        </p>
        <div className="summary-stats">
          <div>
            <strong>{unique}</strong>
            <span>разных карточек</span>
          </div>
          <div>
            <strong>{s.attempts}</strong>
            <span>попыток воспроизведения</span>
          </div>
          <div>
            <strong>
              {
                Object.values(progress.memoryCards || {}).filter(
                  isMemoryMastered,
                ).length
              }
            </strong>
            <span>с устойчивым воспроизведением</span>
          </div>
        </div>
        <button
          className="button primary"
          onClick={() => setProgress((p) => ({ ...p, cardSession: null }))}
        >
          К карточкам <Check size={17} />
        </button>
        <p className="fine-print">
          Устойчивость: минимум три успешных первых ответа в разные дни за
          период не менее 21 дня после последней ошибки.
        </p>
      </section>
    );
  return (
    <>
      {onBack && (
        <button className="back-link" onClick={onBack}>
          <ChevronRight size={16} />К теме
        </button>
      )}
      <div className="page-heading">
        <div>
          <span className="eyebrow">ЕЖЕДНЕВНОЕ ВОСПРОИЗВЕДЕНИЕ ТЕОРИИ</span>
          <h1>Карточки</h1>
          <p>Алгоритм Rudi: два полных круга и персональное расписание FSRS.</p>
        </div>
        <span className="pill">{pool.length} карточек</span>
      </div>
      <section className="cards-intro">
        <div className="stack-art">
          <span />
          <span />
          <span>
            <Repeat2 size={44} />
          </span>
        </div>
        <div>
          <span className="pill mint">Сначала вспомнить, затем проверить</span>
          <h2>Теория, которая остаётся.</h2>
          <p>
            Все карточки первого круга, затем подтверждение. Ошибка сбрасывает
            серию; простое перечитывание не засчитывается.
          </p>
        </div>
      </section>
      <div className="memory-stats">
        <div>
          <b>{stats.newCount}</b>
          <span>новых на сегодня</span>
        </div>
        <div>
          <b>{stats.dueCount}</b>
          <span>пора повторить</span>
        </div>
        <div>
          <b>{stats.mastered}</b>
          <span>устойчиво воспроизводятся</span>
        </div>
      </div>
      <section className="panel card-controls">
        <label className="field-label" htmlFor="memory-block">
          Раздел
        </label>
        <select
          id="memory-block"
          value={block}
          onChange={(e) => setBlock(e.target.value)}
        >
          <option value="all">Все разделы</option>
          {course.blocks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
        {stats.queue.length ? (
          <button
            className="button primary full"
            onClick={() => begin("daily")}
          >
            Начать на сегодня · {stats.queue.length} карточек <Play size={17} />
          </button>
        ) : (
          <div className="memory-clear">
            <CheckCheck size={24} />
            <h3>Плановых карточек сейчас нет</h3>
            <p>
              Можно отдохнуть или добровольно взять небольшой дополнительный
              набор.
            </p>
          </div>
        )}
        <div className="button-row memory-extra">
          <button
            className="button outline"
            disabled={!stats.dueCount}
            onClick={() => begin("due")}
          >
            <Repeat2 size={17} />
            Только повторения
          </button>
          <button
            className="button soft"
            disabled={!pool.length}
            onClick={() => begin("extra")}
          >
            <Target size={17} />
            Дополнительные 5 карточек
          </button>
        </div>
        <details className="memory-rules">
          <summary>Как работает заучивание</summary>
          <ul>
            <li>Сначала просроченные и плановые карточки, затем новые.</li>
            <li>
              Каждая карточка требует двух успешных ответов подряд. Ошибка
              обнуляет серию и возвращает карточку в конец очереди.
            </li>
            <li>
              Подтверждение внутри занятия не увеличивает стабильность и не
              отодвигает повторение.
            </li>
            <li>
              Ошибка при подтверждении назначает повтор на следующий день.
            </li>
            <li>
              FSRS рассчитывает интервал с целевой вероятностью воспроизведения
              95%. Это настройка модели, а не гарантия запоминания.
            </li>
            <li>
              Новый учебный день начинается в полночь по Москве. Установлено{" "}
              {stats.quota} новых карточек в день; объём можно изменить в
              настройках.
            </li>
          </ul>
          <a
            href="https://github.com/foryoucode/rudi/blob/0f806b9cd134a2bff9a885072528ef21e7bc3ba1/src/utils/personal.ts"
            target="_blank"
            rel="noreferrer"
          >
            Алгоритм исходного проекта Rudi
          </a>
        </details>
      </section>
    </>
  );
}
