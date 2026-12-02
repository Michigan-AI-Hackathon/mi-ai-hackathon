"use client";
import { useSearchParams } from "next/navigation";
import { safeNext } from "@/lib/safe-next";

const PREVIEWS = [
  { as: "new", label: "New student", note: "Build a profile, then pay and find a team" },
  { as: "unpaid", label: "Profile complete", note: "See the payment step" },
  { as: "solo", label: "Paid, no team", note: "See team matching and discovery" },
  { as: "team", label: "Team in progress", note: "See the final team step" },
  { as: "admin", label: "Organizer", note: "Open the organizer dashboard" },
] as const;

// Local-only preview switcher. It sets a development cookie and uses mock data,
// so it never calls Supabase or sends/verifies email.
export default function TestLogin() {
  const next = safeNext(useSearchParams().get("next")) ?? "/dashboard";

  return (
    <section className="mt-8 rounded-xl border border-line bg-card p-4">
      <p className="font-heading text-lg font-semibold">Local preview</p>
      <p className="mt-1 text-[15px] text-muted">Choose a state to test with mock data. No account, email, or network service is needed.</p>
      <ul className="mt-4 grid gap-2">
        {PREVIEWS.map((preview) => (
          <li key={preview.as}>
            <a href={`/dev/preview?as=${preview.as}&next=${encodeURIComponent(next)}`}
              className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-left transition-colors hover:border-ink hover:bg-paper">
              <span className="font-medium">{preview.label}</span>
              <span className="text-sm text-muted">{preview.note}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
