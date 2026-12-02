import { useEffect, useMemo, useRef, useState } from "react";
import WidgetPreview from "./components/WidgetPreview";
import {
  IconArrowDown,
  IconBraces,
  IconCheck,
  IconClose,
  IconDownload,
  IconDots,
  IconPhone,
  IconPlay,
  IconPlus,
  IconShare,
} from "./components/Icons";
import { DEFAULT_CONFIG, MAX_LESSONS, WidgetConfig, buildScript } from "./lib/script";

const STORAGE_KEY = "scriptable-schedule-config-v1";
const DAY_CHIPS = [
  { d: 1, l: "Пн" },
  { d: 2, l: "Вт" },
  { d: 3, l: "Ср" },
  { d: 4, l: "Чт" },
  { d: 5, l: "Пт" },
  { d: 6, l: "Сб" },
  { d: 0, l: "Вс" },
];

const SERVER_EXAMPLE = `// Отдельный сервер НУЖЕН ТОЛЬКО для источников, которые нельзя запросить
// напрямую с iPhone (например, Яндекс Карты: страница остановки требует
// CSRF-токен, cookie и защиту от ботов).
//
// К открытому API транспорта Санкт-Петербурга (ОРГП,
// transport.orgp.spb.ru/Portal/transport/internalapi/forecast/bystop) виджет
// на iPhone обращается НАПРЯМУЮ через new Request(LIVE_URL) — без сервера,
// без прокси. Пример такой ссылки — в блоке «Как получить stopID» (раздел выше).
//
// Этот файл оставлен для случая «Яндекс и т.п.»: сервер забирает прогноз в
// фоне и отдаёт виджету готовое { "minutes": 12 }.
//
// node server.mjs   (Node.js 18 или новее, без зависимостей)
import http from "node:http";

const ROUTE = "42";            // номер вашего автобуса
const STOP_ID = "stop__9643291"; // ID остановки из ссылки Яндекс Карт (masstransit[stopId]=...)
const REFRESH_MS = 90 * 1000;  // как часто спрашивать Яндекс

let cache = { minutes: null, updated: 0 };

// ВАЖНО: эту функцию нужно подключить к источнику данных.
// Она должна вернуть массив времён прибытия нужного маршрута в секундах (unix time),
// например [1765020120, 1765020900].
// Источники: YandexTransportProxy (getStopInfo -> Transport[] -> BriefSchedule.Events[].Estimated.value)
// или парсинг страницы остановки как в проекте BusBot.
async function getEstimates(route, stopId) {
  // пример для YandexTransportProxy, который запущен рядом и отдаёт JSON по HTTP:
  // const r = await fetch("http://127.0.0.1:XXXX/stop?id=" + stopId);
  // const json = await r.json();
  // const t = json.data.properties.StopMetaData.Transport.find(x => x.name === route);
  // return (t?.BriefSchedule?.Events ?? []).map(e => (e.Estimated ?? e.Scheduled)?.value).filter(Boolean);
  return [];
}

async function refresh() {
  try {
    const times = await getEstimates(ROUTE, STOP_ID);
    const nowSec = Date.now() / 1000;
    const next = times.map(t => t - nowSec).filter(s => s > -30).sort((a, b) => a - b)[0];
    if (next !== undefined) cache = { minutes: Math.max(0, Math.round(next / 60)), updated: Date.now() };
  } catch (e) {
    console.error("refresh failed", e.message);
  }
}
refresh();
setInterval(refresh, REFRESH_MS);

http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  const fresh = Date.now() - cache.updated < 5 * 60 * 1000; // данные старше 5 минут не отдаём
  res.end(JSON.stringify(fresh ? { minutes: cache.minutes } : {}));
}).listen(3000, () => console.log("http://localhost:3000"));
`;

