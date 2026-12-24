import { useEffect, useState } from "react";
import { getBackend } from "@/lib/backend";

/** Who referred each person, by email: "Tolu Adeyemi (TOLU7K3Q)". Empty while loading, or if referrals aren't set up. */
export function useReferredBy(): Record<string, string> {
  const [map, setMap] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    void getBackend()
      .then((b) => b.admin.listReferrals())
      .then((rows) => {
        if (alive) setMap(Object.fromEntries(rows.map((r) => [r.email.toLowerCase(), `${r.referrerName || r.referrerEmail || "Unknown"}${r.code ? ` (${r.code})` : ""}`])));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return map;
}
