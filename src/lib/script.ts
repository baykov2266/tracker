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

// ---------- разбор ответа открытого API транспорта СПб (ОРГП) ----------
// Эндпоинт: http://transport.orgp.spb.ru/Portal/transport/internalapi/forecast/bystop?stopID=<id>
//
// !!! ВАЖНО: реальная доступность этой ручки и точная схема её JSON в боевых
// !!! условиях НЕ подтверждены. Поэтому функция не полагается на конкретные поля,
// !!! а рекурсивно обходит весь ответ и эвристически вытаскивает времена/минуты
// !!! прибытия. Как только появится пример реального ответа — эвристику нужно
// !!! уточнить под точные поля (например, взять конкретный путь вроде
// !!! data.arrivals[].time).
//
// Возвращает { minutes } (число минут до ближайшего автобуса) или null, если
// ничего распознать не удалось. Никогда не бросает исключение.
function parseOrgpForecast(node, routeFilter, nowMin) {
  const route = String(routeFilter || "").trim().toUpperCase();
  let best = null; // минимум минут до прибытия

  const toNum = (v) => {
    if (typeof v === "number" && isFinite(v)) return v;
    if (typeof v === "string") {
      const s = v.trim();
      if (/^-?\\d+([.,]\\d+)?$/.test(s)) return parseFloat(s.replace(",", "."));
    }
    return null;
  };

  // "08:05" / "8:05" -> минуты с начала суток
  const hhmm = (v) => {
    if (typeof v !== "string") return null;
    const m = v.match(/^\\s*(\\d{1,2}):(\\d{2})(?::\\d{2})?\\s*$/);
    if (!m) return null;
    const h = parseInt(m[1], 10);
    const mi = parseInt(m[2], 10);
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  };

  // значение поля имени маршрута -> "42", "42А" ... (иногда это объект/массив)
  const routeNames = (v) => {
    if (v === null || v === undefined) return [];
    if (typeof v === "string" || typeof v === "number") return [String(v).trim().toUpperCase()];
    if (Array.isArray(v)) return v.map(routeNames).reduce((a, b) => a.concat(b), []);
    if (typeof v === "object") {
      let out = [];
      for (const k of Object.keys(v)) out = out.concat(routeNames(v[k]));
      return out;
    }
    return [];
  };

  const ROUTE_KEYS = ["route", "routeName", "route_number", "routeNum", "marshrut", "routeShortName", "routeShortTitle"];
  const normRoute = (x) => String(x || "").trim().toUpperCase().replace(/^0+(?=\\d)/, "");

  // совпадает ли номер маршрута с BUS_NUMBER: "42" == "42" / "042" / "42А"...
  const matchesRoute = (obj) => {
    if (!route) return true; // фильтр не задан — берём всё
    for (const k of ROUTE_KEYS) {
      if (!obj) continue;
      for (const nm of routeNames(obj[k])) {
        const nmNorm = normRoute(nm);
        if (nmNorm === route) return true; // точное совпадение номера
        if (/^\\d+$/.test(route) && nmNorm.split(/[^0-9]/)[0] === route) return true; // "42" ~ "42А"
      }
    }
    return false;
  };

  const consider = (minutes) => {
    if (typeof minutes !== "number" || !isFinite(minutes)) return;
    if (minutes < 0) return; // уже уехал
    if (best === null || minutes < best) best = minutes;
  };

  const walk = (obj, depth, routeOk) => {
    if (obj === null || depth > 12) return;

    if (Array.isArray(obj)) {
      for (const item of obj) walk(item, depth + 1, routeOk);
      return;
    }
    if (typeof obj !== "object") return;

    // если на этом уровне виден номер маршрута и он не наш — пропускаем ветку
    const hasRouteField = ROUTE_KEYS.some((k) => obj[k] !== undefined && obj[k] !== null);
    const hereOk = hasRouteField ? matchesRoute(obj) : routeOk;
    if (!hereOk) return;

    // 1) явные «минуты до прибытия»
    for (const k of Object.keys(obj)) {
      if (/^(min|mins|minutes|timeleft|time_left|await|eta|remaining)$/i.test(k)) {
        const num = toNum(obj[k]);
        if (num !== null && num >= 0 && num <= 180) consider(Math.round(num));
      }
      if (/^(arrivalinminutes|minutesleft|minutes_to_arrival)$/i.test(k)) {
        const num = toNum(obj[k]);
        if (num !== null && num >= 0 && num <= 180) consider(Math.round(num));
      }
    }

    // 2) абсолютное время прибытия -> минуты от «сейчас»
    for (const k of Object.keys(obj)) {
      // номера маршрутов/ТС сами по себе не считаем временем прибытия
      if (ROUTE_KEYS.indexOf(k) >= 0 || /^(number|num|id|vehicleid|gosnomer|board)$/i.test(k)) continue;
      if (/^(time|arrival|arrivaltime|arrivetime|forecast|expected|scheduled)$/i.test(k)) {
        const v = obj[k];

        const asClock = hhmm(v);
        if (asClock !== null) {
          let diff = asClock - nowMin;
          if (diff < -60) diff += 1440; // время после полуночи
          if (diff >= 0 && diff <= 180) consider(diff);
          continue;
        }

        const num = toNum(v);
        if (num === null) continue;
        // unix-время в секундах / миллисекундах
        if (num > 1e12) {
          const diff = Math.round((num - Date.now()) / 60000);
          if (diff >= 0 && diff <= 180) consider(diff);
        } else if (num > 1e9) {
          const diff = Math.round((num - Date.now() / 1000) / 60);
          if (diff >= 0 && diff <= 180) consider(diff);
        }
      }
    }

    // 3) идём глубже по всем полям
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (v !== null && typeof v === "object") walk(v, depth + 1, hereOk);
    }
  };

  try {
    walk(node, 0, true);
  } catch (e) {
    return null;
  }

  return best === null ? null : { minutes: best };
}

