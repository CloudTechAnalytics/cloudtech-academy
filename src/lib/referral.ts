import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { useAuth } from "./auth";
import { getBackend, type ReferralSettings } from "./backend";
import { SITE } from "./site";
import { DEFAULT_REFERRAL_SETTINGS } from "./referral-rules";

// A visitor who arrives through someone's referral link (?ref=CODE on any page) is remembered on this device for
// 30 days. If they create an account or apply for a programme in that time, the person who shared the link is credited.
// The server decides whether the credit counts (not your own code, new accounts only, first referrer wins).

const KEY = "ct-ref";
const DAYS = 30;
const CODE_RE = /^[A-Z0-9]{4,16}$/;

export function rememberReferral(code: string) {
  const c = code.trim().toUpperCase();
  if (!CODE_RE.test(c)) return;
  try {
    // The first link someone used wins, like on the server.
    if (storedReferral()) return;
    localStorage.setItem(KEY, JSON.stringify({ code: c, at: Date.now() }));
  } catch {
    /* storage blocked: the referral just isn't remembered */
  }
}

/** The referral code this visitor arrived with, if it's still fresh. */
export function storedReferral(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { code, at } = JSON.parse(raw) as { code?: string; at?: number };
    if (!code || !CODE_RE.test(code) || !at || Date.now() - at > DAYS * 86_400_000) {
      localStorage.removeItem(KEY);
      return null;
    }
    return code;
  } catch {
    return null;
  }
}

/** Someone typed a referral code into a form themselves: it replaces any code their browser remembered. */
export function rememberTypedReferral(code: string) {
  const c = code.trim().toUpperCase();
  if (!CODE_RE.test(c)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code: c, at: Date.now() }));
  } catch {
    /* storage blocked */
  }
}

/** A page of the site with the learner's code on it, ready to share. A #section stays at the end. */
export const referralLink = (code: string, path = "/") => {
  const [base, hash] = path.split("#");
  return `${SITE.url}${base}${base.includes("?") ? "&" : "?"}ref=${encodeURIComponent(code)}${hash ? `#${hash}` : ""}`;
};

/** The code a registration form starts with: from the link they arrived through, or remembered from an earlier visit. */
export function initialReferralCode(): string {
  if (typeof window === "undefined") return "";
  const fromLink = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase() ?? "";
  return CODE_RE.test(fromLink) ? fromLink : (storedReferral() ?? "");
}

const cleanCode = (code: string | undefined) => {
  const c = (code ?? "").trim().toUpperCase();
  return CODE_RE.test(c) ? c : null;
};

/** Credits an application to the code on the form, or else the stored referral. Never throws. */
export async function creditApplication(reference: string, email: string, typed?: string) {
  const code = cleanCode(typed) ?? storedReferral();
  if (!code) return;
  try {
    await (await getBackend()).attachApplicationReferral(reference, email, code);
  } catch {
    /* a referral must never get in the way of applying */
  }
}

/** Credits a challenge registration to the code on the form, or else the stored referral. Never throws. */
export async function creditCampaignRegistration(reference: string, email: string, typed?: string) {
  const code = cleanCode(typed) ?? storedReferral();
  if (!code) return;
  try {
    await (await getBackend()).attachCampaignReferral(reference, email, code);
  } catch {
    /* a referral must never get in the way of registering */
  }
}

/**
 * Mounted once for the whole app: remembers ?ref= codes, and credits the referrer once the visitor is signed in
 * (the server only accepts it for an account created in the last few days). The code is kept after that, so an
 * application made later in the 30 days is credited too.
 */
export function ReferralCapture() {
  const { search } = useLocation();
  const auth = useAuth();
  const tried = useRef(false);

  useEffect(() => {
    const ref = new URLSearchParams(search).get("ref");
    if (ref) rememberReferral(ref);
  }, [search]);

  useEffect(() => {
    if (auth.status !== "signed-in" || tried.current) return;
    const code = storedReferral();
    if (!code) return;
    tried.current = true;
    void getBackend()
      .then((b) => b.claimReferral(code))
      .catch(() => undefined);
  }, [auth.status]);

  return null;
}

let settings: Promise<ReferralSettings> | null = null;

/** The referral programme's settings while it's switched on; null while it's off or still loading. Loaded once. */
export function useReferralProgramme() {
  const [s, setS] = useState<ReferralSettings | null>(null);
  useEffect(() => {
    let alive = true;
    settings ??= getBackend()
      .then((b) => b.getReferralSettings())
      .catch(() => ({ ...DEFAULT_REFERRAL_SETTINGS }));
    void settings.then((v) => alive && setS(v));
    return () => {
      alive = false;
    };
  }, []);
  return s?.enabled ? s : null;
}
