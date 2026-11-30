import { useEffect, useState } from "react";
import { CalendarDays, Hourglass, Users } from "lucide-react";
import { getBackend, type ProgrammeBatch } from "@/lib/backend";
import { coursePrice } from "@/lib/commerce";
import type { Track } from "@/content/tracks";
import { Countdown, leftLabel, timeLeft, useNow } from "./Countdown";

/** "Mon 12 January" for a date-only value (YYYY-MM-DD), or an instant. */
export const shortDate = (d: string) =>
  new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" });

/** End of the last day to apply, for a date-only "apply by". */
export const applyByEnd = (d: string) => `${d}T23:59:59`;

/** The programme's open batches, soonest first. Null while loading, or when trackId is null (nothing is fetched). */
export function useBatches(trackId: string | null) {
  const [batches, setBatches] = useState<ProgrammeBatch[] | null>(null);
  useEffect(() => {
    if (!trackId) return;
    let alive = true;
    void getBackend()
      .then((b) => b.listProgrammeBatches(trackId))
      .then((list) => alive && setBatches(list))
      .catch(() => alive && setBatches([]));
    return () => {
      alive = false;
    };
  }, [trackId]);
  return batches;
}

/** The first batch that still has room. */
export const nextOpenBatch = (batches: ProgrammeBatch[] | null) => batches?.find((b) => b.seats === null || b.seatsTaken < b.seats) ?? null;

/** When the current promotion's price ends, if it has an end date and is on now. */
export function promoEnd(track: Track, now = Date.now()) {
  const price = coursePrice(track, new Date(now));
  if (!price?.discounted || !track.discountEnd || !timeLeft(track.discountEnd, now)) return null;
  return { end: track.discountEnd, label: price.label ?? "Discount", percentOff: price.percentOff };
}

/**
 * What makes now the time to apply: the promotion's deadline (with a live countdown in its last week), and the next
 * batch's start date, last day to apply and seats left. Shows nothing that an admin hasn't actually set.
 */
export function ProgrammeUrgency({ track, tone = "light", batches: given }: { track: Track; tone?: "light" | "dark"; batches?: ProgrammeBatch[] | null }) {
  const fetched = useBatches(given === undefined ? track.id : null);
  const batches = given === undefined ? fetched : given;
  const now = useNow(60_000);
  if (now === null) return null;
  const promo = promoEnd(track, now);
  const batch = nextOpenBatch(batches);
  const applyBy = batch?.applyBy && timeLeft(applyByEnd(batch.applyBy), now) ? batch.applyBy : null;
  const left = batch && batch.seats !== null ? Math.max(0, batch.seats - batch.seatsTaken) : null;
  if (!promo && !batch) return null;

  const dark = tone === "dark";
  const row = `flex items-start gap-2.5 text-[0.9375rem] ${dark ? "text-cream/90" : "text-ink/85"}`;
  const icon = `mt-0.5 h-4 w-4 shrink-0 ${dark ? "text-brass-light" : "text-brass-dark"}`;
  const strong = dark ? "text-cream" : "text-ink";
  const lastWeek = promo && (timeLeft(promo.end, now)?.days ?? 99) < 7;

  return (
    <div className={`space-y-3 rounded-xl border p-4 ${dark ? "border-brass/40 bg-brass/10" : "border-brass/50 bg-brass-pale/30"}`}>
      {promo && (
        <div>
          <p className={row}>
            <Hourglass aria-hidden className={icon} />
            <span>
              <strong className={strong}>
                {promo.label} price{promo.percentOff ? ` (${promo.percentOff}% off)` : ""}
              </strong>{" "}
              ends {shortDate(promo.end)}. {leftLabel(promo.end, now)}.
            </span>
          </p>
          {lastWeek && (
            <div className="mt-3">
              <Countdown to={promo.end} tone={dark ? "dark" : "light"} size="sm" label={`${promo.label} ends in`} />
            </div>
          )}
        </div>
      )}
      {batch && (
        <p className={row}>
          <CalendarDays aria-hidden className={icon} />
          <span>
            <strong className={strong}>{batch.name}</strong>
            {batch.startsOn ? ` starts ${shortDate(batch.startsOn)}` : ""}
            {applyBy ? `. Apply by ${shortDate(applyBy)} (${leftLabel(applyByEnd(applyBy), now)?.toLowerCase()})` : ""}.
          </span>
        </p>
      )}
      {left !== null && left <= 10 && (
        <p className={row}>
          <Users aria-hidden className={icon} />
          <span>
            <strong className={strong}>
              {left === 0 ? "This batch is full" : `${left} ${left === 1 ? "seat" : "seats"} left`}
            </strong>
            {left === 0 ? ". Message us to join the waiting list." : " in this batch."}
          </span>
        </p>
      )}
    </div>
  );
}
