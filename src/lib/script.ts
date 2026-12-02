export type Lesson = { time: string; name: string };

export const MAX_LESSONS = 9;

export type WidgetConfig = {
  lessons: Lesson[];
  days: number[]; // 0 = воскресенье ... 6 = суббота
  lessonDuration: number;
  walkMin: number;
  busNumber: string;
  busMode: "times" | "interval";
  busTimes: string; // "08:05, 08:20, ..."
  busInterval: number;
  opacity: number; // 0..100 — непрозрачность фона виджета
  liveUrl: string; // ссылка на свой сервер с данными автобуса (необязательно)
};

export const DEFAULT_CONFIG: WidgetConfig = {
  lessons: [
    { time: "08:30", name: "Алгебра" },
    { time: "09:25", name: "Русский язык" },
    { time: "10:20", name: "Физика" },
    { time: "11:15", name: "История" },
    { time: "12:10", name: "Английский" },
    { time: "13:05", name: "Геометрия" },
  ],
  days: [1, 2, 3, 4, 5],
  lessonDuration: 45,
  walkMin: 7,
  busNumber: "42",
  busMode: "interval",
  busTimes: "07:50, 08:05, 08:20, 08:35, 08:50, 09:10, 09:30, 10:00",
  busInterval: 15,
  opacity: 40,
  liveUrl: "",
};

export const DAY_NAMES = [
  "Воскресенье",
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
];
export const MONTHS = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

export const toMin = (s: string) => {
  const p = s.split(":");
  const h = parseInt(p[0], 10);
  const m = parseInt(p[1] ?? "0", 10);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
};

export const parseBusTimes = (s: string) =>
  s
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter((x) => /^\d{1,2}:\d{2}$/.test(x));

export const fmtMinutes = (m: number) => {
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const r = m % 60;
    return h + " Ч " + (r < 10 ? "0" + r : r) + " МИН";
  }
  return m + " МИН";
};

export const minutesToBus = (cfg: WidgetConfig, nowMin: number) => {
  const times = parseBusTimes(cfg.busTimes)
    .map(toMin)
    .sort((a, b) => a - b);
  if (cfg.busMode === "times" && times.length > 0) {
    for (const t of times) if (t >= nowMin) return t - nowMin;
    return times[0] + 1440 - nowMin;
  }
  const iv = Math.max(1, cfg.busInterval);
  return (iv - (nowMin % iv)) % iv;
};

