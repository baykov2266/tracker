import { IconBus, IconWalk } from "./Icons";
import {
  DAY_NAMES,
  MAX_LESSONS,
  MONTHS,
  WidgetConfig,
  fmtMinutes,
  minutesToBus,
  toMin,
} from "../lib/script";

export default function WidgetPreview({
  cfg,
  date,
}: {
  cfg: WidgetConfig;
  date: Date;
}) {
  const nowMin = date.getHours() * 60 + date.getMinutes();
  const dateStr = `${DAY_NAMES[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  const hasLessons = cfg.days.includes(date.getDay());
  const lessons = hasLessons
    ? cfg.lessons.filter((l) => l.name.trim()).slice(0, MAX_LESSONS)
    : [];
  const n = lessons.length;
  const bus = minutesToBus(cfg, nowMin);
  const canCatch = bus >= cfg.walkMin;
  const a = Math.min(100, Math.max(0, cfg.opacity)) / 100;

  // та же логика уменьшения шрифта, что и в скрипте (на телефоне — на 1px мельче)
  const fs = n <= 6 ? 14 : n === 7 ? 13 : n === 8 ? 12 : 11;
  const gap = n <= 6 ? 4 : n === 7 ? 3 : n === 8 ? 2 : 1;

  return (
    <div
      className="w-full max-w-[560px] rounded-[28px] sm:rounded-[34px] p-4 sm:p-6 text-white shadow-xl ring-1 ring-white/15"
      style={{
        background: `linear-gradient(160deg, rgba(44,44,48,${a}), rgba(20,20,22,${a}))`,
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-base sm:text-xl font-bold">Расписание</div>
        <div className="text-[10px] sm:text-xs text-white/60 text-right leading-tight">{dateStr}</div>
      </div>

      <div className="mt-2.5 sm:mt-3 flex gap-2 sm:gap-3 justify-between">
        <div className="flex flex-col min-w-0" style={{ gap }}>
          {lessons.length === 0 && (
            <div className="font-bold text-white/60">
              {hasLessons ? "Уроков нет" : "Сегодня выходной"}
            </div>
          )}
          {lessons.map((l, i) => {
            const start = toMin(l.time);
            const past = nowMin >= start + cfg.lessonDuration;
            const current = nowMin >= start && !past;
            return (
              <div key={i} className="flex items-center gap-2" style={{ fontSize: fs }}>
                <span
                  className={`tabular-nums w-10 sm:w-11 shrink-0 ${current ? "text-[#30d158]" : "text-white/60"}`}
                  style={{ fontSize: fs - 1 }}
                >
                  {l.time}
                </span>
                <span
                  className={`font-bold truncate leading-tight ${current ? "text-[#30d158]" : "text-white"} ${past ? "opacity-35" : ""}`}
                >
                  {l.name}
                </span>
              </div>
            );
          })}
        </div>

        <div className="shrink-0 w-[47%] sm:w-[42%]">
          <div className="flex items-center gap-1 text-[11px] sm:text-xs text-white/60">
            <IconWalk size={13} className="shrink-0 text-[#8ab4ff]" />
            <span className="truncate">До остановки</span>
          </div>
          <div className="text-[26px] sm:text-4xl font-bold leading-tight tabular-nums">
            {cfg.walkMin} МИН
          </div>
          <div className="mt-1.5 sm:mt-2 flex items-center gap-1 text-[11px] sm:text-xs text-white/60">
            <IconBus size={13} className="shrink-0 text-[#30d158]" />
            <span className="truncate">Автобус №{cfg.busNumber}</span>
          </div>
          <div
            className={`text-[26px] sm:text-4xl font-bold leading-tight tabular-nums ${canCatch ? "text-[#30d158]" : "text-[#ff9f0a]"}`}
          >
            {fmtMinutes(bus)}
          </div>
          <div className={`text-[10px] sm:text-[11px] leading-snug ${canCatch ? "text-white/60" : "text-[#ff9f0a]"}`}>
            {canCatch ? "До прибытия" : "Не успеваешь — беги!"}
          </div>
        </div>
      </div>
    </div>
  );
}
