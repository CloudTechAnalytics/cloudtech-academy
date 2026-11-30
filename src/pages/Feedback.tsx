import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Check, HeartHandshake } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import { getBackend } from "@/lib/backend";
import { BLOCKERS, BRING_BACK } from "@/lib/feedback";
import { Button, ButtonLink } from "@/components/Button";
import { Alert, TextArea, TextField } from "@/components/Form";

/** Pick-any chips, each a real checkbox so it works with a keyboard and a screen reader. */
function Choices({ legend, hint, options, value, onChange }: { legend: string; hint: string; options: { key: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="font-serif text-[1.35rem] leading-snug">{legend}</legend>
      <p className="mt-1 text-[0.875rem] text-muted">{hint}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.key);
          return (
            <label
              key={o.key}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[0.9375rem] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brass-dark ${on ? "border-ink bg-ink text-ivory" : "border-line-strong bg-paper text-ink hover:border-ink"}`}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? value.filter((k) => k !== o.key) : [...value, o.key])} />
              {on && <Check aria-hidden className="h-4 w-4" />}
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function Feedback() {
  useSeo({ title: "Tell us what you think | CloudTech Academy", description: "Three quick questions that shape what we build next.", noindex: true });
  const auth = useAuth();
  const [params] = useSearchParams();
  const [hoped, setHoped] = useState("");
  const [blockers, setBlockers] = useState<string[]>([]);
  const [bringBack, setBringBack] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const signedIn = auth.status === "signed-in";

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      await (await getBackend()).submitFeedback({ hoped, blockers, bringBack, comment, name: signedIn ? undefined : name, email: signedIn ? undefined : email, source: params.get("from") });
      setSent(true);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send your answers. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <div className="container-page max-w-2xl py-16 sm:py-20">
        <HeartHandshake aria-hidden className="h-10 w-10 text-brass-dark" />
        <h1 className="mt-5 font-serif text-[2.4rem] leading-tight">Thank you.</h1>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-muted">
          We read every answer, and what you told us decides what we build next. If you left your email, we may write back to tell you what changed.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {signedIn ? <ButtonLink to="/classroom">Back to my classroom</ButtonLink> : <ButtonLink to="/sign-in">Sign in and keep learning</ButtonLink>}
          <ButtonLink to="/courses" variant="secondary">
            Explore courses
          </ButtonLink>
        </div>
      </div>
    );

  return (
    <div className="container-page max-w-3xl py-12 sm:py-16">
      <p className="kicker">Your feedback</p>
      <h1 className="mt-4 font-serif text-[2.4rem] leading-[1.08] sm:text-[2.9rem]">Help us build what you need</h1>
      <p className="mt-4 max-w-2xl text-[1.0625rem] leading-relaxed text-muted">
        Three quick questions, about two minutes. Answer as many as you like. Every answer is read by the Academy team.
      </p>

      <form
        className="mt-10 space-y-10"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <section className="rounded-2xl border border-line bg-paper p-5 sm:p-7">
          <p className="text-[0.8125rem] font-semibold text-brass-dark">1 of 3</p>
          <TextArea label="What did you hope to learn or achieve when you joined?" rows={3} value={hoped} onChange={(e) => setHoped(e.target.value)} placeholder="For example: get my first data analyst job, use AI at work, build a website…" />
        </section>

        <section className="rounded-2xl border border-line bg-paper p-5 sm:p-7">
          <p className="mb-2 text-[0.8125rem] font-semibold text-brass-dark">2 of 3</p>
          <Choices legend="What got in the way?" hint="Pick any that apply." options={BLOCKERS} value={blockers} onChange={setBlockers} />
          {blockers.includes("password") && (
            <p className="mt-4 rounded-lg bg-brass-pale/50 px-4 py-3 text-[0.9375rem]">
              You can choose a new password any time:{" "}
              <Link to="/reset-password" className="font-semibold text-brass-dark underline underline-offset-2">
                reset your password
              </Link>
              .
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-paper p-5 sm:p-7">
          <p className="mb-2 text-[0.8125rem] font-semibold text-brass-dark">3 of 3</p>
          <Choices legend="What would help you keep learning?" hint="Pick any that apply." options={BRING_BACK} value={bringBack} onChange={setBringBack} />
          <div className="mt-6">
            <TextArea label="Anything else you'd like us to know? (optional)" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>
        </section>

        {auth.status === "signed-out" && (
          <section className="grid gap-4 sm:grid-cols-2">
            <TextField label="Your name (optional)" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            <TextField label="Your email (optional)" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} hint="Only if you'd like us to reply." />
          </section>
        )}
        {signedIn && <p className="text-[0.875rem] text-muted">Answering as {auth.user.fullName || auth.user.email}.</p>}

        <div aria-live="polite">{error && <Alert tone="error">{error}</Alert>}</div>
        <Button type="submit" loading={busy} className="w-full sm:w-auto">
          Send my answers
        </Button>
      </form>
    </div>
  );
}
