import { useState } from "react";
import { track } from "@/lib/tracking";
import { Link, useNavigate } from "react-router";
import { useSeo } from "@/lib/seo";
import { getBackend } from "@/lib/backend";
import { Button } from "@/components/Button";
import { Alert, TextField } from "@/components/Form";
import { AuthShell, useNext } from "./AuthShell";
import { ReferralCodeField } from "@/components/ReferralCodeField";
import { initialReferralCode, rememberTypedReferral } from "@/lib/referral";

type Errors = Partial<Record<"fullName" | "email" | "password", string>>;

export default function SignUp() {
  useSeo({ title: "Create an account | CloudTech Academy", description: "Create a free CloudTech Academy account to track your progress and earn certificates.", noindex: true });
  const next = useNext();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  // The "create your account" email for paid applicants links here with their email filled in.
  const [email, setEmail] = useState(() => (typeof window === "undefined" ? "" : (new URLSearchParams(window.location.search).get("email") ?? "")));
  const [password, setPassword] = useState("");
  const [refCode, setRefCode] = useState(initialReferralCode);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  // While the account is being created this page doesn't redirect signed-in visitors, so the welcome step below isn't overridden.
  const [signingUp, setSigningUp] = useState(false);

  const validate = (): Errors => {
    const e: Errors = {};
    if (fullName.trim().length < 2) e.fullName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "Enter a valid email address.";
    if (password.length < 8) e.password = "Use at least 8 characters.";
    return e;
  };

  const submit = async () => {
    setError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setSigningUp(true);
    try {
      // A code typed here wins over one remembered from an earlier link; it's credited once they're signed in.
      if (refCode) rememberTypedReferral(refCode);
      const b = await getBackend();
      const { needsConfirmation } = await b.signUp({ fullName: fullName.trim(), email: email.trim(), password });
      track("sign_up");
      if (!needsConfirmation && refCode) void b.claimReferral(refCode).catch(() => undefined);
      if (needsConfirmation) setConfirm(true);
      else navigate(`/welcome?next=${encodeURIComponent(next)}`, { replace: true });
    } catch (err) {
      setSigningUp(false);
      setError(err instanceof Error ? err.message : "Couldn't create your account.");
    } finally {
      setBusy(false);
    }
  };

  if (confirm)
    return (
      <AuthShell title="Check your email" redirectIfSignedIn={false}>
        <p className="leading-relaxed">
          We've sent a confirmation link to <strong className="font-semibold">{email}</strong>. Open it to activate your account, then sign in.
        </p>
        <Link to={`/sign-in?next=${encodeURIComponent(next)}`} className="mt-5 inline-block font-semibold text-brass-dark">
          Go to sign in
        </Link>
      </AuthShell>
    );

  return (
    <AuthShell
      redirectIfSignedIn={!signingUp}
      title="Create your free account"
      intro={
        <>
          Save your progress, take assessments and earn verifiable certificates. Already registered?{" "}
          <Link to={`/sign-in?next=${encodeURIComponent(next)}`} className="font-semibold text-brass-dark underline-offset-2 hover:underline">
            Sign in
          </Link>
          .
        </>
      }
    >
      <form
        className="space-y-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <TextField
          label="Full name"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={errors.fullName}
          hint="This is the name printed on your certificates."
        />
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <TextField label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint="At least 8 characters." />
        <ReferralCodeField value={refCode} onChange={setRefCode} />
        <div aria-live="polite">{error && <Alert tone="error">{error}</Alert>}</div>
        <Button type="submit" loading={busy} className="w-full">
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
