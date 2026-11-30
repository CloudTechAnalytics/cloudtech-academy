import { useEffect, useState } from "react";

/** Time left until an instant, split into days, hours, minutes and seconds. Null once it has passed. */
export function timeLeft(to: string | number, now = Date.now()) {
  const ms = (typeof to === "number" ? to : new Date(to).getTime()) - now;
  if (!(ms > 0)) return null;
  const s = Math.floor(ms / 1000);
  return { days: Math.floor(s / 86_400), hours: Math.floor((s % 86_400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, ms };
}

/** Re-renders every second while mounted. Starts at null so the server and the first browser render agree. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** "3 days left", "5 hours left", "Ends today". For short labels beside a price or a deadline. */
export function leftLabel(to: string | null | undefined, now = Date.now()) {
  if (!to) return null;
  const t = timeLeft(to, now);
  if (!t) return null;
  if (t.days >= 2) return `${t.days} days left`;
  if (t.days === 1) return "1 day left";
  if (t.hours >= 1) return `${t.hours} ${t.hours === 1 ? "hour" : "hours"} left`;
  return "Ends within the hour";
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A ticking countdown in boxes: days, hours, minutes, seconds. `tone` picks colours for dark or light backgrounds.
 * Renders nothing once the moment has passed, and a placeholder before the browser has the time.
 */
export function Countdown({ to, tone = "dark", size = "md", label }: { to: string; tone?: "dark" | "light"; size?: "sm" | "md" | "lg"; label?: string }) {
  const now = useNow();
  const t = now === null ? null : timeLeft(to, now);
  if (now !== null && !t) return null;
  const parts = [
    { v: t?.days, l: t?.days === 1 ? "day" : "days" },
    { v: t?.hours, l: "hrs" },
    { v: t?.minutes, l: "min" },
    { v: t?.seconds, l: "sec" },
  ];
  const box = tone === "dark" ? "border-cream/15 bg-cream/[0.06] text-cream" : "border-line-strong bg-paper text-ink";
  const sub = tone === "dark" ? "text-cream/60" : "text-muted";
  const num = { sm: "text-[1.25rem]", md: "text-[1.9rem]", lg: "text-[2.4rem] sm:text-[3rem]" }[size];
  const pads = { sm: "min-w-[3.2rem] px-2 py-1.5", md: "min-w-[4.2rem] px-2.5 py-2.5", lg: "min-w-[4.6rem] px-3 py-3 sm:min-w-[5.6rem]" }[size];
  return (
    <div role="timer" aria-live="off" aria-label={label ?? "Time left"}>
      {label && <p className={`mb-2 text-[0.75rem] font-semibold uppercase tracking-[0.16em] ${sub}`}>{label}</p>}
      <div className="flex gap-2 sm:gap-2.5">
        {parts.map((p) => (
          <div key={p.l} className={`rounded-xl border text-center ${box} ${pads}`}>
            <span className={`block font-serif leading-none tabular-nums ${num}`}>{p.v === undefined ? "–" : p.l === "days" || p.l === "day" ? p.v : pad(p.v)}</span>
            <span className={`mt-1 block text-[0.6875rem] font-semibold uppercase tracking-[0.12em] ${sub}`}>{p.l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