/** Показывает, что сайт можно установить на домашний экран (PWA) */
function InstallHint() {
  const [mode, setMode] = useState<"ios" | "android" | "installed" | "none">("none");
  const [closed, setClosed] = useState(() => {
    try {
      return localStorage.getItem("pwa-hint-closed") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      // iOS Safari отдаёт это свойство
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return setMode("installed");

    const ua = navigator.userAgent;
    if (/iPad|iPhone|iPod/.test(ua)) return setMode("ios");
    if (/Android/.test(ua)) return setMode("android");
    setMode("none");
  }, []);

  if (closed || mode === "none" || mode === "installed") return null;

  const hide = () => {
    setClosed(true);
    try {
      localStorage.setItem("pwa-hint-closed", "1");
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="animate-in pointer-events-auto fixed bottom-3 left-3 right-3 z-50 mx-auto max-w-md rounded-2xl border border-white/15 bg-[#0d0d12]/95 p-4 text-sm text-white/75 shadow-2xl backdrop-blur-xl sm:left-auto sm:right-4 sm:bottom-4">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sky-500/20 text-sky-300">
          <IconPhone size={18} />
        </span>
        <div className="min-w-0">
          <div className="font-semibold text-white">Поставить как приложение</div>
          <p className="mt-1 leading-relaxed">
            {mode === "ios" ? (
              <>
                В Safari нажми{" "}
                <b className="inline-flex items-center gap-1 align-middle text-white">
                  <IconShare size={14} /> «Поделиться»
                </b>{" "}
                → <b>«На экран "Домой"»</b>. Откроется на весь экран и будет работать офлайн.
              </>
            ) : (
              <>
                Меню браузера{" "}
                <b className="inline-flex items-center gap-1 align-middle text-white">
                  <IconDots size={14} /> «Ещё»
                </b>{" "}
                → <b>«Установить приложение»</b> (или «Добавить на главный экран»). Откроется на весь
                экран и будет работать офлайн.
              </>
            )}
          </p>
        </div>
        <button
          onClick={hide}
          aria-label="Скрыть подсказку"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white/40 hover:bg-white/10 hover:text-white/80"
        >
          <IconClose size={16} />
        </button>
      </div>
    </div>
  );
}

// text-base (16px) обязателен: при меньшем шрифте iOS зумит страницу по тапу в поле
const inputCls =
  "w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-base sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-sky-400/70 focus:bg-white/[0.07]";

/** Плавное появление секции, когда она попадает в экран */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.classList.add("is-visible");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.classList.add("is-visible");
            io.unobserve(el);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);

    // страховка: если observer почему-то не сработал (старый Safari, ошибка
    // в настройках), контент всё равно должен появиться, а не остаться невидимым
    const fallback = window.setTimeout(() => el.classList.add("is-visible"), 1500);

    return () => {
      window.clearTimeout(fallback);
      io.disconnect();
    };
  }, []);
  return ref;
}

