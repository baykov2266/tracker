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

  // та же логика уменьшения шрифта, что и в скрипте
  const fs = n <= 6 ? 14 : n === 7 ? 13 : n === 8 ? 12 : 11;
  const gap = n <= 6 ? 4 : n === 7 ? 3 : n === 8 ? 2 : 1;

  return (
    <div
      className="w-full max-w-[560px] rounded-[34px] p-5 sm:p-6 text-white shadow-2xl ring-1 ring-white/15 backdrop-blur-xl"
      style={{
        background: `linear-gradient(160deg, rgba(44,44,48,${a}), rgba(20,20,22,${a}))`,
      }}
    >
      <div className="flex items-baseline justify-between">
        <div className="text-lg sm:text-xl font-bold">Расписание</div>
        <div className="text-[11px] sm:text-xs text-white/60">{dateStr}</div>
      </div>

      <div className="mt-3 flex gap-3 justify-between">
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
                  className={`tabular-nums w-11 shrink-0 ${current ? "text-[#30d158]" : "text-white/60"}`}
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

        <div className="shrink-0 w-[44%] sm:w-[42%]">
          <div className="flex items-center gap-1.5 text-xs text-white/60">
            <span>🚶</span> До остановки
          </div>
          <div className="text-3xl sm:text-4xl font-bold leading-tight">{cfg.walkMin} МИН</div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-white/60">
            <span>🚌</span> Автобус №{cfg.busNumber}
          </div>
          <div
            className={`text-3xl sm:text-4xl font-bold leading-tight ${canCatch ? "text-[#30d158]" : "text-[#ff9f0a]"}`}
          >
            {fmtMinutes(bus)}
          </div>
          <div className={`text-[11px] ${canCatch ? "text-white/60" : "text-[#ff9f0a]"}`}>
            {canCatch ? "До прибытия" : "Не успеваешь — беги!"}
          </div>
        </div>
      </div>
    </div>
  );
}