let bus = minutesToBus();
let isLive = false;

// ---------- «живые» данные (если указан LIVE_URL) ----------
// Виджет сам запрашивает ссылку с iPhone — без своего сервера.
// Поддерживаются: ответ ОРГП (forecast/bystop, разбирается эвристикой
// parseOrgpForecast) и простой { "minutes": 12 } от своего мини-сервера.
// Любая ошибка (сеть, таймаут, неожиданный формат) -> молча локальное расписание.
if (LIVE_URL) {
  try {
    const req = new Request(LIVE_URL);
    req.timeoutInterval = 8;
    req.headers = { "Accept": "application/json" };
    const data = await req.loadJSON();

    let liveMinutes = null;

    // простой формат своего сервера: { "minutes": 12 }  (в т.ч. "minutes": "12")
    const direct = data && data.minutes;
    if (typeof direct === "number" && isFinite(direct)) liveMinutes = Math.round(direct);
    else if (typeof direct === "string" && /^\\d+$/.test(direct.trim())) liveMinutes = parseInt(direct, 10);

    // формат ОРГП / любой другой JSON — эвристика по маршруту BUS_NUMBER
    if (liveMinutes === null) {
      const parsed = parseOrgpForecast(data, BUS_NUMBER, nowMin);
      if (parsed && typeof parsed.minutes === "number") liveMinutes = parsed.minutes;
    }

    if (liveMinutes !== null && liveMinutes >= 0) {
      bus = Math.min(180, Math.round(liveMinutes));
      isLive = true;
    }
  } catch (e) {
    // сеть недоступна / таймаут / ответ не JSON / неожиданный формат —
    // молча остаёмся на локальном расписании
    bus = minutesToBus();
    isLive = false;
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

const busNote = isLive
  ? "До прибытия · онлайн"
  : LIVE_URL
    ? "До прибытия · по расписанию"
    : "До прибытия";
const l3 = right.addText(canCatch ? busNote : "Не успеваешь — беги!");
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

// Необязательно: ПРЯМАЯ ссылка на прогноз остановки — виджет запрашивает её
// сам, с iPhone, без промежуточного сервера. Пусто — виджет работает только
// по локальному расписанию (BUS_TIMES / BUS_INTERVAL).
//
// Пример (СПб / Колпино, открытая ручка транспорта):
//   http://transport.orgp.spb.ru/Portal/transport/internalapi/forecast/bystop?stopID=<id>
//
// ВНИМАНИЕ: доступность этой ручки и точная схема её ответа пока НЕ подтверждены.
// Поэтому ответ разбирается эвристикой parseOrgpForecast (см. ниже), а при любой
// ошибке сети, таймауте или неожиданном формате виджет молча откатывается
// на локальное расписание.
//
// Также поддерживается простой формат своего мини-сервера: { "minutes": 12 }.
const LIVE_URL = ${JSON.stringify(cfg.liveUrl.trim())};
${BODY}`;
}
