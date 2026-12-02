import ActionButton from "@/components/ActionButton";
import PageHeader from "@/components/PageHeader";
import OrganizerForm from "@/components/admin/OrganizerForm";
import { adminRemoveOrganizer } from "@/app/admin/organizers/actions";
import { requireAdmin } from "@/lib/admin";

type Data = { me: string; active: { id: string; email: string; name: string | null }[]; pending: { email: string }[] };

export default async function OrganizersPage() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.rpc("admin_organizers");
  const d = (data ?? { me: "", active: [], pending: [] }) as Data;
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Organizers" title="Who can open /admin">Add a teammate by email. Any email works, not only school emails. They sign up at /login with that email and land here.</PageHeader>
      <OrganizerForm />
      <section aria-labelledby="active-h">
        <h2 id="active-h" className="font-heading text-xl font-semibold">Organizers ({d.active.length})</h2>
        <ul className="mt-3 space-y-3">
          {d.active.map((o) => (
            <li key={o.id} className="panel flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0"><p className="font-semibold">{o.name ?? o.email}{o.id === d.me && <span className="chip ml-2">You</span>}</p>{o.name && <p className="text-sm text-muted">{o.email}</p>}</div>
              {o.id !== d.me && <ActionButton variant="secondary" action={adminRemoveOrganizer.bind(null, o.email)}>Remove</ActionButton>}
            </li>
          ))}
        </ul>
      </section>
      {d.pending.length > 0 && (
        <section aria-labelledby="pending-h">
          <h2 id="pending-h" className="font-heading text-xl font-semibold">Waiting to sign up ({d.pending.length})</h2>
          <ul className="mt-3 space-y-3">
            {d.pending.map((o) => (
              <li key={o.email} className="panel flex flex-wrap items-center justify-between gap-4">
                <p>{o.email}</p>
                <ActionButton variant="secondary" action={adminRemoveOrganizer.bind(null, o.email)}>Cancel</ActionButton>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
