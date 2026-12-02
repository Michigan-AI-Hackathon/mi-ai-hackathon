"use client";
import { useActionState } from "react";
import { adminAddOrganizer } from "@/app/admin/organizers/actions";
import type { ActionResult } from "@/app/actions";

export default function OrganizerForm() {
  const [s, action, pending] = useActionState<ActionResult, FormData>(adminAddOrganizer, null);
  return (
    <form action={action} className="panel flex flex-wrap items-end gap-3">
      <div className="min-w-64 flex-1">
        <label htmlFor="o-email" className="label">Email</label>
        <input id="o-email" name="email" type="email" required maxLength={120} className="input" placeholder="name@umich.edu" />
      </div>
      <button className="btn-primary" disabled={pending}>{pending ? "Adding…" : "Add organizer"}</button>
      {s?.error && <p role="alert" className="w-full text-sm text-danger">{s.error}</p>}
      {s?.ok && <p role="status" className="w-full text-sm text-ok">{s.ok}</p>}
    </form>
  );
}
