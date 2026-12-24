import type { ReferralEarnings, ReferralRateType, ReferralSettings, ReferralStatus } from "./backend/types";
import { formatPrice } from "./commerce";

// The referral programme's rules, shared by the site, the admin pages and demo mode. Commission is earned only when a
// referred friend pays for a challenge or a Professional programme; free live classes and free courses earn nothing.
// The database works the same out in referral_earnings().

export const DEFAULT_REFERRAL_SETTINGS: ReferralSettings = {
  enabled: false,
  reward: "",
  terms: null,
  programmeRateType: "percent",
  programmeRate: 0,
  challengeRateType: "percent",
  challengeRate: 0,
  currency: "NGN",
};

export const REFERRAL_STATUS: Record<ReferralStatus, { label: string; tone: string }> = {
  signed_up: { label: "Signed up", tone: "bg-sand text-ink" },
  registered: { label: "Registered for a challenge", tone: "bg-sand text-ink" },
  applied: { label: "Applied", tone: "bg-brass-pale text-brass-dark" },
  challenge: { label: "Paid for a challenge", tone: "bg-success-bg text-success" },
  enrolled: { label: "Enrolled", tone: "bg-success-bg text-success" },
};

/** Commission on what a friend paid: a percentage of it, or a fixed amount for each paid programme or challenge. */
export const commission = (type: ReferralRateType, rate: number, paid: number, count: number) =>
  type === "fixed" ? rate * count : Math.round((paid * rate) / 100);

export const earningsFor = (s: ReferralSettings, programmePaid: number, programmeCount: number, challengePaid: number, challengeCount: number): ReferralEarnings => {
  const programmeEarned = commission(s.programmeRateType, s.programmeRate, programmePaid, programmeCount);
  const challengeEarned = commission(s.challengeRateType, s.challengeRate, challengePaid, challengeCount);
  return { programmePaid, programmeCount, programmeEarned, challengePaid, challengeCount, challengeEarned, earned: programmeEarned + challengeEarned };
};

/** "10% of what they pay" or "₦5,000". */
export const rateText = (type: ReferralRateType, rate: number, currency: string) => (type === "fixed" ? formatPrice(rate, currency) : `${rate}% of what they pay`);

/** The reward in plain lines, one for each kind that earns: what learners see on the referral page. */
export function rewardLines(s: ReferralSettings): string[] {
  const lines: string[] = [];
  if (s.challengeRate > 0)
    lines.push(
      s.challengeRateType === "fixed"
        ? `${formatPrice(s.challengeRate, s.currency)} for every friend who pays for a challenge`
        : `${s.challengeRate}% of the fee when a friend pays for a challenge`,
    );
  if (s.programmeRate > 0)
    lines.push(
      s.programmeRateType === "fixed"
        ? `${formatPrice(s.programmeRate, s.currency)} for every friend who enrols in a Professional programme`
        : `${s.programmeRate}% of what a friend pays for a Professional programme`,
    );
  return lines;
}

/** Whether the programme has a reward to promise: rates, or at least the reward in words. */
export const hasReward = (s: ReferralSettings) => s.challengeRate > 0 || s.programmeRate > 0 || s.reward.trim().length > 0;
