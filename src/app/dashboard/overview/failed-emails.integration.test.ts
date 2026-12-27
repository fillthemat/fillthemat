import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Database } from "@/db/types";
import { authSql, loadLocalEnv } from "@/test/integration-env";
import { deletePublicSchoolOwner, seedPublicSchool } from "@/test/seed-public-school";

loadLocalEnv();
const sql = authSql();
const ownerId = randomUUID();
const slug = `emails-${ownerId}`;
let schoolId = "";
let owner: SupabaseClient<Database>;

beforeAll(async () => {
  ({ schoolId } = await seedPublicSchool(sql, {
    ownerId,
    slug,
    name: "Failed emails",
    offerings: [],
  }));
  const password = randomUUID();
  await sql`UPDATE auth.users SET encrypted_password = extensions.crypt(${password}, extensions.gen_salt('bf')) WHERE id = ${ownerId}`;
  owner = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { error } = await owner.auth.signInWithPassword({ email: `${slug}@local.test`, password });
  if (error) throw error;
});

afterAll(async () => {
  owner?.auth.stopAutoRefresh();
  await deletePublicSchoolOwner(sql, ownerId);
  await sql.end();
});

async function countAfterAdding(state: string, daysAgo = 0) {
  await sql`INSERT INTO public.email_deliveries (school_id, kind, recipient, provider_idempotency_key, state, created_at)
    VALUES (${schoolId}, 'owner_booking', 'test@local.test', ${randomUUID()}, ${state}, now() - make_interval(days => ${daysAgo}))`;
  const { data } = await owner
    .rpc("get_overview_metrics", { p_school_id: schoolId })
    .single()
    .throwOnError();
  return data?.failed_emails;
}

it("counts recent emails that never arrived or were marked as spam, not ones still in progress", async () => {
  for (const state of ["pending", "claimed", "failed", "sent", "delivered"])
    expect(await countAfterAdding(state), state).toBe(0);
  expect(await countAfterAdding("dead", 31)).toBe(0);
  expect(await countAfterAdding("dead", 29)).toBe(1);
  expect(await countAfterAdding("bounced")).toBe(2);
  expect(await countAfterAdding("complained")).toBe(3);
});
