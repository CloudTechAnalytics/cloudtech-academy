import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { getBackend } from "@/lib/backend";
import { Button } from "@/components/Button";

const WORDS = ["", "Poor", "Not great", "Okay", "Good", "Excellent"];

/**
 * One tap to rate a module or a course, then an optional comment. Shows what they gave before, and they can change it.
 * Stars are radio buttons, so arrow keys move between them.
 */
export function RateThis({ courseId, moduleId, what, className = "" }: { courseId: string; moduleId: string | null; what: string; className?: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [stage, setStage] = useState<"rate" | "comment" | "done">("rate");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void getBackend()
      .then((b) => b.myCourseRating(courseId, moduleId))
      .then((r) => {
        if (alive && r) {
          setRating(r.rating);
          setComment(r.comment);
          setStage("done");
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [courseId, moduleId]);

  const save = async (stars: number, text: string, next: "comment" | "done") => {
    setBusy(true);
    setError(null);
    try {
      await (await getBackend()).rateCourse(courseId, moduleId, stars, text);
      setStage(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your rating.");
    } finally {
      setBusy(false);
    }
  };

  const shown = hover || rating;
  return (
    <section aria-label={`Rate ${what}`} className={`rounded-2xl border border-line bg-paper p-5 ${className}`}>
      <fieldset disabled={busy}>
        <legend className="font-semibold text-ink">{stage === "done" ? `Thanks for rating ${what}` : `How was ${what}?`}</legend>
        <div className="mt-3 flex items-center gap-3">
          <div role="radiogroup" aria-label="Stars" className="flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer p-0.5" onMouseEnter={() => setHover(n)}>
                <input
                  type="radio"
                  name={`rate-${courseId}-${moduleId ?? "course"}`}
                  value={n}
                  checked={rating === n}
                  onChange={() => {
                    setRating(n);
                    void save(n, comment, stage === "done" ? "done" : "comment");
                  }}
                  className="peer sr-only"
                />
                <Star
                  aria-hidden
                  className={`h-7 w-7 rounded transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-brass-dark ${n <= shown ? "fill-brass text-brass" : "text-line-strong"}`}
                />
                <span className="sr-only">
                  {n} {n === 1 ? "star" : "stars"}, {WORDS[n]}
                </span>
              </label>
            ))}
          </div>
          {shown > 0 && <span className="text-[0.875rem] text-muted">{WORDS[shown]}</span>}
        </div>
        {stage === "comment" && (
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save(rating, comment, "done");
            }}
          >
            <label className="text-[0.875rem] font-medium text-ink" htmlFor={`rate-c-${courseId}-${moduleId ?? "course"}`}>
              {rating <= 3 ? "What would have made it better? (optional)" : "What did you like most? (optional)"}
            </label>
            <textarea
              id={`rate-c-${courseId}-${moduleId ?? "course"}`}
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-line-strong bg-paper px-3.5 py-2.5 text-[1rem] focus:outline-2 focus:outline-offset-2 focus:outline-brass-dark"
            />
            <div className="mt-3 flex gap-3">
              <Button type="submit" variant="secondary" loading={busy}>
                Send
              </Button>
              <button type="button" className="text-[0.875rem] text-muted hover:text-ink" onClick={() => setStage("done")}>
                Skip
              </button>
            </div>
          </form>
        )}
        {stage === "done" && <p className="mt-2 text-[0.875rem] text-muted">It helps us improve the course. Tap the stars to change your rating.</p>}
        {error && <p className="mt-2 text-[0.875rem] text-danger">{error}</p>}
      </fieldset>
    </section>
  );
}
