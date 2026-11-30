import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

/**
 * Small, dependency-free charts for the admin dashboard. Series colours come from the --color-viz-* tokens, in fixed
 * order; every chart has a hover/keyboard read-out and a table view, so nothing depends on colour alone.
 */

export type Series = { name: string; color: string; values: number[] };

/** A tidy axis for values up to v: a step of 1, 2, 2.5 or 5 times a power of ten (whole steps for counts), and 2 to 5 ticks. */
export function axis(v: number, whole = true) {
  if (v <= 0) return { max: 4, ticks: [0, 2, 4] };
  const raw = v / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  let step = ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw) ?? 10) * p;
  if (whole) step = Math.max(1, Math.ceil(step));
  const n = Math.max(2, Math.ceil(v / step));
  return { max: n * step, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, Math.floor(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

function Tooltip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-line bg-paper px-3 py-2 text-[0.8125rem] shadow-[0_12px_28px_-16px_rgba(0,0,0,0.45)]"
      style={{ left }}
    >
      {children}
    </div>
  );
}

function TableView({ labels, series, format }: { labels: string[]; series: Series[]; format: (n: number) => string }) {
  return (
    <details className="mt-3 text-[0.8125rem]">
      <summary className="cursor-pointer text-muted hover:text-ink">Show as a table</summary>
      <div className="table-scroll mt-2 max-h-64 overflow-y-auto rounded-xl border border-line">
        <table>
          <thead>
            <tr>
              <th>Period</th>
              {series.map((s) => (
                <th key={s.name}>{s.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {labels.map((l, i) => (
              <tr key={l + i}>
                <td>{l}</td>
                {series.map((s) => (
                  <td key={s.name} className="tabular-nums">
                    {format(s.values[i] ?? 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-muted">
      {series.map((s) => (
        <li key={s.name} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: s.color }} />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

const PAD = { top: 16, right: 16, bottom: 28, left: 44 };

/** Lines over time, with a crosshair read-out. One y-axis; series must share a unit. */
export function TrendChart({ labels, series, height = 240, format = (n) => n.toLocaleString(), label, whole = true, tick }: { labels: string[]; series: Series[]; height?: number; format?: (n: number) => string; label: string; whole?: boolean; tick?: (n: number) => string }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = labels.length;
  const { max, ticks } = axis(Math.max(0, ...series.flatMap((s) => s.values)), whole);
  const iw = width - PAD.left - PAD.right;
  const ih = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 72))));

  const pick = (e: PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    setHover(Math.round(Math.min(Math.max(px / r.width, 0), 1) * (n - 1)));
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? n) - 1));
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  return (
    <div>
      <div ref={ref} className="relative w-full min-w-0">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${label}. Use the left and right arrow keys to read each period.`}
          tabIndex={0}
          onKeyDown={keys}
          onBlur={() => setHover(null)}
          className="block overflow-visible focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-dark"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeDasharray={t === 0 ? undefined : "2 4"} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
                {(tick ?? format)(t)}
              </text>
            </g>
          ))}
          {labels.map((l, i) =>
            i % every === 0 || i === n - 1 ? (
              <text key={l + i} x={x(i)} y={height - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="fill-muted text-[11px]">
                {l}
              </text>
            ) : null,
          )}
          {series.map((s, si) => {
            const d = s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
            return (
              <g key={s.name}>
                {si === 0 && <path d={`${d}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={s.color} opacity={0.08} />}
                <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              </g>
            );
          })}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + ih} stroke="var(--color-line-strong)" />
              {series.map((s) => (
                <circle key={s.name} cx={x(hover)} cy={y(s.values[hover] ?? 0)} r={4.5} fill={s.color} stroke="var(--color-paper)" strokeWidth={2} />
              ))}
            </g>
          )}
          <rect x={PAD.left} y={PAD.top} width={iw} height={ih} fill="transparent" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)} />
        </svg>
        {hover !== null && (
          <Tooltip x={x(hover)} width={width}>
            <p className="font-semibold text-ink">{labels[hover]}</p>
            {series.map((s) => (
              <p key={s.name} className="mt-0.5 flex items-center gap-2 text-muted">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                {s.name}: <span className="font-semibold tabular-nums text-ink">{format(s.values[hover] ?? 0)}</span>
              </p>
            ))}
          </Tooltip>
        )}
      </div>
      <TableView labels={labels} series={series} format={format} />
    </div>
  );
}

