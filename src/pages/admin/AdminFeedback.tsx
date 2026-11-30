import { useEffect, useMemo, useState } from "react";
import { Copy, Mail, Star, Trash2 } from "lucide-react";
import { getBackend, type FeedbackReport } from "@/lib/backend";
import { PageLoading } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { SITE } from "@/lib/site";
import { BLOCKERS, BRING_BACK, labelOf } from "@/lib/feedback";
import { Alert } from "@/components/Form";
import { Button, ButtonLink } from "@/components/Button";
import { AdminHeading } from "./AdminLayout";

const panel = "rounded-2xl border border-line bg-paper p-5 sm:p-6";

/** One horizontal bar per choice, longest first, with the count and share written out. */
function Tally({ title, options, picks, total }: { title: string; options: { key: string; label: string }[]; picks: string[][]; total: number }) {
  const rows = options.map((o) => ({ ...o, n: picks.filter((p) => p.includes(o.key)).length })).sort((a, b) => b.n - a.n);
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <section className={panel}>
      <h2 className="font-serif text-[1.35rem]">{title}</h2>
      <p className="mt-0.5 text-[0.8125rem] text-muted">People could pick more than one. Share of {total} {total === 1 ? "answer" : "answers"}.</p>
      <ul className="mt-4 space-y-3">
        {rows.map((r) => (
          <li key={r.key}>
            <div className="flex items-baseline justify-between gap-3 text-[0.875rem]">
              <span className="text-ink">{r.label}</span>
              <span className="shrink-0 tabular-nums text-muted">
                <strong className="font-semibold text-ink">{r.n}</strong> · {total ? Math.round((r.n / total) * 100) : 0}%
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-sand">
              <div className="h-full rounded-full bg-brass" style={{ width: `${(r.n / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${n} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden className={`h-3.5 w-3.5 ${i <= n ? "fill-brass text-brass" : "text-line-strong"}`} />
      ))}
    </span>
  );
}

export default function AdminFeedback() {
  const [data, setData] = useState<FeedbackReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"answers" | "ratings">("answers");
  const [copied, setCopied] = useState(false);
  const link = `${SITE.url}/feedback?from=email`;

  const load = async () => {
    try {
      setData(await (await getBackend()).admin.feedbackReport());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load feedback.");
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const stats = useMemo(() => {
    if (!data) return null;
    const whole = data.ratings.filter((r) => !r.moduleId);
    const avg = whole.length ? whole.reduce((a, r) => a + r.rating, 0) / whole.length : null;
    return { answers: data.responses.length, fromEmail: data.responses.filter((r) => r.source === "email").length, ratings: data.ratings.length, avg };
  }, [data]);

  const remove = async (id: string) => {
    if (!confirm("Delete this answer? This can't be undone.")) return;
    try {
      await (await getBackend()).admin.deleteFeedback(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete it.");
    }
  };

  if (error && !data) return <Alert tone="error">{error}</Alert>;
  if (!data || !stats) return <PageLoading />;

  return (
    <div>
      <AdminHeading title="Feedback">
        <ButtonLink to="/admin/emails?message=feedback">
          <Mail aria-hidden className="h-4 w-4" /> Email learners for feedback
        </ButtonLink>
        <Button
          variant="secondary"
          onClick={() => {
            void navigator.clipboard?.writeText(link).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          <Copy aria-hidden className="h-4 w-4" /> {copied ? "Link copied" : "Copy feedback form link"}
        </Button>
      </AdminHeading>
      {error && (
        <div className="mb-6">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Form answers", value: String(stats.answers), note: `${stats.fromEmail} from the email link` },
          { label: "Star ratings", value: String(stats.ratings), note: "modules and courses" },
          { label: "Average course rating", value: stats.avg === null ? "–" : `${stats.avg.toFixed(1)} / 5`, note: "when a course is finished" },
          { label: "Form link", value: "/feedback", note: "add ?from=email to count email replies" },
        ].map((t) => (
          <div key={t.label} className={panel}>
            <p className="text-[0.8125rem] text-muted">{t.label}</p>
            <p className="mt-1 font-serif text-[1.9rem] leading-none">{t.value}</p>
            <p className="mt-2 text-[0.8125rem] text-muted">{t.note}</p>
          </div>
        ))}
      </div>

      <div role="tablist" aria-label="Feedback" className="mt-8 flex gap-2">
        {(
          [
            ["answers", `Form answers (${stats.answers})`],
            ["ratings", `Ratings (${stats.ratings})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-full border px-4 py-1.5 text-[0.875rem] font-semibold ${tab === k ? "border-ink bg-ink text-ivory" : "border-line-strong bg-paper text-ink hover:border-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "answers" ? (
        <div className="mt-6 space-y-6">
          {stats.answers === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong p-8 text-center text-muted">
              No answers yet. Copy the form link above and send it to your learners.
            </p>
          ) : (
            <>
              <div className="grid gap-6 lg:grid-cols-2">
                <Tally title="What got in the way" options={BLOCKERS} picks={data.responses.map((r) => r.blockers)} total={stats.answers} />
                <Tally title="What would help them keep learning" options={BRING_BACK} picks={data.responses.map((r) => r.bringBack)} total={stats.answers} />
              </div>
              <section className={panel}>
                <h2 className="font-serif text-[1.35rem]">Every answer</h2>
                <ul className="mt-4 divide-y divide-line">
                  {data.responses.map((r) => (
                    <li key={r.id} className="py-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-[0.875rem]">
                          <span className="font-semibold">{r.name || "Anonymous"}</span>
                          {r.email && <span className="text-muted"> · {r.email}</span>}
                          <span className="text-muted">
                            {" "}
                            · {formatDate(r.createdAt)}
                            {r.source ? ` · from ${r.source}` : ""}
                          </span>
                        </p>
                        <button type="button" onClick={() => void remove(r.id)} className="text-muted hover:text-danger" aria-label="Delete this answer">
                          <Trash2 aria-hidden className="h-4 w-4" />
                        </button>
                      </div>
                      {r.hoped && (
                        <p className="mt-2 text-[0.9375rem]">
                          <span className="text-muted">Hoped to: </span>
                          {r.hoped}
                        </p>
                      )}
                      {(r.blockers.length > 0 || r.bringBack.length > 0) && (
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[0.8125rem]">
                          {r.blockers.map((k) => (
                            <span key={`b${k}`} className="rounded-full bg-danger/10 px-2 py-0.5 text-ink">
                              {labelOf(BLOCKERS, k)}
                            </span>
                          ))}
                          {r.bringBack.map((k) => (
                            <span key={`h${k}`} className="rounded-full bg-success/10 px-2 py-0.5 text-ink">
                              {labelOf(BRING_BACK, k)}
                            </span>
                          ))}
                        </div>
                      )}
                      {r.comment && <p className="mt-2 whitespace-pre-line text-[0.9375rem]">“{r.comment}”</p>}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[0.8125rem] text-muted">Red tags: what got in the way. Green tags: what would help.</p>
              </section>
            </>
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {data.courses.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong p-8 text-center text-muted">
              No ratings yet. Learners are asked after they pass a module check and when they finish a course.
            </p>
          ) : (
            <>
              <section className={`${panel} overflow-x-auto`}>
                <h2 className="font-serif text-[1.35rem]">By course</h2>
                <table className="mt-4 w-full min-w-[32rem] text-left text-[0.875rem]">
                  <thead className="text-muted">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Course</th>
                      <th className="py-2 pr-4 font-medium">Course rating</th>
                      <th className="py-2 pr-4 font-medium">Module ratings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.courses.map((c) => (
                      <tr key={c.courseId}>
                        <td className="py-2.5 pr-4 font-medium">{c.title}</td>
                        <td className="py-2.5 pr-4 tabular-nums">{c.average === null ? "–" : `${c.average.toFixed(1)} from ${c.ratings}`}</td>
                        <td className="py-2.5 pr-4 tabular-nums">{c.moduleAverage === null ? "–" : `${c.moduleAverage.toFixed(1)} from ${c.moduleRatings}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              <section className={panel}>
                <h2 className="font-serif text-[1.35rem]">Latest ratings</h2>
                <ul className="mt-4 divide-y divide-line">
                  {data.ratings.map((r) => (
                    <li key={r.id} className="py-3">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.875rem]">
                        <Stars n={r.rating} />
                        <span className="font-semibold">{r.courseTitle}</span>
                        <span className="text-muted">{r.moduleId ? `module ${r.moduleId}` : "whole course"}</span>
                        <span className="text-muted">
                          · {r.name} · {formatDate(r.createdAt)}
                        </span>
                      </div>
                      {r.comment && <p className="mt-1.5 whitespace-pre-line text-[0.9375rem]">“{r.comment}”</p>}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