const BODY = `
// ======================================================
//  Дальше код менять не нужно — это сам виджет
// ======================================================

const DAY_NAMES = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

const pad = (n) => (n < 10 ? "0" + n : "" + n);
const toMin = (s) => {
  const p = s.split(":");
  return parseInt(p[0]) * 60 + parseInt(p[1]);
};
const fmt = (m) => {
  if (m >= 60) return Math.floor(m / 60) + " Ч " + pad(m % 60) + " МИН";
  return m + " МИН";
};

// ---------- время ----------
const now = new Date();
const nowMin = now.getHours() * 60 + now.getMinutes();
const dateStr = DAY_NAMES[now.getDay()] + ", " + now.getDate() + " " + MONTHS[now.getMonth()];

// ---------- сколько минут до автобуса (по расписанию) ----------
function minutesToBus() {
  if (BUS_TIMES.length > 0) {
    const times = BUS_TIMES.map(toMin).sort((a, b) => a - b);
    for (const t of times) {
      if (t >= nowMin) return t - nowMin;
    }
    return times[0] + 1440 - nowMin; // первый автобус завтра
  }
  return (BUS_INTERVAL - (nowMin % BUS_INTERVAL)) % BUS_INTERVAL;
}

let bus = minutesToBus();
let isLive = false;

// ---------- «живые» данные со своего сервера (если указан LIVE_URL) ----------
// Сервер должен вернуть JSON вида: { "minutes": 12 }
if (LIVE_URL) {
  try {
    const req = new Request(LIVE_URL);
    req.timeoutInterval = 8;
    const data = await req.loadJSON();
    if (typeof data.minutes === "number") {
      bus = Math.max(0, Math.round(data.minutes));
      isLive = true;
    }
  } catch (e) {
    // сервер недоступен — молча используем расписание
  }
}

// ---------- уроки на сегодня ----------
const hasLessons = LESSON_DAYS.includes(now.getDay());
const shown = (hasLessons ? LESSONS : []).slice(0, 9);
const n = shown.length;

// ---------- размеры: чем больше уроков, тем мельче шрифт ----------
const isLarge = config.widgetFamily === "large";
let fs, gap;
if (isLarge) { fs = 15; gap = 9; }
else if (n <= 6) { fs = 13; gap = 3; }
else if (n === 7) { fs = 12; gap = 2; }
else if (n === 8) { fs = 11; gap = 1; }
else { fs = 10; gap = 0; }
const dense = !isLarge && n > 6;

// ---------- цвета ----------
const WHITE = Color.white();
const GRAY = new Color("#ffffff", 0.6);
const GREEN = new Color("#30d158");
const ORANGE = new Color("#ff9f0a");
const BLUE = new Color("#8ab4ff");

function addSymbol(stack, name, color, size) {
  const sym = SFSymbol.named(name);
  sym.applyFont(Font.systemFont(size));
  const img = stack.addImage(sym.image);
  img.imageSize = new Size(size, size);
  img.tintColor = color;
  return img;
}

// ---------- виджет ----------
const w = new ListWidget();
const a = BG_OPACITY / 100; // 0 — совсем прозрачный, 1 — плотный
const bg = new LinearGradient();
bg.colors = [new Color("#2c2c30", a), new Color("#141416", a)];
bg.locations = [0, 1];
w.backgroundGradient = bg;
if (dense) w.setPadding(9, 14, 6, 14);
else w.setPadding(14, 16, 12, 16);
w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);

// шапка
const header = w.addStack();
header.centerAlignContent();
const title = header.addText(TITLE);
title.font = Font.boldSystemFont(dense ? 15 : 17);
title.textColor = WHITE;
header.addSpacer();
const dt = header.addText(dateStr);
dt.font = Font.systemFont(11);
dt.textColor = GRAY;

w.addSpacer(dense ? 4 : 8);

const body = w.addStack();
body.topAlignContent();

// левая колонка — расписание
const left = body.addStack();
left.layoutVertically();
left.spacing = gap;

if (n === 0) {
  const t = left.addText(hasLessons ? "Уроков нет" : "Сегодня выходной");
  t.font = Font.boldSystemFont(14);
  t.textColor = GRAY;
} else {
  for (const l of shown) {
    const start = toMin(l[0]);
    const isPast = nowMin >= start + LESSON_DURATION;
    const isCurrent = nowMin >= start && !isPast;

    const row = left.addStack();
    row.centerAlignContent();

    const tt = row.addText(l[0]);
    tt.font = Font.mediumSystemFont(fs - 1);
    tt.textColor = isCurrent ? GREEN : GRAY;
    row.addSpacer(8);

    const nm = row.addText(l[1]);
    nm.font = Font.boldSystemFont(fs);
    nm.textColor = isCurrent ? GREEN : WHITE;
    nm.lineLimit = 1;
    nm.minimumScaleFactor = 0.8;
    if (isPast) nm.textOpacity = 0.35;
  }
}

body.addSpacer();

// правая колонка — дорога
const right = body.addStack();
right.layoutVertically();
right.spacing = 2;

const canCatch = bus >= WALK_MINUTES;

const r1 = right.addStack();
r1.centerAlignContent();
addSymbol(r1, "figure.walk", BLUE, 12);
r1.addSpacer(5);
const l1 = r1.addText("До остановки");
l1.font = Font.systemFont(12);
l1.textColor = GRAY;

const walk = right.addText(WALK_MINUTES + " МИН");
walk.font = Font.boldSystemFont(28);
walk.textColor = WHITE;
walk.minimumScaleFactor = 0.6;

right.addSpacer(4);

const r2 = right.addStack();
r2.centerAlignContent();
addSymbol(r2, "bus", GREEN, 12);
r2.addSpacer(5);
const l2 = r2.addText("Автобус №" + BUS_NUMBER);
l2.font = Font.systemFont(12);
l2.textColor = GRAY;

const busText = right.addText(fmt(bus));
busText.font = Font.boldSystemFont(28);
busText.textColor = canCatch ? GREEN : ORANGE;
busText.minimumScaleFactor = 0.6;

const l3 = right.addText(canCatch ? (isLive ? "До прибытия · онлайн" : "До прибытия") : "Не успеваешь — беги!");
l3.font = Font.systemFont(11);
l3.textColor = canCatch ? GRAY : ORANGE;

// ---------- показ ----------
if (config.runsInWidget) {
  Script.setWidget(w);
} else if (n > 6) {
  w.presentLarge(); // предпросмотр в приложении
} else {
  w.presentMedium();
}
Script.complete();
`;

export function buildScript(cfg: WidgetConfig): string {
  const lessons = cfg.lessons
    .filter((l) => l.name.trim())
    .slice(0, MAX_LESSONS)
    .map((l) => "  [" + JSON.stringify(l.time) + ", " + JSON.stringify(l.name.trim()) + "],")
    .join("\n");
  const times = cfg.busMode === "times" ? parseBusTimes(cfg.busTimes) : [];

  return `// Виджет «Расписание + автобус» для приложения Scriptable (iOS)
// Размер виджета: Medium (средний) — до 9 уроков, Large (большой) — крупнее

// ================== НАСТРОЙКИ ==================

const TITLE = "Расписание";

// Уроки (до 9): ["время начала", "название"]
const LESSONS = [
${lessons}
];

// В какие дни показывать уроки: 0 = Вс, 1 = Пн, 2 = Вт ... 6 = Сб
const LESSON_DAYS = ${JSON.stringify(cfg.days)};

// Длительность урока в минутах (нужна, чтобы подсветить текущий урок)
const LESSON_DURATION = ${cfg.lessonDuration};

// Прозрачность фона: 0 — почти невидимый, 100 — плотный тёмный
const BG_OPACITY = ${Math.min(100, Math.max(0, cfg.opacity))};

// Сколько минут идти до остановки
const WALK_MINUTES = ${cfg.walkMin};

// Номер автобуса
const BUS_NUMBER = ${JSON.stringify(cfg.busNumber)};

// Точное расписание автобуса. Если список пустой — используется интервал ниже
const BUS_TIMES = ${JSON.stringify(times)};

// Автобус ходит каждые N минут (если BUS_TIMES пустой)
const BUS_INTERVAL = ${Math.max(1, cfg.busInterval)};

// Необязательно: ссылка на ваш сервер с «живыми» данными (Яндекс и т.п.).
// Сервер должен вернуть JSON: { "minutes": 12 }. Пусто — считаем по расписанию.
const LIVE_URL = ${JSON.stringify(cfg.liveUrl.trim())};
${BODY}`;
}