/** One series of bars over time, with a per-bar read-out. */
export function BarChart({ labels, series, height = 220, format = (n) => n.toLocaleString(), label, whole = true, tick }: { labels: string[]; series: Series; height?: number; format?: (n: number) => string; label: string; whole?: boolean; tick?: (n: number) => string }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = labels.length;
  const { max, ticks } = axis(Math.max(0, ...series.values), whole);
  const iw = width - PAD.left - PAD.right;
  const ih = height - PAD.top - PAD.bottom;
  const slot = iw / Math.max(1, n);
  const bw = Math.max(2, Math.min(28, slot - 2));
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 72))));
  const cx = (i: number) => PAD.left + slot * i + slot / 2;
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? n) - 1));
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  return (
    <div>
      <div ref={ref} className="relative w-full min-w-0">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${label}. Use the left and right arrow keys to read each period.`}
          tabIndex={0}
          onKeyDown={keys}
          onBlur={() => setHover(null)}
          onPointerLeave={() => setHover(null)}
          className="block overflow-visible focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-dark"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeDasharray={t === 0 ? undefined : "2 4"} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
                {(tick ?? format)(t)}
              </text>
            </g>
          ))}
          {series.values.map((v, i) => {
            const h = Math.max(0, y(0) - y(v));
            const r = Math.min(4, bw / 2, h);
            const x0 = cx(i) - bw / 2;
            const top = y(0) - h;
            // Rounded at the data end only; square on the baseline.
            const d = h > 0 ? `M${x0},${y(0)}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + bw - r}Q${x0 + bw},${top} ${x0 + bw},${top + r}V${y(0)}Z` : "";
            return (
              <g key={i}>
                {d && <path d={d} fill={series.color} opacity={hover === null || hover === i ? 1 : 0.45} />}
                <rect x={PAD.left + slot * i} y={PAD.top} width={slot} height={ih} fill="transparent" onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} />
              </g>
            );
          })}
          {labels.map((l, i) =>
            i % every === 0 || i === n - 1 ? (
              <text key={l + i} x={cx(i)} y={height - 8} textAnchor="middle" className="fill-muted text-[11px]">
                {l}
              </text>
            ) : null,
          )}
        </svg>
        {hover !== null && (
          <Tooltip x={cx(hover)} width={width}>
            <p className="font-semibold text-ink">{labels[hover]}</p>
            <p className="mt-0.5 text-muted">
              {series.name}: <span className="font-semibold tabular-nums text-ink">{format(series.values[hover] ?? 0)}</span>
            </p>
          </Tooltip>
        )}
      </div>
      <TableView labels={labels} series={[series]} format={format} />
    </div>
  );
}

/** Steps of a funnel as horizontal bars, each with its count and its share of the step before. */
export function Funnel({ steps }: { steps: { label: string; value: number; note?: string }[] }) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1]!.value : null;
        return (
          <li key={s.label}>
            <div className="flex items-baseline justify-between gap-3 text-[0.875rem]">
              <span className="font-medium text-ink">{s.label}</span>
              <span className="font-semibold tabular-nums text-ink">{s.value.toLocaleString()}</span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-sand">
              <div className="h-2.5 rounded-full" style={{ width: `${Math.max(s.value ? 1.5 : 0, (s.value / top) * 100)}%`, background: "var(--color-viz-1)" }} />
            </div>
            {(prev !== null || s.note) && (
              <p className="mt-1 text-[0.75rem] text-muted">
                {prev !== null && `${prev ? Math.round((s.value / prev) * 100) : 0}% of the step before`}
                {prev !== null && s.note ? ". " : ""}
                {s.note}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
