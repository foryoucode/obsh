import React, { useState, useEffect, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  House,
  Layers3,
  Target,
  ChartNoAxesCombined,
  Repeat2,
  ChevronRight,
  ChevronDown,
  Check,
  CheckCheck,
  X,
  LockKeyhole,
  ArrowUpRight,
  Play,
  Search,
  Settings2,
  Download,
  Upload,
  LogOut,
  ShieldCheck,
  Lightbulb,
  Bookmark,
  Clock3,
  FileText,
  ExternalLink,
  GraduationCap,
  Landmark,
  Scale,
  Users,
  TrendingUp,
  Sparkles,
  Volume2,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  CalendarDays,
  Menu,
  WifiOff,
  Brain,
  Flag,
  PenLine,
  Pause,
  Library,
  Filter,
} from "lucide-react";
import {
  importAccessKey,
  decryptJSON,
  encryptJSON,
  decryptBytes,
  deviceKey,
} from "./crypto.mjs";
import {
  EMPTY_PROGRESS,
  checkAnswer,
  scoreObjective,
  recordAttempt,
  rateCard,
  dueReviews,
  reviewRank,
  topicEvidence,
  recommendedTopics,
  sessionQuestions,
  todayAttempts,
  validateProgress,
  dayKey,
} from "./engine.mjs";
import "./styles.css";
const STORAGE = "obsh-progress-v1";
const NAV = [
  ["home", "Сегодня", House],
  ["course", "Курс", Layers3],
  ["practice", "Практика", Target],
  ["cards", "Карточки", Repeat2],
  ["progress", "Прогресс", ChartNoAxesCombined],
];
const ICONS = {
  human: Brain,
  economy: TrendingUp,
  social: Users,
  politics: Landmark,
  law: Scale,
};
const russianDate = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Moscow",
});
function Icon({ name, size = 20, ...props }) {
  const I = ICONS[name] || BookOpen;
  return <I size={size} {...props} />;
}
function Pill({ children, tone = "" }) {
  return <span className={"pill " + tone}>{children}</span>;
}
function Empty({ icon: Icon = BookOpen, title, children, action }) {
  return (
    <div className="empty">
      <Icon size={36} />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
function Brand({ small = false }) {
  return (
    <div className={"brand " + (small ? "small" : "")}>
      <span className="brand-mark">
        <BookOpen size={23} />
        <i />
      </span>
      <span>
        общество<span className="brand-dot">.</span>
      </span>
    </div>
  );
}
function Art() {
  return (
    <div className="art" aria-hidden="true">
      <div className="orbit orbit-one" />
      <div className="orbit orbit-two" />
      <span className="art-spark a">✦</span>
      <span className="art-spark b">✦</span>
      <div className="art-card art-back">
        <Landmark size={34} />
        <span>Понимать</span>
      </div>
      <div className="art-card art-front">
        <span className="art-check">
          <Check size={28} />
        </span>
        <div className="art-lines">
          <i />
          <i />
          <i />
        </div>
        <span>Применять</span>
      </div>
      <div className="art-label">
        <Sparkles size={16} /> Шаг за шагом
      </div>
    </div>
  );
}
function LockScreen({ onUnlock, loading, error }) {
  const [value, setValue] = useState("");
  const [remember, setRemember] = useState(false);
  return (
    <div className="lock-page">
      <header>
        <Brand />
        <Pill>
          <LockKeyhole size={13} /> Личное пространство
        </Pill>
      </header>
      <main className="lock-layout">
        <section>
          <Pill tone="mint">ЕГЭ по обществознанию · 2027</Pill>
          <h1>
            Большая цель.
            <br />
            <em>Маленькие шаги.</em>
          </h1>
          <p className="lead">
            Понимать темы. Запоминать надолго.
            <br />
            Уверенно решать экзаменационные задания.
          </p>
          <Art />
          <div className="lock-points">
            <span>
              <CheckCircle2 size={17} /> Короткие занятия
            </span>
            <span>
              <CheckCircle2 size={17} /> В твоём темпе
            </span>
          </div>
        </section>
        <section className="unlock-panel">
          <span className="lock-symbol">
            <LockKeyhole size={26} />
          </span>
          <h2>Твой курс ждёт</h2>
          <p>
            Введи личный ключ, чтобы открыть материалы и продолжить подготовку.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUnlock(value, remember);
            }}
          >
            <label htmlFor="access-key">Личный ключ</label>
            <input
              id="access-key"
              type="password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="obsh_…"
              autoComplete="off"
              spellCheck="false"
              required
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              Запомнить на этом устройстве
            </label>
            {error && (
              <div role="alert" className="error-box">
                {error}
              </div>
            )}
            <button
              className="button primary full"
              disabled={loading || !value.trim()}
            >
              {loading ? "Открываем курс…" : "Открыть мой курс"}
              <LockKeyhole size={17} />
            </button>
          </form>
          <div className="privacy-note">
            <ShieldCheck size={19} />
            <p>
              Материалы зашифрованы. Ключ не передаётся на сервер. На чужом
              устройстве не включай запоминание.
            </p>
          </div>
        </section>
      </main>
      <footer>Личная подготовка. Никакой гонки с другими.</footer>
    </div>
  );
}
function App() {
  const [course, setCourse] = useState(null),
    [key, setKey] = useState(null),
    [progress, setProgress] = useState(null),
    [unlockError, setUnlockError] = useState(""),
    [unlocking, setUnlocking] = useState(false),
    [route, setRoute] = useState(location.hash.slice(1) || "home"),
    [detail, setDetail] = useState(null),
    [toast, setToast] = useState(""),
    [saveError, setSaveError] = useState(""),
    [search, setSearch] = useState("");
  const writeSeq = useRef(0);
  const envelopeRef = useRef(null);
  const notify = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 4500);
  };
  async function unlock(value, remember = false, existingKey = null) {
    setUnlocking(true);
    setUnlockError("");
    try {
      const access = existingKey || (await importAccessKey(value));
      if (!envelopeRef.current) {
        const res = await fetch(
          import.meta.env.BASE_URL + "course.vault.json",
          { cache: "no-cache" },
        );
        if (!res.ok)
          throw new Error(
            "Не удалось загрузить курс. Проверь подключение и обнови страницу.",
          );
        envelopeRef.current = await res.json();
      }
      let data;
      try {
        data = await decryptJSON(envelopeRef.current, access);
      } catch {
        throw new Error(
          "Ключ не подошёл. Проверь, что скопировал его полностью.",
        );
      }
      let saved = EMPTY_PROGRESS();
      const raw = localStorage.getItem(STORAGE);
      if (raw) {
        try {
          const decoded = await decryptJSON(JSON.parse(raw), access);
          saved = validateProgress(decoded, data);
          const oldSession = decoded.session;
          if (
            oldSession?.ids?.length &&
            oldSession.ids.every((id) =>
              data.questions.some((q) => q.id === id),
            ) &&
            Number.isInteger(oldSession.index) &&
            oldSession.index >= 0 &&
            oldSession.index <= oldSession.ids.length
          )
            saved.session = oldSession;
        } catch {
          throw new Error(
            "Курс открыт, но сохранение на устройстве не удалось прочитать. Сохрани резервную копию данных браузера перед очисткой.",
          );
        }
      }
      if (remember) await deviceKey("set", access);
      setKey(access);
      setCourse(data);
      setProgress(saved);
    } catch (e) {
      setUnlockError(e.message || "Не удалось открыть курс.");
    } finally {
      setUnlocking(false);
    }
  }
  useEffect(() => {
    deviceKey("get")
      .then((k) => {
        if (k) unlock("", false, k);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    const onHash = () => {
      setRoute(location.hash.slice(1) || "home");
      setDetail(null);
      setSearch("");
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    if (!key || !progress) return;
    const seq = ++writeSeq.current;
    encryptJSON(progress, key)
      .then((v) => {
        if (seq === writeSeq.current) {
          localStorage.setItem(STORAGE, JSON.stringify(v));
          setSaveError("");
        }
      })
      .catch(() =>
        setSaveError(
          "Не удалось сохранить прогресс на устройстве. Экспортируй резервную копию в настройках.",
        ),
      );
  }, [progress, key]);
  const navigate = (v) => {
    setDetail(null);
    setSearch("");
    if (location.hash === "#" + v) setRoute(v);
    else location.hash = v;
    window.scrollTo(0, 0);
  };
  const openTopic = (id) => {
    setDetail({ type: "topic", id });
    setProgress((p) => ({ ...p, opened: [...new Set([...p.opened, id])] }));
    window.scrollTo(0, 0);
  };
  const startSession = (opts = {}) => {
    const qs = opts.ids
      ? opts.ids
          .map((id) => course.questions.find((q) => q.id === id))
          .filter(Boolean)
      : opts.mode === "official" && !opts.number
        ? course.questions
            .filter((q) => q.source?.kind === "official")
            .sort((a, b) => a.examNumber - b.examNumber)
        : sessionQuestions(course, progress, opts);
    if (!qs.length) {
      notify("Подходящих заданий пока нет. Выбери другой режим или тему.");
      return;
    }
    setProgress((p) => ({
      ...p,
      session: {
        ids: qs.map((q) => q.id),
        index: 0,
        responses: {},
        selection: null,
        feedback: null,
        hinted: false,
        title: opts.title || "Короткая практика",
        startedAt: Date.now(),
      },
    }));
    setDetail({ type: "session" });
    window.scrollTo(0, 0);
  };
  const resume = () => {
    setDetail({ type: "session" });
    window.scrollTo(0, 0);
  };
  const sessionUpdate = (changes) =>
    setProgress((p) => ({ ...p, session: { ...p.session, ...changes } }));
  async function exportProgress() {
    try {
      const encrypted = await encryptJSON(progress, key);
      const blob = new Blob(
        [
          JSON.stringify({
            format: "obsh-backup",
            exportedAt: new Date().toISOString(),
            payload: encrypted,
          }),
        ],
        { type: "application/json" },
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "obsh-progress-" + dayKey(Date.now()) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      notify("Зашифрованная копия прогресса сохранена.");
    } catch {
      notify("Не удалось экспортировать прогресс.");
    }
  }
  async function importProgress(file) {
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024)
        throw new Error(
          "Файл слишком большой. Нужна копия прогресса до 10 МБ.",
        );
      const wrapper = JSON.parse(await file.text());
      if (wrapper.format !== "obsh-backup")
        throw new Error("Выбери файл резервной копии приложения.");
      const data = await decryptJSON(wrapper.payload, key);
      const valid = validateProgress(data, course);
      if (!confirm("Заменить текущий прогресс данными из резервной копии?"))
        return;
      setProgress(valid);
      notify("Прогресс восстановлен.");
    } catch (e) {
      notify(
        e.message === "The operation failed for an operation-specific reason"
          ? "Копия зашифрована другим ключом или повреждена."
          : e.message || "Не удалось прочитать копию.",
      );
    }
  }
  async function logout() {
    try {
      const current = await encryptJSON(progress, key);
      localStorage.setItem(STORAGE, JSON.stringify(current));
      await deviceKey("delete");
      setKey(null);
      setCourse(null);
      setProgress(null);
      setDetail(null);
    } catch {
      notify(
        "Не удалось закрыть курс с сохранением. Сначала экспортируй прогресс.",
      );
    }
  }
  if (!course || !progress)
    return (
      <LockScreen onUnlock={unlock} loading={unlocking} error={unlockError} />
    );
  const rec = recommendedTopics(course, progress),
    due = dueReviews(progress),
    today = todayAttempts(progress),
    objective = progress.attempts.filter((a) => !a.self),
    correct = objective.filter((a) => a.correct && !a.hinted),
    activeDays = new Set(progress.attempts.map((a) => dayKey(a.at))).size;
  const title =
    detail?.type === "topic"
      ? course.topics.find((t) => t.id === detail.id)?.title
      : {
          home: "Сегодня",
          course: "Твой курс",
          practice: "Практика",
          cards: "Карточки",
          progress: "Твой прогресс",
          plan: "План подготовки",
          library: "Материалы",
          settings: "Настройки",
        }[route] || "Сегодня";
  return (
    <div className="app">
      <aside className="sidebar">
        <Brand />
        <div className="sidebar-caption">ТВОЁ УЧЕБНОЕ ПРОСТРАНСТВО</div>
        <nav>
          {NAV.map(([id, label, I]) => (
            <button
              key={id}
              onClick={() => navigate(id)}
              className={
                route === id && !detail ? "nav-link active" : "nav-link"
              }
            >
              <I size={20} />
              {label}
              {id === "cards" &&
                due.filter((r) => r.kind === "card").length > 0 && (
                  <span className="nav-count">
                    {due.filter((r) => r.kind === "card").length}
                  </span>
                )}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <button
          className={"nav-link " + (route === "plan" ? "active" : "")}
          onClick={() => navigate("plan")}
        >
          <Flag size={20} />
          План подготовки
        </button>
        <button
          className={"nav-link " + (route === "library" ? "active" : "")}
          onClick={() => navigate("library")}
        >
          <Library size={20} />
          Материалы
        </button>
        <div className="sidebar-bottom">
          <div className="private-label">
            <ShieldCheck size={16} /> Только для тебя
          </div>
          <button className="nav-link" onClick={() => navigate("settings")}>
            <Settings2 size={20} />
            Настройки
          </button>
          <div className="profile-mini">
            <span>Я</span>
            <div>
              <b>Моя подготовка</b>
              <small>ЕГЭ · 2027</small>
            </div>
            <button aria-label="Закрыть курс" onClick={logout}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="mobile-brand">
            <Brand small />
          </div>
          <span className="breadcrumbs">
            Моя подготовка <ChevronRight size={13} /> <b>{title}</b>
          </span>
          <div className="topbar-right">
            <span className="date-label">{russianDate.format(new Date())}</span>
            <button
              className="icon-button"
              aria-label="Поиск по курсу"
              onClick={() => {
                navigate("course");
                setTimeout(
                  () => document.querySelector("[data-course-search]")?.focus(),
                  80,
                );
              }}
            >
              <Search size={20} />
            </button>
            <button
              className="avatar"
              onClick={() => navigate("settings")}
              aria-label="Настройки"
            >
              Я
            </button>
          </div>
        </header>
        {saveError && (
          <div className="save-error" role="alert">
            {saveError}
            <button onClick={exportProgress}>Экспортировать</button>
          </div>
        )}
        <main className="content">
          {detail?.type === "session" ? (
            <Session
              course={course}
              progress={progress}
              setProgress={setProgress}
              update={sessionUpdate}
              onClose={() => setDetail(null)}
              notify={notify}
            />
          ) : detail?.type === "topic" ? (
            <Topic
              topic={course.topics.find((t) => t.id === detail.id)}
              course={course}
              progress={progress}
              onBack={() => setDetail(null)}
              onPractice={startSession}
              onCards={() => {
                setDetail({ type: "topic-cards", id: detail.id });
              }}
              setProgress={setProgress}
            />
          ) : detail?.type === "topic-cards" ? (
            <Cards
              course={course}
              progress={progress}
              setProgress={setProgress}
              topicId={detail.id}
              onBack={() => setDetail(null)}
            />
          ) : (
            <>
              {route === "home" && (
                <>
                  <div className="page-heading">
                    <div>
                      <span className="eyebrow">ОДИН ШАГ — УЖЕ ПРОГРЕСС</span>
                      <h1>Привет. Продолжим?</h1>
                      <p>Без гонки. С пониманием. В твоём темпе.</p>
                    </div>
                    <Pill tone="outline">
                      <LockKeyhole size={14} /> Личный курс
                    </Pill>
                  </div>
                  <section className="hero">
                    <div className="hero-copy">
                      <Pill tone="white">
                        <Sparkles size={13} /> Твой маршрут к результату
                      </Pill>
                      <h2>
                        Большая цель.
                        <br />
                        <em>Маленькие шаги.</em>
                      </h2>
                      <p>
                        Одно понятие. Несколько задач.
                        <br />
                        Ещё чуть больше уверенности на экзамене.
                      </p>
                      <button
                        className="button primary"
                        onClick={() =>
                          progress.session
                            ? resume()
                            : startSession({
                                topic: rec[0].id,
                                title: rec[0].title,
                              })
                        }
                      >
                        <Play size={17} fill="currentColor" />
                        {progress.session
                          ? "Продолжить занятие"
                          : "Начать короткое занятие"}
                      </button>
                      <span className="hero-footnote">
                        Можно остановиться после любого задания
                      </span>
                    </div>
                    <Art />
                  </section>
                  <div className="stats-row">
                    <div>
                      <span className="stat-icon green">
                        <Target size={22} />
                      </span>
                      <div>
                        <span className="stat-label">
                          Необходимый результат
                        </span>
                        <strong>
                          Выше 75 <small>баллов</small>
                        </strong>
                        <small>Тренировочный ориентир: 80–90</small>
                      </div>
                    </div>
                    <div>
                      <span className="stat-icon violet">
                        <CheckCheck size={22} />
                      </span>
                      <div>
                        <span className="stat-label">Сегодня решено</span>
                        <strong>
                          {today.length}{" "}
                          <small>
                            {today.length === 1 ? "задание" : "заданий"}
                          </small>
                        </strong>
                        <small>
                          {today.length
                            ? "Каждая попытка помогает учиться"
                            : "Начни с одного — этого достаточно"}
                        </small>
                      </div>
                    </div>
                    <div>
                      <span className="stat-icon peach">
                        <Repeat2 size={22} />
                      </span>
                      <div>
                        <span className="stat-label">Готово к повторению</span>
                        <strong>
                          {due.length}{" "}
                          <small>
                            {due.length === 1 ? "элемент" : "элементов"}
                          </small>
                        </strong>
                        <small>
                          {due.length
                            ? "Повторим то, что пора освежить"
                            : "Повторения появятся после практики"}
                        </small>
                      </div>
                    </div>
                  </div>
                  <div className="dashboard-grid">
                    <section className="panel next-panel">
                      <div className="section-header">
                        <h2>Следующий полезный шаг</h2>
                        <button
                          className="text-button"
                          onClick={() => navigate("course")}
                        >
                          Весь курс <ChevronRight size={15} />
                        </button>
                      </div>
                      <div className="recommended">
                        <span
                          className={
                            "topic-icon " +
                            course.blocks.find((b) => b.id === rec[0].block)
                              .color
                          }
                        >
                          <Icon name={rec[0].block} size={27} />
                        </span>
                        <div>
                          <span className="eyebrow">
                            {due.some((d) => d.topic === rec[0].id)
                              ? "ПОРА ПОВТОРИТЬ"
                              : "В ФОКУСЕ ПОДГОТОВКИ"}
                          </span>
                          <h3>{rec[0].title}</h3>
                          <p>{rec[0].definition}</p>
                        </div>
                      </div>
                      <div className="recommend-footer">
                        <span>
                          <Clock3 size={15} /> Короткий конспект и практика
                        </span>
                        <button
                          className="button soft"
                          onClick={() => openTopic(rec[0].id)}
                        >
                          Открыть тему <ChevronRight size={16} />
                        </button>
                      </div>
                    </section>
                    <section className="panel weekly">
                      <div className="section-header">
                        <h2>Твоя неделя</h2>
                        <CalendarDays size={18} />
                      </div>
                      <div className="week-bars">
                        {Array.from({ length: 7 }, (_, i) => {
                          const date = new Date(
                            Date.now() - (6 - i) * 86400000,
                          );
                          const n = progress.attempts.filter(
                            (a) => dayKey(a.at) === dayKey(date),
                          ).length;
                          return (
                            <div key={i}>
                              <span
                                className={
                                  "week-bar " + (i === 6 ? "current" : "")
                                }
                                style={{
                                  height: Math.max(7, Math.min(n, 12) * 5 + 7),
                                }}
                                title={n + " ответов"}
                              />
                              <span>
                                {new Intl.DateTimeFormat("ru-RU", {
                                  weekday: "short",
                                  timeZone: "Europe/Moscow",
                                }).format(date)}
                              </span>
                              {i === 6 && <i />}
                            </div>
                          );
                        })}
                      </div>
                      <p>
                        {today.length
                          ? "Сегодня ты уже сделал шаг вперёд."
                          : "Никаких потерянных серий. Просто возвращайся."}
                      </p>
                    </section>
                  </div>
                  <div className="section-header roomy">
                    <h2>Выбери свой формат</h2>
                    <span className="muted">
                      По настроению и свободному времени
                    </span>
                  </div>
                  <div className="format-grid">
                    <button onClick={() => navigate("course")}>
                      <span className="format-icon violet">
                        <BookOpen />
                      </span>
                      <h3>Разобраться в теме</h3>
                      <p>Суть, примеры и частые ловушки</p>
                      <ChevronRight size={18} />
                    </button>
                    <button onClick={() => navigate("practice")}>
                      <span className="format-icon green">
                        <Target />
                      </span>
                      <h3>Порешать задания</h3>
                      <p>Практика по темам и номерам</p>
                      <ChevronRight size={18} />
                    </button>
                    <button onClick={() => navigate("cards")}>
                      <span className="format-icon peach">
                        <Repeat2 />
                      </span>
                      <h3>Освежить в памяти</h3>
                      <p>Вспомни сам, затем проверь</p>
                      <ChevronRight size={18} />
                    </button>
                  </div>
                  <div className="quiet-note">
                    <Lightbulb size={19} />
                    <p>
                      Знать определение и узнавать его в тесте — разные навыки.
                      Здесь будем тренировать оба.
                    </p>
                  </div>
                </>
              )}
              {route === "course" && (
                <Course
                  course={course}
                  progress={progress}
                  search={search}
                  setSearch={setSearch}
                  onTopic={openTopic}
                />
              )}
              {route === "practice" && (
                <Practice
                  course={course}
                  progress={progress}
                  start={startSession}
                  resume={resume}
                />
              )}
              {route === "cards" && (
                <Cards
                  course={course}
                  progress={progress}
                  setProgress={setProgress}
                />
              )}
              {route === "progress" && (
                <Progress
                  course={course}
                  progress={progress}
                  onTopic={openTopic}
                />
              )}
              {route === "plan" && <Plan course={course} />}
              {route === "library" && (
                <Materials course={course} accessKey={key} notify={notify} />
              )}
              {route === "settings" && (
                <Settings
                  course={course}
                  progress={progress}
                  exportProgress={exportProgress}
                  importProgress={importProgress}
                  logout={logout}
                  setProgress={setProgress}
                  notify={notify}
                />
              )}
            </>
          )}
        </main>
        <footer className="app-footer">
          <span>общество. · Личная подготовка к ЕГЭ</span>
          <button onClick={() => navigate("library")}>
            Источники и материалы <ExternalLink size={12} />
          </button>
        </footer>
      </div>
      <nav className="bottom-nav">
        {NAV.map(([id, label, I]) => (
          <button
            key={id}
            onClick={() => navigate(id)}
            className={route === id && !detail ? "active" : ""}
          >
            <I size={21} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
function Course({ course, progress, search, setSearch, onTopic }) {
  const [block, setBlock] = useState("all");
  const filtered = course.topics.filter(
    (t) =>
      (block === "all" || t.block === block) &&
      `${t.title} ${t.term} ${t.definition}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ПОНЯТЬ. ЗАКРЕПИТЬ. ПРИМЕНИТЬ.</span>
          <h1>Твой курс</h1>
          <p>
            Все темы открыты. Знакомое проверяй, сложное разбирай подробнее.
          </p>
        </div>
        <Pill>{course.topics.length} тем</Pill>
      </div>
      <div className="search-field">
        <Search size={19} />
        <input
          data-course-search
          placeholder="Найти тему или понятие"
          aria-label="Найти тему"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button aria-label="Очистить поиск" onClick={() => setSearch("")}>
            <X size={17} />
          </button>
        )}
      </div>
      <details className="codifier-map">
        <summary>
          <FileText size={17} /> Карта кодификатора ФИПИ ·{" "}
          {course.codifier?.length || 0} позиций <ChevronDown size={16} />
        </summary>
        <p>{course.coverageNote}</p>
        <div>
          {(course.codifier || []).map((c) => (
            <button
              key={c.code}
              disabled={c.excluded}
              onClick={() => c.topics.length && onTopic(c.topics[0])}
            >
              <span>{c.code}</span>
              <b>{c.title}</b>
              {c.excluded ? (
                <small>Курсивное исключение 2027</small>
              ) : (
                <ChevronRight size={14} />
              )}
            </button>
          ))}
        </div>
        <p>
          Исключения и полный объём требований сверяй по{" "}
          <a
            href={course.sources.find((s) => s.id === "demo2027").url}
            target="_blank"
            rel="noreferrer"
          >
            официальному кодификатору
          </a>
          . Не все темы требуют отдельного большого урока.
        </p>
      </details>
      <div className="chips">
        <button
          className={block === "all" ? "selected" : ""}
          onClick={() => setBlock("all")}
        >
          Все разделы
        </button>
        {course.blocks.map((b) => (
          <button
            key={b.id}
            className={block === b.id ? "selected" : ""}
            onClick={() => setBlock(b.id)}
          >
            {b.title}
          </button>
        ))}
      </div>
      {!filtered.length && (
        <Empty icon={Search} title="Такой темы пока нет">
          Попробуй другое слово или убери фильтр.
        </Empty>
      )}
      {course.blocks
        .filter((b) => filtered.some((t) => t.block === b.id))
        .map((b) => (
          <section className="course-block" key={b.id}>
            <div className="section-header">
              <div className="block-title">
                <span className={"topic-icon small " + b.color}>
                  <Icon name={b.id} />
                </span>
                <div>
                  <h2>{b.title}</h2>
                  <p>{b.subtitle}</p>
                </div>
              </div>
              <span className="muted">
                {filtered.filter((t) => t.block === b.id).length} тем
              </span>
            </div>
            <div className="topic-list">
              {filtered
                .filter((t) => t.block === b.id)
                .map((t) => {
                  const evidence = topicEvidence(progress, t.id);
                  return (
                    <button
                      key={t.id}
                      className="topic-row"
                      onClick={() => onTopic(t.id)}
                    >
                      <span
                        className={
                          "topic-node " +
                          (evidence.retained
                            ? "checked"
                            : progress.completed.includes(t.id)
                              ? "read"
                              : "")
                        }
                      >
                        {evidence.retained ? (
                          <CheckCheck size={18} />
                        ) : progress.completed.includes(t.id) ? (
                          <Check size={18} />
                        ) : (
                          <BookOpen size={17} />
                        )}
                      </span>
                      <div>
                        <h3>{t.title}</h3>
                        <span>
                          {evidence.total
                            ? `${evidence.correct} из ${evidence.total} проверенных упражнений верно`
                            : "Конспект · карточки · практика"}
                        </span>
                      </div>
                      <Pill tone={evidence.retained ? "mint" : ""}>
                        {evidence.retained
                          ? "Есть повторная проверка"
                          : evidence.total
                            ? "В работе"
                            : "Нет проверки"}
                      </Pill>
                      <ChevronRight size={18} />
                    </button>
                  );
                })}
            </div>
          </section>
        ))}
    </>
  );
}
function Topic({
  topic: t,
  course,
  progress,
  onBack,
  onPractice,
  onCards,
  setProgress,
}) {
  const [deep, setDeep] = useState(false);
  const b = course.blocks.find((b) => b.id === t.block);
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ChevronRight size={16} />К темам
      </button>
      <div className="lesson-title">
        <span className={"topic-icon " + b.color}>
          <Icon name={t.block} size={28} />
        </span>
        <div>
          <Pill>{b.title}</Pill>
          <h1>{t.title}</h1>
        </div>
      </div>
      <div className="lesson-layout">
        <article className="lesson-body">
          <section className="definition-card">
            <span className="eyebrow">ГЛАВНОЕ ПОНЯТИЕ</span>
            <h2>{t.term}</h2>
            <p>{t.definition}</p>
          </section>
          <section className="panel lesson-section">
            <h2>Что нужно понимать</h2>
            {t.points.map((p, i) => (
              <div className="key-point" key={i}>
                <span>{i + 1}</span>
                <p>{p}</p>
              </div>
            ))}
          </section>
          <section className="example-box">
            <span>
              <Lightbulb size={18} /> На конкретном примере
            </span>
            <p>{t.example}</p>
          </section>
          <section className="trap-box">
            <h3>
              <AlertCircle size={19} /> Частая ловушка
            </h3>
            <p className="misconception">«{t.trap}»</p>
            <p>{t.correction}</p>
          </section>
          <button className="accordion-button" onClick={() => setDeep(!deep)}>
            Как перенести это в экзаменационный ответ{" "}
            <ChevronDown size={18} className={deep ? "rotated" : ""} />
          </button>
          {deep && (
            <div className="panel lesson-section">
              <p>
                Сначала выдели, что именно просят: понятие, признаки, объяснение
                или пример. Используй термин в нужном значении.
              </p>
              <p>
                Для объяснения раскрой механизм: что меняется, как это влияет на
                участников, к чему приводит. Для примера назови участников и их
                конкретные действия.
              </p>
              <p>
                Проверь количество запрошенных элементов. Правильная идея без
                второй части условия может не дать полного результата.
              </p>
              <div className="source-links">
                {t.sourceIds
                  .map((id) => course.sources.find((s) => s.id === id))
                  .filter(Boolean)
                  .map((s) => (
                    <a key={s.id} href={s.url} target="_blank" rel="noreferrer">
                      {s.title}
                      <ExternalLink size={13} />
                    </a>
                  ))}
              </div>
            </div>
          )}
          <button
            className="button outline"
            onClick={() =>
              setProgress((p) => ({
                ...p,
                completed: [...new Set([...p.completed, t.id])],
              }))
            }
          >
            {progress.completed.includes(t.id) ? (
              <CheckCheck size={17} />
            ) : (
              <Check size={17} />
            )}{" "}
            {progress.completed.includes(t.id)
              ? "Конспект отмечен прочитанным"
              : "Отметить конспект прочитанным"}
          </button>
          <p className="fine-print">
            Прочтение не засчитывается как подтверждённое знание. Для этого
            нужна практика.
          </p>
        </article>
        <aside className="lesson-aside">
          <div className="panel">
            <span className="eyebrow">ТЕПЕРЬ ПОПРОБУЙ САМ</span>
            <h3>От понимания к практике</h3>
            <p>Закрой конспект и проверь, получится ли применить идею.</p>
            <button
              className="button primary full"
              onClick={() =>
                onPractice({ topic: t.id, title: t.title, limit: 5 })
              }
            >
              <Play size={16} />
              Практика по теме
            </button>
            <button className="button soft full" onClick={onCards}>
              <Repeat2 size={17} />
              Карточки темы
            </button>
            <small>
              Упражнения авторские. Официальная демоверсия находится в разделе
              «Практика».
            </small>
          </div>
        </aside>
      </div>
    </>
  );
}
function Practice({ course, progress, start, resume }) {
  const [mode, setMode] = useState("mixed"),
    [block, setBlock] = useState("all"),
    [selectedNumber, setSelectedNumber] = useState(null);
  const official = course.questions.filter(
    (q) => q.source?.kind === "official",
  );
  const latest = new Map();
  for (const a of progress.attempts.filter((a) => !a.self))
    latest.set(a.qid, a);
  const mistakes = [...latest.values()].filter((a) => !a.correct).length;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ЗНАНИЯ В ДЕЙСТВИИ</span>
          <h1>Практика</h1>
          <p>От короткой проверки до развёрнутого ответа.</p>
        </div>
        <Pill>{course.questions.length} заданий</Pill>
      </div>
      {progress.session && (
        <div className="resume-banner">
          <div>
            <b>Есть незавершённое занятие</b>
            <span>
              {progress.session.title} ·{" "}
              {Math.min(
                progress.session.index + 1,
                progress.session.ids.length,
              )}{" "}
              из {progress.session.ids.length}
            </span>
          </div>
          <button className="button soft" onClick={resume}>
            Продолжить <Play size={15} />
          </button>
        </div>
      )}
      <div className="practice-modes">
        {[
          ["mixed", "Короткая практика", "Разные типы заданий", Target],
          [
            "official",
            "Демоверсия ФИПИ 2027",
            official.length + " официальных заданий",
            FileText,
          ],
          [
            "written",
            "Развёрнутые ответы",
            "Попытка, критерии, самопроверка",
            PenLine,
          ],
          [
            "mistakes",
            "Мои ошибки",
            mistakes + " заданий для разбора",
            RotateCcw,
          ],
          [
            "due",
            "Пора повторить",
            dueReviews(progress).filter((r) => r.kind === "question").length +
              " заданий по расписанию",
            Repeat2,
          ],
          [
            "objective",
            "Только короткие ответы",
            "Быстрая проверка без письменных заданий",
            CheckCheck,
          ],
        ].map(([id, title, sub, I]) => (
          <button
            key={id}
            className={"practice-mode " + (mode === id ? "selected" : "")}
            onClick={() => {
              setMode(id);
              setSelectedNumber(null);
            }}
          >
            <I size={23} />
            <b>{title}</b>
            <span>{sub}</span>
            {mode === id && <Check size={17} />}
          </button>
        ))}
      </div>
      {mode === "official" ? (
        <section className="panel practice-start">
          <Pill tone="mint">Официальный источник</Pill>
          <h2>Сначала реши. Затем открой критерии.</h2>
          <p>
            Задания из демоверсии ФИПИ 2027. Краткие ответы проверяются
            автоматически. Развёрнутые оцениваются по показанным критериям
            самостоятельно; это не экспертная проверка.
          </p>
          <div className="button-row">
            <button
              className="button primary"
              onClick={() =>
                start({
                  mode: "official",
                  limit: 25,
                  title: "Демоверсия ФИПИ · 2027",
                })
              }
            >
              Начать демоверсию <Play size={16} />
            </button>
            <a
              className="button outline"
              href={course.sources.find((s) => s.id === "demo2027").url}
              target="_blank"
              rel="noreferrer"
            >
              Оригинал и критерии <ExternalLink size={15} />
            </a>
          </div>
          <p className="fine-print">
            25 заданий · 210 минут · максимум 58 первичных баллов. Повторное
            решение знакомой демоверсии не измеряет готовность к новому
            варианту.
          </p>
        </section>
      ) : (
        <section className="panel practice-start">
          <h2>
            {mode === "mistakes"
              ? "Разобрать то, что не получилось"
              : mode === "written"
                ? "Тренировать полный ответ"
                : "Пять заданий. Один полезный шаг."}
          </h2>
          <p>
            {mode === "mistakes"
              ? "В этом режиме доступны задания с последним неверным ответом. Возвращайся к ним после разбора."
              : mode === "written"
                ? "Пиши самостоятельно. Образец откроется после сохранения попытки."
                : "Курс предложит сначала новые задания, затем те, где были ошибки."}
          </p>
          <label className="field-label" htmlFor="practice-block">
            Раздел
          </label>
          <select
            id="practice-block"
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
          <button
            className="button primary"
            onClick={() => {
              const allowed = course.topics
                .filter((t) => block === "all" || t.block === block)
                .map((t) => t.id);
              const qs = sessionQuestions(course, progress, {
                mode,
                limit: course.questions.length,
              })
                .filter((q) => allowed.includes(q.topic))
                .slice(0, 5);
              start({
                ids: qs.map((q) => q.id),
                title:
                  mode === "written"
                    ? "Развёрнутые ответы"
                    : mode === "mistakes"
                      ? "Работа над ошибками"
                      : "Короткая практика",
              });
            }}
          >
            Начать практику <Play size={16} />
          </button>
        </section>
      )}
      <div className="section-header roomy">
        <h2>Разбор номеров</h2>
        <span className="muted">Формат ЕГЭ · 2027</span>
      </div>
      <div className="number-grid">
        {(course.examGuide || []).map((n) => (
          <button
            key={n.number}
            className={selectedNumber === n.number ? "selected" : ""}
            onClick={() =>
              setSelectedNumber(selectedNumber === n.number ? null : n.number)
            }
          >
            <b>{n.number}</b>
            <span>
              {n.maxPoints}{" "}
              {n.maxPoints === 1
                ? "балл"
                : n.maxPoints < 5
                  ? "балла"
                  : "баллов"}
            </span>
          </button>
        ))}
      </div>
      {selectedNumber && (
        <NumberGuide
          guide={course.examGuide.find((n) => n.number === selectedNumber)}
          onStart={() =>
            start({
              number: selectedNumber,
              limit: 5,
              title: "Задание " + selectedNumber,
            })
          }
        />
      )}
      <section className="fipi-banner">
        <Landmark size={25} />
        <div>
          <h3>Открытый банк ФИПИ</h3>
          <p>
            Оригинальные задания на сайте составителей. Полный банк не загружен
            в приложение.
          </p>
        </div>
        <a
          className="button outline"
          href="https://ege.fipi.ru/bank/"
          target="_blank"
          rel="noreferrer"
        >
          Открыть банк <ExternalLink size={15} />
        </a>
      </section>
    </>
  );
}
function NumberGuide({ guide: g, onStart }) {
  return (
    <section className="panel number-guide">
      <Pill>
        Задание {g.number} · максимум {g.maxPoints}
      </Pill>
      <h2>{g.title}</h2>
      <p>{g.description}</p>
      <ol>
        {g.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <div className="inline-tip">
        <AlertCircle size={17} />
        <p>{g.trap}</p>
      </div>
      <button className="button primary" onClick={onStart}>
        Практика этого номера <Play size={16} />
      </button>
    </section>
  );
}
function Session({ course, progress, setProgress, update, onClose, notify }) {
  const s = progress.session;
  if (!s)
    return (
      <Empty
        title="Занятие завершено"
        action={
          <button className="button primary" onClick={onClose}>
            Вернуться
          </button>
        }
      />
    );
  const done = s.index >= s.ids.length,
    q = course.questions.find((q) => q.id === s.ids[s.index]);
  const selfChecks = s.ratings || {};
  if (done) {
    const responses = Object.values(s.responses),
      checked = responses.filter((r) => !r.self),
      right = checked.filter((r) => r.correct && !r.hinted).length;
    return (
      <section className="session-summary panel">
        <span className="success-orbit">
          <CheckCheck size={42} />
        </span>
        <Pill tone="mint">Занятие завершено</Pill>
        <h1>Ещё один шаг сделан.</h1>
        <p>
          Ошибки показывают, что повторить. Успех подтверждаем новой попыткой
          спустя время.
        </p>
        <div className="summary-stats">
          <div>
            <strong>{responses.length}</strong>
            <span>ответов сохранено</span>
          </div>
          <div>
            <strong>
              {checked.length ? `${right}/${checked.length}` : "—"}
            </strong>
            <span>верно без подсказки</span>
          </div>
          <div>
            <strong>{responses.filter((r) => r.self).length}</strong>
            <span>самопроверок</span>
          </div>
        </div>
        <p className="fine-print">
          Это результат занятия, а не прогноз балла ЕГЭ. Самопроверка не входит
          в точность автоматических ответов.
        </p>
        <button
          className="button primary"
          onClick={() => {
            setProgress((p) => ({ ...p, session: null }));
            onClose();
          }}
        >
          Готово <Check size={17} />
        </button>
      </section>
    );
  }
  const isOpen = q.type === "open";
  const selected = s.selection ?? (q.type === "multi" ? [] : "");
  const canCheck =
    q.type === "multi"
      ? selected.length > 0
      : String(selected).trim().length > 0;
  function check() {
    if (!canCheck || s.feedback) return;
    if (isOpen) {
      update({
        feedback: { self: true },
        responses: {
          ...s.responses,
          [q.id]: { answer: selected, self: true, at: Date.now() },
        },
      });
      setProgress((p) => ({ ...p, notes: { ...p.notes, [q.id]: selected } }));
      return;
    }
    const correct = checkAnswer(q, selected),
      score = scoreObjective(q, selected);
    setProgress((p) => {
      const next = recordAttempt(p, q, {
        answer: selected,
        correct,
        hinted: s.hinted,
      });
      return {
        ...next,
        session: {
          ...p.session,
          feedback: { correct, score },
          responses: {
            ...p.session.responses,
            [q.id]: {
              correct,
              hinted: s.hinted,
              score,
              answer: selected,
              at: Date.now(),
            },
          },
        },
      };
    });
  }
  function next() {
    if (isOpen && s.feedback) {
      const points = (q.rubric || []).reduce(
        (a, c, i) =>
          a +
          (q.examNumber === 24 && i === 1 && selfChecks[0] !== 3
            ? 0
            : selfChecks[i] || 0),
        0,
      );
      setProgress((p) => {
        const next = recordAttempt(p, q, {
          answer: selected,
          correct: false,
          self: true,
        });
        return {
          ...next,
          session: {
            ...p.session,
            index: p.session.index + 1,
            selection: null,
            feedback: null,
            hinted: false,
            ratings: {},
            responses: {
              ...p.session.responses,
              [q.id]: {
                ...p.session.responses[q.id],
                selfPoints: points,
                selfMax: q.maxPoints || 0,
              },
            },
          },
        };
      });
    } else
      update({
        index: s.index + 1,
        selection: null,
        feedback: null,
        hinted: false,
        ratings: {},
      });
    window.scrollTo(0, 0);
  }
  function choose(i) {
    if (s.feedback) return;
    update({
      selection:
        q.type === "multi"
          ? selected.includes(String(i))
            ? selected.filter((v) => v !== String(i))
            : [...selected, String(i)]
          : String(i),
    });
  }
  return (
    <div className="session">
      <div className="session-top">
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Прервать и сохранить занятие"
        >
          <X size={23} />
        </button>
        <div>
          <b>{s.title}</b>
          <span>
            Задание {s.index + 1} из {s.ids.length}
          </span>
        </div>
        <Pill>
          {q.source?.kind === "official" ? "ФИПИ · 2027" : "Авторское"}
        </Pill>
      </div>
      <div className="session-progress">
        <span style={{ width: (s.index / s.ids.length) * 100 + "%" }} />
      </div>
      <div className="question-card">
        <div className="question-meta">
          <span>
            {isOpen
              ? "Письменная практика"
              : q.type === "multi"
                ? "Несколько верных ответов"
                : q.type === "matching"
                  ? "Установи соответствие"
                  : q.type === "short"
                    ? "Краткий ответ"
                    : "Один верный ответ"}
          </span>
          {q.examNumber && <span>№ {q.examNumber}</span>}
        </div>
        <h2>{q.prompt}</h2>
        {q.context && (
          <details className="context-text">
            <summary>Текст к заданию</summary>
            <p>{q.context}</p>
          </details>
        )}
        {q.image && (
          <img
            className="question-image"
            src={q.image}
            alt={q.imageAlt || "Иллюстрация к заданию"}
          />
        )}
        {q.options && (
          <div className="answers">
            {q.options.map((option, i) => {
              const chosen = selected.includes
                ? selected.includes(String(i))
                : selected === String(i);
              const actualChosen =
                q.type === "multi" ? chosen : selected === String(i);
              let state = "";
              if (s.feedback) {
                const expected =
                  q.type === "multi"
                    ? q.answer.includes(String(i))
                    : String(q.answer) === String(i);
                if (expected) state = "correct";
                else if (actualChosen) state = "wrong";
              }
              return (
                <button
                  key={i}
                  className={
                    "answer " + (actualChosen ? "selected " : "") + state
                  }
                  disabled={!!s.feedback}
                  onClick={() => choose(i)}
                >
                  <span
                    className={
                      q.type === "multi" ? "answer-checkbox" : "answer-letter"
                    }
                  >
                    {state === "correct" ? (
                      <Check size={16} />
                    ) : state === "wrong" ? (
                      <X size={16} />
                    ) : q.type === "multi" ? (
                      actualChosen ? (
                        <Check size={14} />
                      ) : null
                    ) : (
                      String.fromCharCode(1040 + i)
                    )}
                  </span>
                  <span>
                    {q.source?.kind === "official" ? `${i + 1}) ` : ""}
                    {option}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {!q.options &&
          (isOpen ? (
            <>
              <textarea
                rows="7"
                aria-label="Твой ответ"
                value={selected}
                onChange={(e) => update({ selection: e.target.value })}
                placeholder="Сначала сформулируй ответ самостоятельно…"
                disabled={!!s.feedback}
              />
              <p className="fine-print">
                Черновик сохраняется на этом устройстве в зашифрованном виде.
              </p>
            </>
          ) : (
            <input
              className="short-input"
              aria-label="Твой ответ"
              value={selected}
              onChange={(e) => update({ selection: e.target.value })}
              placeholder={
                q.type === "matching" ? "Например: 231" : "Введи понятие"
              }
              disabled={!!s.feedback}
              onKeyDown={(e) => {
                if (e.key === "Enter") check();
              }}
            />
          ))}
        {!s.feedback && q.hint && (
          <button
            className="hint-button"
            onClick={() => update({ hinted: true })}
          >
            <Lightbulb size={17} />
            Показать подсказку
          </button>
        )}
        {s.hinted && !s.feedback && (
          <div className="hint-box">
            {q.hint}
            <small>Ответ будет отмечен как выполненный с подсказкой.</small>
          </div>
        )}
        {s.feedback && (
          <div
            className={
              "feedback " +
              (isOpen ? "self" : s.feedback.correct ? "correct" : "wrong")
            }
            role="status"
          >
            <h3>
              {isOpen ? (
                <>
                  <PenLine size={20} />
                  Сравни с критериями
                </>
              ) : s.feedback.correct ? (
                <>
                  <CheckCircle2 size={21} />
                  {s.hinted ? "Верно, с подсказкой" : "Верно"}
                </>
              ) : (
                <>
                  <Lightbulb size={21} />
                  Разберём, чтобы запомнить
                </>
              )}
            </h3>
            {isOpen ? (
              <>
                <p className="model-label">
                  {q.modelAnswerKind?.includes("author")
                    ? "Иллюстративный авторский ответ"
                    : "Один из возможных ответов"}
                </p>
                <p className="model-answer">{q.modelAnswer || q.explanation}</p>
                <div className="rubric">
                  {(q.rubric || []).map((c, i) => (
                    <label key={i}>
                      <span>{c.label}</span>
                      <select
                        aria-label={"Самопроверка критерий " + (i + 1)}
                        value={selfChecks[i] || 0}
                        disabled={
                          q.examNumber === 24 && i === 1 && selfChecks[0] !== 3
                        }
                        onChange={(e) =>
                          update({
                            ratings: {
                              ...selfChecks,
                              [i]: Number(e.target.value),
                              ...(q.examNumber === 24 &&
                              i === 0 &&
                              Number(e.target.value) < 3
                                ? { 1: 0 }
                                : {}),
                            },
                          })
                        }
                      >
                        {Array.from({ length: c.points + 1 }, (_, n) => (
                          <option key={n} value={n}>
                            {n} / {c.points}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <p className="fine-print">
                  Самопроверка. Для точного оценивания нужен разбор
                  преподавателя по полным официальным критериям.
                </p>
              </>
            ) : (
              <>
                <p>{q.explanation}</p>
                {s.feedback.score && q.source?.kind === "official" && (
                  <p className="fine-print">
                    По официальному ключу: {s.feedback.score.earned} из{" "}
                    {s.feedback.score.max} первичных баллов.
                  </p>
                )}
              </>
            )}
            {q.source?.kind === "official" && (
              <a href={q.source.url} target="_blank" rel="noreferrer">
                Оригинал задания и полный ключ <ExternalLink size={13} />
              </a>
            )}
          </div>
        )}
        <div className="question-actions">
          <span>
            <ShieldCheck size={14} />
            Можно прервать в любой момент
          </span>
          {s.feedback ? (
            <button className="button primary" onClick={next}>
              {s.index === s.ids.length - 1 ? "Завершить" : "Продолжить"}
              <ChevronRight size={17} />
            </button>
          ) : (
            <button
              className="button primary"
              disabled={!canCheck}
              onClick={check}
            >
              {isOpen ? "Сохранить и открыть критерии" : "Проверить"}
              <Check size={17} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
function Cards({ course, progress, setProgress, topicId, onBack }) {
  const [block, setBlock] = useState("all"),
    [dueOnly, setDueOnly] = useState(false),
    [queue, setQueue] = useState(null),
    [index, setIndex] = useState(0),
    [flipped, setFlipped] = useState(false);
  const pool = course.cards.filter(
    (c) =>
      (!topicId || c.topic === topicId) &&
      (block === "all" ||
        course.topics.find((t) => t.id === c.topic)?.block === block),
  );
  const dueIds = new Set(
    dueReviews(progress)
      .filter((r) => r.kind === "card")
      .map((r) => r.itemId),
  );
  const available = dueOnly ? pool.filter((c) => dueIds.has(c.id)) : pool;
  const card = queue ? course.cards.find((c) => c.id === queue[index]) : null;
  function begin() {
    const selected = [...available]
      .sort((a, b) => {
        const aa = progress.reviews["c:" + a.id],
          bb = progress.reviews["c:" + b.id];
        return (
          reviewRank(aa) - reviewRank(bb) || (aa?.due || 0) - (bb?.due || 0)
        );
      })
      .slice(0, 10);
    setQueue(selected.map((c) => c.id));
    setIndex(0);
    setFlipped(false);
  }
  function grade(rating) {
    setProgress((p) => rateCard(p, card, rating));
    setIndex((v) => v + 1);
    setFlipped(false);
  }
  return (
    <>
      {onBack && (
        <button className="back-link" onClick={onBack}>
          <ChevronRight size={16} />К теме
        </button>
      )}
      <div className="page-heading">
        <div>
          <span className="eyebrow">ВСПОМНИ САМ. ПОТОМ ПРОВЕРЬ.</span>
          <h1>Карточки</h1>
          <p>Определения и ловушки. Повторения возвращаются спустя время.</p>
        </div>
        <Pill>{pool.length} карточек</Pill>
      </div>
      {queue ? (
        card ? (
          <div className="flashcard-area">
            <div className="card-session-top">
              <span>
                {index + 1} / {queue.length}
              </span>
              <button className="text-button" onClick={() => setQueue(null)}>
                Закончить
              </button>
            </div>
            <button
              className={"flashcard " + (flipped ? "flipped" : "")}
              onClick={() => setFlipped(true)}
            >
              <Pill>
                {course.topics.find((t) => t.id === card.topic)?.title}
              </Pill>
              <span className="eyebrow">
                {flipped ? "ПРОВЕРЬ СЕБЯ" : "СНАЧАЛА ВСПОМНИ БЕЗ ПОДСКАЗКИ"}
              </span>
              <h2>{flipped ? card.back : card.front}</h2>
              {flipped ? (
                <p>{card.detail}</p>
              ) : (
                <span className="flip-label">
                  Нажми, чтобы открыть ответ <Repeat2 size={17} />
                </span>
              )}
            </button>
            {flipped ? (
              <div className="card-ratings">
                <button
                  className="button outline"
                  onClick={() => grade("again")}
                >
                  Ещё учу<small>Вернёмся завтра</small>
                </button>
                <button
                  className="button primary"
                  onClick={() => grade("good")}
                >
                  Вспомнил сам<small>Увеличить интервал</small>
                </button>
                <button className="button soft" onClick={() => grade("easy")}>
                  Было легко<small>Повторить позже</small>
                </button>
              </div>
            ) : (
              <button
                className="button primary full"
                onClick={() => setFlipped(true)}
              >
                Показать ответ
              </button>
            )}
            <p className="fine-print">
              Самооценка карточек учитывается отдельно от проверенных заданий.
              Ошибка не возвращает карточку через два вопроса.
            </p>
          </div>
        ) : (
          <Empty
            icon={CheckCheck}
            title="Круг завершён"
            action={
              <button className="button primary" onClick={() => setQueue(null)}>
                К карточкам
              </button>
            }
          >
            Все оценки сохранены. Следующее повторение — по расписанию.
          </Empty>
        )
      ) : (
        <>
          <div className="cards-intro">
            <div className="stack-art">
              <span />
              <span />
              <span>
                <Repeat2 size={44} />
              </span>
            </div>
            <div>
              <Pill tone="mint">Активное вспоминание</Pill>
              <h2>Пусть знания остаются.</h2>
              <p>
                Попробуй сформулировать ответ до переворота. Затем честно оцени,
                получилось ли вспомнить.
              </p>
            </div>
          </div>
          <section className="panel card-controls">
            <div className="chips">
              <button
                className={!dueOnly ? "selected" : ""}
                onClick={() => setDueOnly(false)}
              >
                Все карточки
              </button>
              <button
                className={dueOnly ? "selected" : ""}
                onClick={() => setDueOnly(true)}
              >
                Пора повторить · {pool.filter((c) => dueIds.has(c.id)).length}
              </button>
            </div>
            <label className="field-label" htmlFor="card-block">
              Раздел
            </label>
            <select
              id="card-block"
              value={block}
              onChange={(e) => setBlock(e.target.value)}
            >
              <option value="all">Все разделы</option>
              {course.blocks.map((b) => (
                <option value={b.id} key={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
            {available.length ? (
              <button className="button primary" onClick={begin}>
                Начать круг · до 10 карточек <Play size={16} />
              </button>
            ) : (
              <Empty icon={CheckCheck} title="Повторений пока нет">
                Можно выбрать все карточки и начать новый набор.
              </Empty>
            )}
            <p className="fine-print">
              Базовые интервалы: 1, 3, 7, 16, 35 и 70 дней. После ошибки —
              следующий день. Оценка «легко» немного увеличивает интервал.
            </p>
          </section>
        </>
      )}
    </>
  );
}
function Progress({ course, progress, onTopic }) {
  const objective = progress.attempts.filter((a) => !a.self);
  const correct = objective.filter((a) => a.correct && !a.hinted);
  const days = new Set(progress.attempts.map((a) => dayKey(a.at))).size;
  const unique = new Set(objective.map((a) => a.qid)).size;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ОПИРАЕМСЯ НА РЕЗУЛЬТАТЫ</span>
          <h1>Твой прогресс</h1>
          <p>Проверенные знания важнее количества открытых уроков.</p>
        </div>
        <Pill tone="mint">Цель: выше 75</Pill>
      </div>
      <div className="progress-metrics">
        <div className="panel">
          <Target />
          <strong>
            {objective.length
              ? Math.round((correct.length / objective.length) * 100) + "%"
              : "—"}
          </strong>
          <span>точность без подсказок</span>
        </div>
        <div className="panel">
          <CheckCheck />
          <strong>{unique}</strong>
          <span>разных заданий проверено</span>
        </div>
        <div className="panel">
          <CalendarDays />
          <strong>{days}</strong>
          <span>дней с практикой</span>
        </div>
        <div className="panel">
          <PenLine />
          <strong>{progress.attempts.filter((a) => a.self).length}</strong>
          <span>письменных самопроверок</span>
        </div>
      </div>
      <div className="quiet-note">
        <Lightbulb size={20} />
        <p>
          Точность в тренировке не переводится в балл ЕГЭ. Ответы с подсказкой и
          самопроверки не подтверждают самостоятельное решение. Для оценки
          готовности нужны новые полные варианты и проверка второй части.
        </p>
      </div>
      <section className="panel mastery">
        <h2>Карта разделов</h2>
        {course.blocks.map((b) => {
          const topics = course.topics.filter((t) => t.block === b.id),
            evidence = topics.map((t) => topicEvidence(progress, t.id)),
            checked = evidence.filter((e) => e.total > 0).length,
            retained = evidence.filter((e) => e.retained > 0).length;
          return (
            <div className="mastery-row" key={b.id}>
              <span className={"topic-icon small " + b.color}>
                <Icon name={b.id} />
              </span>
              <div>
                <div>
                  <b>{b.title}</b>
                  <span>
                    {checked} / {topics.length} тем проверено
                  </span>
                </div>
                <div className="meter">
                  <span
                    style={{ width: (checked / topics.length) * 100 + "%" }}
                  />
                </div>
                <small>
                  {retained
                    ? `${retained} тем с верным ответом после задержки`
                    : "Устойчивость знаний ещё предстоит проверить"}
                </small>
              </div>
            </div>
          );
        })}
      </section>
      <div className="section-header roomy">
        <h2>Куда направить внимание</h2>
      </div>
      <div className="focus-list">
        {recommendedTopics(course, progress)
          .slice(0, 5)
          .map((t) => {
            const e = topicEvidence(progress, t.id);
            return (
              <button key={t.id} onClick={() => onTopic(t.id)}>
                <Icon name={t.block} />
                <div>
                  <b>{t.title}</b>
                  <span>
                    {e.total
                      ? `${e.correct} из ${e.total} последних самостоятельных решений верно`
                      : "Проверки пока нет · исходный приоритет подготовки"}
                  </span>
                </div>
                <ChevronRight size={18} />
              </button>
            );
          })}
      </div>
    </>
  );
}
function Plan({ course }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">МИНИМУМ ЛИШНЕГО. МАКСИМУМ ПОЛЬЗЫ.</span>
          <h1>План подготовки</h1>
          <p>
            Начинаем понемногу сейчас. Увеличиваем нагрузку по реальным
            результатам.
          </p>
        </div>
        <Pill tone="mint">ЕГЭ · 2027</Pill>
      </div>
      <section className="goal-panel">
        <Target size={31} />
        <div>
          <h2>Обязательная цель — выше 75.</h2>
          <p>
            Тренировочный ориентир 80–90 создаёт запас. Экономию времени дают
            проверка знакомых тем, работа над конкретными ошибками и повторения.
          </p>
        </div>
      </section>
      <div className="plan-timeline">
        {course.plan.map((p, i) => (
          <section key={p.id}>
            <span className="plan-step">{i + 1}</span>
            <div className="panel">
              <span className="eyebrow">{p.subtitle}</span>
              <h2>{p.title}</h2>
              <p>{p.description}</p>
              <h4>Что должно получаться</h4>
              <ul className="check-list">
                {p.criteria.map((c, i) => (
                  <li key={i}>
                    <Check size={16} />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>
      <section className="panel">
        <h2>Как устроено одно занятие</h2>
        <div className="learning-cycle">
          {[
            ["Вспомнить", "Короткая попытка без конспекта"],
            ["Разобраться", "Объяснение конкретной ошибки"],
            ["Применить", "Новая задача или пример"],
            ["Вернуться", "Проверка спустя время"],
          ].map(([t, s], i) => (
            <div key={t}>
              <span>{i + 1}</span>
              <b>{t}</b>
              <p>{s}</p>
            </div>
          ))}
        </div>
        <p>
          За свободный промежуток можно выполнить один шаг. Несколько
          пропущенных дней не создают обязательства пройти всё за вечер.
        </p>
      </section>
      <section className="panel personal-profile">
        <h2>Что учитывает твой маршрут</h2>
        <div className="profile-columns">
          <div>
            <h3>Опора</h3>
            <ul>
              {course.profile.strengths.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Исходный фокус</h3>
            <ul>
              {course.profile.focus.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </div>
        <p className="fine-print">{course.profile.note}</p>
      </section>
    </>
  );
}
function Materials({ course, accessKey, notify }) {
  const [loadingFile, setLoadingFile] = useState(null);
  const [openedFiles, setOpenedFiles] = useState({});
  const urls = useRef([]);
  useEffect(
    () => () => urls.current.forEach((u) => URL.revokeObjectURL(u)),
    [],
  );
  async function prepareFile(m) {
    setLoadingFile(m.id);
    try {
      const res = await fetch(import.meta.env.BASE_URL + m.asset);
      if (!res.ok) throw new Error("Не удалось загрузить материал.");
      const bytes = await decryptBytes(await res.json(), accessKey);
      const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/pdf" }),
      );
      urls.current.push(url);
      setOpenedFiles((p) => ({ ...p, [m.id]: url }));
    } catch (e) {
      notify(e.message || "Не удалось открыть PDF.");
    } finally {
      setLoadingFile(null);
    }
  }
  const [search, setSearch] = useState("");
  const materials = (course.materials || []).filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ИСТОЧНИКИ, КОТОРЫМ МОЖНО ДОВЕРЯТЬ</span>
          <h1>Материалы</h1>
          <p>Официальные документы, учебные источники и твой архив.</p>
        </div>
      </div>
      <div className="source-grid">
        {course.sources.map((s) => (
          <a
            className="panel source-card"
            href={s.url}
            target="_blank"
            rel="noreferrer"
            key={s.id}
          >
            <span className="source-icon">
              <FileText size={23} />
            </span>
            <Pill>{s.type}</Pill>
            <h3>{s.title}</h3>
            {s.note && <p>{s.note}</p>}
            {s.checkedAt && <small>Проверено {s.checkedAt}</small>}
            <ExternalLink size={16} className="source-external" />
          </a>
        ))}
      </div>
      {course.archiveSummary && (
        <section className="panel archive-summary">
          <h2>Твой архив разобран</h2>
          <p>{course.archiveSummary.description}</p>
          <div className="archive-numbers">
            <span>
              <b>{course.archiveSummary.pdfCount}</b> PDF в каталоге
            </span>
            <span>
              <b>{course.archiveSummary.sampledCount}</b> документов проверено
              выборочно
            </span>
          </div>
          <p>{course.archiveSummary.note}</p>
          {course.archiveSummary.highlights?.map((h, i) => (
            <div className="archive-highlight" key={i}>
              <CheckCircle2 size={16} />
              <p>{h}</p>
            </div>
          ))}
          <a
            className="button outline"
            href={course.archiveSummary.url}
            target="_blank"
            rel="noreferrer"
          >
            Исходный архив <ExternalLink size={15} />
          </a>
        </section>
      )}
      {materials.length > 0 || search ? (
        <>
          <div className="section-header roomy">
            <h2>Каталог PDF</h2>
            <span className="muted">{course.materials.length} файлов</span>
          </div>
          <div className="search-field">
            <Search size={18} />
            <input
              aria-label="Поиск по архиву"
              placeholder="Название документа"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <p className="fine-print">
            Каталог не означает, что каждый документ прочитан и проверен. PDF
            остаются в исходном архиве; в репозитории их нет.
          </p>
          <div className="material-list">
            {materials.slice(0, 80).map((m, i) => (
              <div key={i}>
                <FileText size={18} />
                <span>{m.name}</span>
                <small>{m.category || "Материал архива"}</small>
                {m.asset &&
                  (openedFiles[m.id] ? (
                    <a
                      className="material-open"
                      href={openedFiles[m.id]}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Открыть PDF <ExternalLink size={13} />
                    </a>
                  ) : (
                    <button
                      className="material-open"
                      disabled={loadingFile === m.id}
                      onClick={() => prepareFile(m)}
                    >
                      {loadingFile === m.id ? "Открываем…" : "Подготовить PDF"}
                      <LockKeyhole size={13} />
                    </button>
                  ))}
                {m.annotation && (
                  <details className="material-note">
                    <summary>Что проверено и что учесть</summary>
                    <p>{m.annotation}</p>
                  </details>
                )}
              </div>
            ))}
          </div>
          {materials.length > 80 && (
            <p className="fine-print">
              Показаны первые 80 совпадений. Уточни поиск.
            </p>
          )}
        </>
      ) : null}
    </>
  );
}
function Settings({
  course,
  progress,
  exportProgress,
  importProgress,
  logout,
  setProgress,
  notify,
}) {
  const input = useRef(null);
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ТВОИ ДАННЫЕ ПОД ТВОИМ КОНТРОЛЕМ</span>
          <h1>Настройки</h1>
          <p>Курс и прогресс хранятся в зашифрованном виде.</p>
        </div>
      </div>
      <section className="panel settings-panel">
        <h2>Прогресс и резервные копии</h2>
        <p>
          Прогресс сохраняется только в этом браузере. Для перехода на другое
          устройство экспортируй файл и открой его там с тем же личным ключом.
        </p>
        <div className="button-row">
          <button className="button primary" onClick={exportProgress}>
            <Download size={17} />
            Экспорт прогресса
          </button>
          <button
            className="button outline"
            onClick={() => input.current.click()}
          >
            <Upload size={17} />
            Восстановить из файла
          </button>
          <input
            type="file"
            accept="application/json,.json"
            ref={input}
            className="hidden"
            onChange={(e) => {
              importProgress(e.target.files[0]);
              e.target.value = "";
            }}
          />
        </div>
        <div className="inline-tip">
          <ShieldCheck size={19} />
          <p>
            Ключ не хранится в исходном коде. Опция запоминания сохраняет
            неэкспортируемый ключ в хранилище браузера. Любой, кто пользуется
            твоим разблокированным устройством, сможет открыть курс.
          </p>
        </div>
      </section>
      <section className="panel settings-panel">
        <h2>Завершить работу</h2>
        <p>
          Закрытие курса удаляет сохранённый на устройстве ключ. Зашифрованный
          прогресс останется. Для следующего входа понадобится личный ключ.
        </p>
        <button className="button outline" onClick={logout}>
          <LogOut size={17} />
          Закрыть курс и забыть ключ
        </button>
      </section>
      <section className="panel settings-panel">
        <h2>Начать заново</h2>
        <p>
          Удалит ответы, расписание повторений и заметки на этом устройстве.
          Сначала рекомендуем экспортировать прогресс.
        </p>
        <button
          className="button danger"
          onClick={() => {
            if (
              confirm(
                "Удалить текущий прогресс? Это нельзя отменить без резервной копии.",
              )
            ) {
              setProgress(EMPTY_PROGRESS());
              notify("Прогресс очищен. Курс доступен заново.");
            }
          }}
        >
          <RotateCcw size={17} />
          Сбросить прогресс
        </button>
      </section>
      <p className="fine-print">
        Версия курса {course.edition} · документы проверены {course.checkedAt}.
        Обновления курса не требуют сброса прогресса.
      </p>
    </>
  );
}
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker
      .register(import.meta.env.BASE_URL + "sw.js", {
        scope: import.meta.env.BASE_URL,
      })
      .catch(() => {}),
  );
}
createRoot(document.getElementById("root")).render(<App />);
