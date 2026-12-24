import { useEffect, useId, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { getBackend } from "@/lib/backend";
import { useReferralProgramme } from "@/lib/referral";

/**
 * "Referral code (optional)" on the registration forms. It starts filled in when the visitor came through a referrer's
 * link, can be typed by hand, and says whose code it is so people know it worked. An unknown code never blocks the form.
 * Hidden while the referral programme is off.
 */
export function ReferralCodeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const programme = useReferralProgramme();
  const id = useId();
  const [owner, setOwner] = useState<{ code: string; name: string | null } | null>(null);
  const code = value.trim().toUpperCase();

  useEffect(() => {
    if (!programme || !/^[A-Z0-9]{4,16}$/.test(code)) return;
    let alive = true;
    const t = window.setTimeout(() => {
      void getBackend()
        .then((b) => b.checkReferralCode(code))
        .then((name) => alive && setOwner({ code, name }))
        .catch(() => alive && setOwner({ code, name: null }));
    }, 350);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [code, programme]);

  if (!programme) return null;
  const checked = owner?.code === code ? owner : null;
  return (
    <div>
      <label htmlFor={id} className="block text-[0.9375rem] font-medium text-ink">
        Referral code <span className="font-normal text-muted">(optional)</span>
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16))}
        placeholder="e.g. TOLU7K3Q"
        autoComplete="off"
        aria-describedby={`${id}-hint`}
        className="mt-1.5 block w-full rounded-lg border border-line-strong bg-paper px-3.5 py-2.5 font-mono text-[0.9375rem] uppercase tracking-wide"
      />
      <p id={`${id}-hint`} className="mt-1.5 text-[0.8125rem]" aria-live="polite">
        {!code ? (
          <span className="text-muted">If someone told you about us, enter their code.</span>
        ) : !/^[A-Z0-9]{4,16}$/.test(code) ? (
          <span className="text-muted">Codes are 4 to 16 letters and numbers.</span>
        ) : checked?.name ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-success">
            <CheckCircle2 aria-hidden className="h-4 w-4" /> Referred by {checked.name}
          </span>
        ) : checked ? (
          <span className="text-muted">We don't recognise this code. You can still continue.</span>
        ) : (
          <span className="text-muted">Checking…</span>
        )}
      </p>
    </div>
  );
}