function Section({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useReveal<HTMLElement>();
  return (
    <section
      id={id}
      ref={ref}
      className="reveal mt-16 transition-[opacity,transform] duration-700 ease-out"
    >
      <h2 className="mb-4 text-[22px] leading-tight sm:mb-6 sm:text-3xl font-bold break-words">{title}</h2>
      {children}
    </section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 rounded-2xl bg-white/[0.04] border border-white/10 p-4 sm:gap-4 sm:p-5">
      <div className="shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-sky-500 text-black font-bold grid place-items-center">
        {n}
      </div>
      <div>
        <div className="font-semibold text-base sm:text-lg leading-snug">{title}</div>
        <div className="text-white/70 text-[14px] sm:text-base mt-1 leading-relaxed break-words">{children}</div>
      </div>
    </li>
  );
}

export default function App() {
  const [cfg, setCfg] = useState<WidgetConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch {
      /* ignore */
    }
    return DEFAULT_CONFIG;
  });
  const [simTime, setSimTime] = useState<string>("");
  const [tick, setTick] = useState(() => new Date());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  }, [cfg]);

  useEffect(() => {
    const id = setInterval(() => setTick(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  const previewDate = useMemo(() => {
    if (!simTime) return tick;
    const [h, m] = simTime.split(":").map(Number);
    const d = new Date(tick);
    d.setHours(h || 0, m || 0, 0, 0);
    return d;
  }, [simTime, tick]);

  const code = useMemo(() => buildScript(cfg), [cfg]);

  const set = <K extends keyof WidgetConfig>(k: K, v: WidgetConfig[K]) =>
    setCfg((c) => ({ ...c, [k]: v }));

  const setLesson = (i: number, patch: Partial<{ time: string; name: string }>) =>
    set(
      "lessons",
      cfg.lessons.map((l, idx) => (idx === i ? { ...l, ...patch } : l))
    );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const download = () => {
    const blob = new Blob([code], { type: "text/javascript" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Schedule Widget.js";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#07070a] text-white">
      <div className="aurora pointer-events-none fixed inset-0 -z-0 w-full max-w-full overflow-hidden opacity-60 [background:radial-gradient(60%_40%_at_50%_0%,rgba(56,130,246,0.25),transparent_70%)]" />
      <div className="relative mx-auto max-w-6xl px-3 sm:px-6 py-8 sm:py-14">
        {/* HERO */}
        <header className="text-center max-w-3xl mx-auto">
          <div className="animate-in inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
            <span className="online-dot inline-block h-1.5 w-1.5 rounded-full bg-sky-400" />
            <IconBraces size={14} className="text-sky-300" /> Scriptable · iOS виджет
          </div>
          <h1 className="animate-in mt-4 text-[32px] leading-[1.1] sm:mt-5 sm:text-6xl font-extrabold tracking-tight [animation-delay:120ms]">
            Виджет <span className="text-sky-400">расписания</span> и автобуса
          </h1>
          <p className="animate-in mt-3 text-white/60 text-[15px] leading-relaxed sm:mt-4 sm:text-lg [animation-delay:240ms]">
            Уроки на сегодня, время до остановки и сколько минут осталось до автобуса — прямо на
            рабочем столе iPhone. Настрой под себя, скопируй код и вставь в Scriptable.
          </p>
          <a
            href="#generator"
            className="animate-in inline-block mt-6 rounded-full bg-sky-500 hover:bg-sky-400 hover:shadow-[0_10px_30px_-10px_rgba(56,189,248,0.8)] transition text-black font-semibold px-6 py-3 [animation-delay:360ms]"
          >
            Собрать мой виджет
            <IconArrowDown size={16} className="ml-2 inline-block align-[-2px]" />
          </a>
        </header>

        {/* GENERATOR */}
        <Section id="generator" title="1. Настрой и посмотри превью">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* FORM */}
            <div className="min-w-0 rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5 space-y-5 sm:space-y-6">
              <div>
                <div className="text-sm font-semibold mb-2 text-white/80">Уроки</div>
                <div className="space-y-2">
                  {cfg.lessons.map((l, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        type="time"
                        value={l.time}
                        onChange={(e) => setLesson(i, { time: e.target.value })}
                        className={inputCls + " !w-[104px] shrink-0 tabular-nums sm:!w-28"}
                      />
                      <input
                        value={l.name}
                        placeholder="Предмет"
                        onChange={(e) => setLesson(i, { name: e.target.value })}
                        className={inputCls}
                      />
                      <button
                        onClick={() =>
                          set(
                            "lessons",
                            cfg.lessons.filter((_, idx) => idx !== i)
                          )
                        }
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 text-white/50 hover:bg-red-500/25 hover:text-red-300 border border-white/10"
                        aria-label="Удалить урок"
                      >
                        <IconClose size={16} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  disabled={cfg.lessons.length >= MAX_LESSONS}
                  onClick={() => set("lessons", [...cfg.lessons, { time: "14:00", name: "" }])}
                  className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-[15px] text-sky-400 hover:text-sky-300 hover:bg-sky-400/10 disabled:text-white/30 disabled:hover:bg-transparent sm:mt-3"
                >
                  <IconPlus size={16} /> Добавить урок
                  <span className="text-white/35">
                    {cfg.lessons.length}/{MAX_LESSONS}
                  </span>
                </button>
                {cfg.lessons.length > 6 && (
                  <p className="mt-1 text-xs text-white/40">
                    Больше 6 уроков — шрифт в среднем виджете автоматически уменьшается. Для
                    крупного текста используй большой (Large) виджет.
                  </p>
                )}
              </div>

              <div>
                <div className="text-sm font-semibold mb-2 text-white/80">Дни с уроками</div>
                <div className="flex flex-wrap gap-2">
                  {DAY_CHIPS.map(({ d, l }) => {
                    const on = cfg.days.includes(d);
                    return (
                      <button
                        key={d}
                        onClick={() =>
                          set("days", on ? cfg.days.filter((x) => x !== d) : [...cfg.days, d])
                        }
                        className={`min-h-11 min-w-[52px] rounded-full px-3 text-[15px] border transition active:scale-95 ${
                          on
                            ? "bg-sky-500 text-black border-sky-500 font-semibold"
                            : "bg-white/5 border-white/10 text-white/60"
                        }`}
                      >
                        {l}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <label className="text-sm text-white/80">
                  До остановки, мин
                  <input
                    type="number"
                    min={0}
                    value={cfg.walkMin}
                    onChange={(e) => set("walkMin", Math.max(0, +e.target.value))}
                    className={inputCls + " mt-1"}
                  />
                </label>
                <label className="text-sm text-white/80">
                  № автобуса
                  <input
                    value={cfg.busNumber}
                    onChange={(e) => set("busNumber", e.target.value)}
                    className={inputCls + " mt-1"}
                  />
                </label>
                <label className="col-span-2 text-sm text-white/80 sm:col-span-1">
                  Урок, мин
                  <input
                    type="number"
                    min={10}
                    value={cfg.lessonDuration}
                    onChange={(e) => set("lessonDuration", Math.max(10, +e.target.value))}
                    className={inputCls + " mt-1"}
                  />
                </label>
              </div>

              <div>
                <div className="flex justify-between text-sm font-semibold mb-2 text-white/80">
                  <span>Прозрачность фона виджета</span>
                  <span className="text-sky-300">{100 - cfg.opacity}% прозрачный</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={100 - cfg.opacity}
                  onChange={(e) => set("opacity", 100 - +e.target.value)}
                  className="w-full accent-sky-400"
                />
              </div>

              <div>
                <div className="text-sm font-semibold mb-2 text-white/80">Как считать автобус</div>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {(
                    [
                      ["interval", "Ходит каждые N минут"],
                      ["times", "По точному расписанию"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      onClick={() => set("busMode", v)}
                      className={`min-h-11 rounded-xl px-3 text-sm border transition active:scale-[0.98] ${
                        cfg.busMode === v
                          ? "bg-sky-500/20 border-sky-400 text-sky-200"
                          : "bg-white/5 border-white/10 text-white/60"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {cfg.busMode === "interval" ? (
                  <label className="text-sm text-white/80">
                    Интервал, мин
                    <input
                      type="number"
                      min={1}
                      value={cfg.busInterval}
                      onChange={(e) => set("busInterval", Math.max(1, +e.target.value))}
                      className={inputCls + " mt-1"}
                    />
                  </label>
                ) : (
                  <label className="text-sm text-white/80">
                    Время отправления на вашей остановке (через запятую)
                    <textarea
                      rows={3}
                      value={cfg.busTimes}
                      onChange={(e) => set("busTimes", e.target.value)}
                      className={inputCls + " mt-1"}
                    />
                  </label>
                )}
                <div className="mt-4">
                <label className="block text-sm text-white/80">
                  Ссылка на прогноз остановки (необязательно)
                  <input
                    value={cfg.liveUrl}
                    placeholder="http://transport.orgp.spb.ru/Portal/transport/internalapi/forecast/bystop?stopID=..."
                    onChange={(e) => set("liveUrl", e.target.value.replace(/[\s\u200b]+/g, ""))}
                    autoComplete="off"
                    spellCheck={false}
                    inputMode="url"
                    className={inputCls + " mt-1"}
                  />
                </label>
                <div className="mt-1 text-xs text-white/40 leading-relaxed">
                    Вставь прямую ссылку на прогноз остановки (например,{" "}
                    <code className="break-all text-sky-300">
                      http://transport.orgp.spb.ru/Portal/transport/internalapi/forecast/bystop?stopID=...
                    </code>
                    ) — виджет запросит её сам, прямо с iPhone, без сервера. Оставь поле пустым,
                    чтобы виджет работал только по локальному расписанию (BUS_TIMES / BUS_INTERVAL).
                    При ошибке или недоступности эндпоинта сработает fallback на локальное
                    расписание — виджет не упадёт. Как узнать stopID — в{" "}
                    <a href="#stopid" className="text-sky-400 hover:text-sky-300 underline">
                      блоке ниже
                    </a>
                    .
                </div>
                </div>
              </div>
            </div>

            {/* PREVIEW */}
            <div className="min-w-0 self-start lg:sticky lg:top-6">
              <div
                className="rounded-3xl border border-white/10 p-3 sm:p-8 flex flex-col items-center gap-4 sm:gap-5"
                style={{
                  background:
                    "radial-gradient(circle at 20% 15%, #5b8cff 0%, transparent 45%), radial-gradient(circle at 85% 80%, #ff5fa2 0%, transparent 45%), linear-gradient(160deg,#0b1d3a,#1d0f2e)",
                }}
              >
                <div className="animate-fade w-full flex justify-center">
                  <WidgetPreview cfg={cfg} date={previewDate} />
                </div>
                <div className="flex w-full items-center gap-2 text-sm text-white/70 flex-wrap justify-center sm:gap-3">
                  <span>Проверить на время:</span>
                  <input
                    type="time"
                    value={simTime}
                    onChange={(e) => setSimTime(e.target.value)}
                    className={inputCls + " !w-[116px] text-center tabular-nums sm:!w-28"}
                  />
                  {simTime && (
                    <button onClick={() => setSimTime("")} className="min-h-11 px-2 text-sky-400">
                      сейчас
                    </button>
                  )}
                </div>
                <p className="text-xs text-white/40 text-center">
                  Превью показывает, как виджет поведёт себя в выбранное время: текущий урок
                  подсвечивается зелёным, прошедшие тускнеют, а если на автобус не успеть — таймер
                  станет оранжевым. Превью всегда считает по локальному расписанию: сетевые
                  запросы к «живой» ссылке делает только сам виджет на iPhone.
                </p>
              </div>
            </div>
          </div>
        </Section>

        {/* CODE */}
        <Section id="code" title="2. Скопируй готовый код">
          <div className="min-w-0 rounded-3xl border border-white/10 bg-[#0d0d12] overflow-hidden">
            <div className="flex flex-col items-stretch gap-2 px-3 py-3 border-b border-white/10 sm:flex-row sm:items-center sm:justify-between sm:px-4">
              <div className="text-sm text-white/60 font-mono">Schedule Widget.js</div>
              <div className="flex gap-2">
                <button
                  onClick={download}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm hover:bg-white/10"
                >
                  <IconDownload size={15} /> Скачать .js
                </button>
                <button
                  onClick={copy}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-sky-500 hover:bg-sky-400 hover:shadow-[0_8px_24px_-8px_rgba(56,189,248,0.9)] text-black font-semibold px-4 text-sm"
                >
                  {copied ? (
                    <>
                      <IconCheck size={15} /> Скопировано
                    </>
                  ) : (
                    "Копировать код"
                  )}
                </button>
              </div>
            </div>
            <pre className="p-3 sm:p-4 text-[11px] sm:text-[13px] leading-relaxed overflow-auto max-h-[420px] sm:max-h-[480px] text-emerald-100/90 font-mono whitespace-pre [-webkit-overflow-scrolling:touch]">
              {code}
            </pre>
          </div>
        </Section>

        {/* INSTALL */}
        <Section id="install" title="3. Как установить на iPhone">
          <ol className="grid gap-3">
            <Step n={1} title="Скачай Scriptable">
              Открой App Store и найди приложение <b>Scriptable</b> (иконка с фигурными скобками{" "}
              <IconBraces size={14} className="inline-block align-[-2px] text-sky-300" />). Оно
              бесплатное. Работает на iPhone и iPad с iOS 14 и новее.
            </Step>
            <Step n={2} title="Создай новый скрипт">
              Открой Scriptable и нажми <b>«+»</b> в правом верхнем углу. Откроется пустой
              редактор.
            </Step>
            <Step n={3} title="Вставь код">
              Здесь на сайте нажми <b>«Копировать код»</b>, перейди в Scriptable, нажми в редакторе
              и выбери «Вставить». Если сайт открыт на компьютере — отправь код себе в Telegram
              «Избранное» или через AirDrop и скопируй оттуда.
            </Step>
            <Step n={4} title="Назови скрипт и проверь">
              Нажми на название вверху (по умолчанию «Untitled Script») и назови, например,{" "}
              <b>Расписание</b>. Затем нажми кнопку{" "}
              <b className="inline-flex items-center gap-1 align-middle">
                <IconPlay size={13} /> Run
              </b>{" "}
              справа снизу — появится
              предпросмотр виджета. Если всё видно, значит код работает.
            </Step>
            <Step n={5} title="Добавь виджет на рабочий стол">
              Зажми пустое место на домашнем экране → нажми <b>«+»</b> слева сверху → найди{" "}
              <b>Scriptable</b> → выбери <b>средний размер (Medium)</b> → «Добавить виджет».
            </Step>
            <Step n={6} title="Привяжи скрипт к виджету">
              Нажми на добавленный виджет (на нём будет надпись «Select script in widget
              configuration») — или зажми его и выбери «Изменить виджет». В поле <b>Script</b>{" "}
              выбери «Расписание». В <b>When Interacting</b> оставь «Open App» или выбери «Run
              Script». Готово!
            </Step>
          </ol>
        </Section>

        {/* STOP ID */}
        <Section id="stopid" title="Как получить stopID (СПб / Колпино, без сервера)">
          <div className="card-lift rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
            <ol className="grid gap-3">
              <Step n={1} title="Скачай справочник остановок (GTFS)">
                Открой на iPhone или компьютере{" "}
                <code className="text-sky-300 break-all">
                  http://transport.orgp.spb.ru/Portal/transport/internalapi/gtfs/feed.zip
                </code>{" "}
                и распакуй архив.
              </Step>
              <Step n={2} title="Найди свою остановку в stops.txt">
                Открой файл <code className="text-sky-300">stops.txt</code>, найди строку с нужной
                остановкой по колонке <code className="text-sky-300">stop_name</code> (например,
                «Колпино, …») и скопируй значение{" "}
                <code className="text-sky-300">stop_id</code>.
              </Step>
              <Step n={3} title="Проверь ссылку в Safari">
                Подставь id вместо <code className="text-sky-300">&lt;id&gt;</code> в{" "}
                <code className="text-sky-300 break-all">
                  http://transport.orgp.spb.ru/Portal/transport/internalapi/forecast/bystop?stopID=&lt;id&gt;
                </code>{" "}
                и открой ссылку в Safari. Если в ответ пришёл JSON с прогнозом — вставь эту же
                ссылку в поле «Ссылка на прогноз остановки» выше, и виджет будет ходить по ней
                напрямую с iPhone, без своего сервера.
              </Step>
            </ol>
            <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4 text-sm text-white/75 leading-relaxed">
              <b className="text-amber-300">Пока не подтверждено:</b> доступность ручки{" "}
              <code className="text-sky-300">forecast/bystop</code> и формат её ответа в боевых
              условиях ещё не проверены — это неофициальный внутренний API портала. Поэтому виджет
              разбирает ответ эвристикой (<code className="text-sky-300">parseOrgpForecast</code>) и
              при любой ошибке, таймауте или неожиданном формате молча возвращается к локальному
              расписанию. Ручка может измениться или закрыться в любой момент.
            </div>
          </div>
        </Section>

        {/* HOW IT WORKS */}
        <Section id="how" title="Как это работает">
          <div className="grid md:grid-cols-2 gap-4">
            {[
              [
                "Scriptable — это JavaScript на iPhone",
                "Приложение запускает обычный JavaScript и даёт доступ к элементам iOS: виджетам, иконкам SF Symbols, цветам и шрифтам. Наш код рисует виджет из текстов и картинок.",
              ],
              [
                "Левая часть — уроки",
                "Код смотрит, какой сегодня день недели. Если он есть в LESSON_DAYS, выводит список уроков. Текущий урок (по времени начала + длительность) подсвечивается зелёным, прошедшие — тускнеют. В выходной пишет «Сегодня выходной».",
              ],
              [
                "Правая часть — дорога до школы",
                "«До остановки» — это число WALK_MINUTES, которое вы задаёте сами. Время до автобуса считается от текущего времени: либо по точному списку отправлений BUS_TIMES, либо по интервалу BUS_INTERVAL («каждые 15 минут»).",
              ],
              [
                "Цвет таймера автобуса",
                "Если до автобуса больше минут, чем идти до остановки — таймер зелёный. Если меньше — оранжевый с подписью «Не успеваешь — беги!».",
              ],
              [
                "Обновление",
                "iOS сам решает, когда обновлять виджет, обычно раз в 5–15 минут. Поэтому минуты могут «отставать». Это ограничение iOS, а не ошибка. При открытии рабочего стола виджет часто обновляется.",
              ],
              [
                "Данные автобуса: расписание или онлайн",
                "По умолчанию виджет считает время по вашему расписанию (BUS_TIMES / BUS_INTERVAL), а не по GPS автобуса. Если в поле «Ссылка на прогноз остановки» указать прямой адрес прогноза (например, открытую ручку транспорта СПб forecast/bystop), виджет запросит её сам через Request и покажет «онлайн». Не ответила — молча вернётся к расписанию.",
              ],
            ].map(([t, d]) => (
              <div key={t} className="rounded-2xl bg-white/[0.04] border border-white/10 p-5">
                <div className="font-semibold text-lg">{t}</div>
                <p className="mt-2 text-white/65 text-sm leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* USAGE */}
        <Section id="usage" title="Как пользоваться и менять данные">
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6 text-white/75 text-sm sm:text-base leading-relaxed space-y-3">
            <p>
              <b className="text-white">Поменять расписание.</b> Открой Scriptable → нажми на
              скрипт → вверху файла найди блок <code className="text-sky-300">LESSONS</code> и
              измени время/названия. Строки вида{" "}
              <code className="text-sky-300">["08:30", "Алгебра"],</code> — одна строка = один
              урок. Или просто поменяй всё на этой странице и вставь код заново.
            </p>
            <p>
              <b className="text-white">Поменять автобус.</b> Меняй{" "}
              <code className="text-sky-300">BUS_NUMBER</code>,{" "}
              <code className="text-sky-300">WALK_MINUTES</code> и{" "}
              <code className="text-sky-300">BUS_TIMES</code> (например{" "}
              <code className="text-sky-300">["07:50", "08:05", "08:20"]</code>). Если список
              пустой <code className="text-sky-300">[]</code> — работает интервал{" "}
              <code className="text-sky-300">BUS_INTERVAL</code>.
            </p>
            <p>
              <b className="text-white">Разное расписание по дням.</b> Сделай несколько скриптов
              (например «Расписание Пн» и «Расписание Вт») и разные виджеты, либо в Scriptable
              расширь код условием по <code className="text-sky-300">now.getDay()</code>.
            </p>
            <p>
              <b className="text-white">Сколько уроков.</b> До 9. В среднем (Medium) виджете при
              7–9 уроках шрифт автоматически уменьшается, чтобы всё влезло. Хочешь крупнее —
              добавь большой (Large) виджет, скрипт сам подстроится.
            </p>
            <p>
              <b className="text-white">Про прозрачность.</b> Scriptable не может сделать виджет
              по-настоящему «стеклянным»: он рисует только свой слой, а обои под ним iOS не
              отдаёт. Параметр <code className="text-sky-300">BG_OPACITY</code> делает тёмную
              подложку полупрозрачной. Чтобы получить эффект как на видео, на iOS 26 включи
              «Прозрачный» стиль значков и виджетов (Настройки → Обои / долгое нажатие на экран →
              Изменить → Настроить → Прозрачный). Тогда сама система добавит стекло под виджетом.
            </p>
          </div>
        </Section>

        {/* YANDEX */}
        <Section id="yandex" title="Автобус из Яндекс Карт: нужен ли свой сервер?">
          <div className="space-y-4">
            <div className="rounded-3xl border border-amber-400/30 bg-amber-400/5 p-5 sm:p-6 text-white/80 leading-relaxed">
              <div className="font-semibold text-amber-300 text-lg mb-2">Короткий ответ</div>
              <p>
                <b>Да, практически нужен.</b> У Яндекса нет открытого официального API с табло
                прибытия автобусов (Masstransit API закрыт для сторонних). Данные, которые вы видите
                в Яндекс Картах при нажатии на остановку, отдаются только странице карт — с
                защитным токеном и защитой от ботов. Виджет на iPhone запускается на пару секунд и
                сам так не сможет. Поэтому схема такая:
              </p>
              <div className="mt-4 flex flex-col sm:flex-row items-stretch gap-2 text-center text-sm">
                {[
                  ["Яндекс Карты", "страница остановки"],
                  ["Ваш мини-сервер", "забирает прогноз раз в 1–2 мин"],
                  ["Виджет Scriptable", "читает готовое число минут"],
                ].map(([a, b], i) => (
                  <div key={a} className="flex-1 flex sm:flex-row flex-col items-center gap-2">
                    <div className="flex-1 w-full rounded-xl bg-black/40 border border-white/10 p-3">
                      <div className="font-semibold text-white">{a}</div>
                      <div className="text-white/50 text-xs mt-0.5">{b}</div>
                    </div>
                    {i < 2 && <span className="text-sky-400">→</span>}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="card-lift rounded-2xl bg-white/[0.04] border border-white/10 p-5">
                <div className="font-semibold text-base">Сначала проверь, что это вообще нужно</div>
                <p className="mt-2 text-white/65 leading-relaxed">
                  Открой Яндекс Карты → нажми на свою остановку. Если рядом с автобусом написано «через
                  5 мин» с иконкой GPS — прогноз живой. Если там только расписание (время «08:05»,
                  «08:20»), то живых данных нет, и никакой сервер не поможет: просто впиши эти
                  времена в <code className="text-sky-300">BUS_TIMES</code>.
                </p>
              </div>
              <div className="card-lift rounded-2xl bg-white/[0.04] border border-white/10 p-5">
                <div className="font-semibold text-base">Почему нельзя напрямую из виджета</div>
                <ul className="mt-2 text-white/65 leading-relaxed list-disc pl-5 space-y-1">
                  <li>запрос требует одноразовый CSRF-токен и cookie;</li>
                  <li>Яндекс отвечает капчей/блокировкой на «ботовые» запросы;</li>
                  <li>
                    прогноз на странице грузится 5–30 секунд, а iOS даёт виджету ~30 секунд и не
                    любит долгие запросы.
                  </li>
                </ul>
              </div>
              <div className="card-lift rounded-2xl bg-white/[0.04] border border-white/10 p-5">
                <div className="font-semibold text-base">Где взять данные (неофициально)</div>
                <ul className="mt-2 text-white/65 leading-relaxed list-disc pl-5 space-y-1">
                  <li>
                    <b className="text-white">OwlSoul/YandexTransportProxy</b> — прокси с
                    headless-браузером, отдаёт JSON метода <code>getStopInfo</code>;
                  </li>
                  <li>
                    <b className="text-white">Mikhail-Bogomolov/BusBot</b> — пример, как достать
                    прогноз из HTML страницы остановки без браузера;
                  </li>
                  <li>
                    Либо открытые данные вашего города/перевозчика (если есть) — это стабильнее.
                  </li>
                </ul>
                <p className="mt-2 text-white/40 text-xs">
                  Всё это «серый» способ: Яндекс может сломать его в любой момент, а условия
                  использования запрещают массовый парсинг. Для личного виджета с редкими запросами
                  риск небольшой, но гарантий нет.
                </p>
              </div>
              <div className="card-lift rounded-2xl bg-white/[0.04] border border-white/10 p-5">
                <div className="font-semibold text-base">Где держать сервер</div>
                <ul className="mt-2 text-white/65 leading-relaxed list-disc pl-5 space-y-1">
                  <li>
                    <b className="text-white">VPS в РФ</b> (≈150–300 ₽/мес) — самый надёжный вариант,
                    IP не в чёрном списке;
                  </li>
                  <li>
                    <b className="text-white">Домашний ПК / Raspberry Pi</b> + Cloudflare Tunnel —
                    бесплатно, но компьютер должен быть включён;
                  </li>
                  <li>
                    Cloudflare Workers / Vercel — бесплатно, но браузер там не запустить, а IP
                    часто блокируются Яндексом.
                  </li>
                </ul>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#0d0d12] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 text-sm text-white/60 font-mono">
                server.mjs — пример мини-сервера (Node.js 18+)
              </div>
              <pre className="p-4 text-[12px] sm:text-[13px] leading-relaxed overflow-auto text-emerald-100/90 font-mono">
                {SERVER_EXAMPLE}
              </pre>
            </div>

            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 text-sm text-white/70 leading-relaxed">
              <div className="font-semibold text-white text-base mb-1">Как подключить к виджету</div>
              <ol className="list-decimal pl-5 space-y-1">
                <li>Подними сервер, чтобы <code className="text-sky-300">https://твой-домен/bus</code> возвращал <code className="text-sky-300">{'{ "minutes": 12 }'}</code>.</li>
                <li>Вставь эту ссылку в поле «Ссылка на прогноз остановки» в генераторе выше.</li>
                <li>Скопируй новый код в Scriptable. Виджет будет брать минуты с сервера, а если сервер недоступен — молча вернётся к расписанию.</li>
                <li>Когда данные живые, в подписи появится «До прибытия · онлайн»; если данные получить не удалось — «До прибытия · по расписанию».</li>
              </ol>
              <p className="mt-3 text-white/50">
                Важно: сервер должен отвечать быстро (из кэша, за доли секунды), а запрос к Яндексу
                делать в фоне раз в 1–2 минуты. Иначе виджет будет ждать и покажет расписание.
              </p>
            </div>
          </div>
        </Section>

        {/* FAQ */}
        <Section title="Если что-то не работает">
          <div className="grid md:grid-cols-2 gap-4 text-sm">
            {[
              [
                "Пишет «Select script»",
                "Не выбран скрипт в настройках виджета. Зажми виджет → «Изменить виджет» → Script.",
              ],
              [
                "Ошибка в Scriptable",
                "Скорее всего код скопировался не целиком. Выдели всё в редакторе, удали и вставь заново кнопкой «Копировать код».",
              ],
              [
                "Время не обновляется",
                "iOS ограничивает частоту обновлений виджетов. Подожди несколько минут или открой экран «Сегодня».",
              ],
              [
                "Иконки не показались",
                "Нужна iOS 14+. Иконки берутся из системных SF Symbols — ничего устанавливать не надо.",
              ],
            ].map(([q, a]) => (
              <div key={q} className="rounded-2xl bg-white/[0.04] border border-white/10 p-5">
                <div className="font-semibold">{q}</div>
                <p className="mt-1 text-white/60 leading-relaxed">{a}</p>
              </div>
            ))}
          </div>
        </Section>

        <InstallHint />

        <footer className="mt-16 text-center text-xs text-white/30">
          Настройки сохраняются в браузере. Scriptable — стороннее приложение, не связано с этим
          сайтом.
        </footer>
      </div>
    </div>
  );
}
