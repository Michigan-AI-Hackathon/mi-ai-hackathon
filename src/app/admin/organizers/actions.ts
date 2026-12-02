"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import type { ActionResult } from "@/app/actions";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export async function adminAddOrganizer(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return { error: "Enter a full email address." };
  const { data, error } = await supabase.rpc("admin_add_organizer", { p_email: email });
  if (error) return { error: error.message };
  revalidatePath("/admin/organizers");
  return { ok: data === "active" ? `${email} is now an organizer.` : `${email} is added. They get organizer access when they sign up at /login with this email.` };
}

export async function adminRemoveOrganizer(email: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!EMAIL.test(email)) return { error: "Bad request." };
  const { error } = await supabase.rpc("admin_remove_organizer", { p_email: email });
  if (error) return { error: error.message };
  revalidatePath("/admin/organizers");
  return { ok: `${email} is no longer an organizer.` };
}
