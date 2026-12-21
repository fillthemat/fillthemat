import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { Database } from "@/db/types";
import {
  authSql,
  deleteAuthUser,
  insertAuthUser,
  loadLocalEnv,
  requireRow,
} from "@/test/integration-env";
import { DETAIL_SELECT, LIST_SELECT, MESSAGES_SELECT } from "./queries";

vi.mock("server-only", () => ({}));
loadLocalEnv();
const sql = authSql();
const users: string[] = [];

type Owner = { client: SupabaseClient<Database>; school: string; conversation: string };
let mine: Owner;
let theirs: Owner;

function apiClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** A signed-in owner whose school has one conversation with a known contact and two messages. */
async function owner(): Promise<Owner> {
  const user = randomUUID();
  users.push(user);
  const email = `${user}@local.test`;
  const password = randomUUID();
  await insertAuthUser(sql, user, email);
  await sql`UPDATE auth.users SET encrypted_password = extensions.crypt(${password}, extensions.gen_salt('bf')) WHERE id = ${user}`;
  await sql`INSERT INTO public.users (id, email) VALUES (${user}, ${email})`;
  const school = requireRow(
    (
      await sql`INSERT INTO public.schools (slug, timezone) VALUES (${user}, 'UTC') RETURNING id`
    )[0],
    "school",
  ).id as string;
  await sql`INSERT INTO public.school_settings (school_id, owner_user_id, notification_email) VALUES (${school}, ${user}, ${email})`;
  await sql`INSERT INTO public.school_profiles (school_id, name) VALUES (${school}, 'Inbox tests')`;
  const contact = requireRow(
    (
      await sql`INSERT INTO public.contacts (school_id, name, email, phone)
        VALUES (${school}, ${`Family ${user}`}, ${email}, ${user}) RETURNING id`
    )[0],
    "contact",
  ).id as string;
  const conversation = requireRow(
    (
      await sql`INSERT INTO public.conversations (school_id, contact_id, resume_token_hash, expires_at)
        VALUES (${school}, ${contact}, ${randomUUID()}, now() + interval '1 day') RETURNING id`
    )[0],
    "conversation",
  ).id as string;
  await sql`INSERT INTO public.messages (conversation_id, message_id, role, parts) VALUES
    (${conversation}, 'u1', 'user', ${sql.json([{ type: "text", text: `secret from ${user}` }])}),
    (${conversation}, 'a1', 'assistant', ${sql.json([{ type: "text", text: "Hello" }])})`;

  const client = apiClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { client, school, conversation };
}

beforeAll(async () => {
  mine = await owner();
  theirs = await owner();
});

afterAll(async () => {
  for (const user of users) {
    await sql`DELETE FROM public.schools WHERE id IN (SELECT school_id FROM public.school_settings WHERE owner_user_id = ${user})`;
    await deleteAuthUser(sql, user);
  }
  await sql.end();
});

it("lists only the owner's own conversations, even when asked for another school's", async () => {
  const own = await mine.client
    .from("conversations")
    .select(LIST_SELECT)
    .eq("school_id", mine.school);
  expect(own.error).toBeNull();
  expect(own.data?.map((row) => row.id)).toEqual([mine.conversation]);
  expect(own.data?.[0]?.message_count[0]?.count).toBe(2);

  // The page always filters by the owner's school; RLS holds even if that filter is wrong or missing.
  const foreign = await mine.client
    .from("conversations")
    .select(LIST_SELECT)
    .eq("school_id", theirs.school);
  expect(foreign.error).toBeNull();
  expect(foreign.data).toEqual([]);
  const unfiltered = await mine.client.from("conversations").select("id, school_id");
  expect(unfiltered.data?.every((row) => row.school_id === mine.school)).toBe(true);
});

it("hides another school's conversation, contact and transcript when opened by id", async () => {
  const detail = await mine.client
    .from("conversations")
    .select(DETAIL_SELECT)
    .eq("id", theirs.conversation)
    .maybeSingle();
  expect(detail.error).toBeNull();
  expect(detail.data).toBeNull();

  const messages = await mine.client
    .from("messages")
    .select(MESSAGES_SELECT)
    .eq("conversation_id", theirs.conversation);
  expect(messages.error).toBeNull();
  expect(messages.data).toEqual([]);

  const contacts = await mine.client.from("contacts").select("id, school_id");
  expect(contacts.data?.every((row) => row.school_id === mine.school)).toBe(true);

  const own = await mine.client
    .from("messages")
    .select(MESSAGES_SELECT)
    .eq("conversation_id", mine.conversation);
  expect(own.data).toHaveLength(2);
});

it("gives signed-out visitors nothing and lets no one edit transcripts through the API", async () => {
  const anon = apiClient();
  expect((await anon.from("conversations").select("id")).data ?? []).toEqual([]);
  expect((await anon.from("messages").select("id")).data ?? []).toEqual([]);

  const insert = await mine.client.from("messages").insert({
    conversation_id: mine.conversation,
    message_id: "forged",
    role: "assistant",
    parts: [],
  });
  expect(insert.error).not.toBeNull();
  await mine.client
    .from("conversations")
    .update({ last_message_at: new Date(0).toISOString() })
    .eq("id", mine.conversation);
  const [row] =
    await sql`SELECT last_message_at FROM public.conversations WHERE id = ${mine.conversation}`;
  expect(row!.last_message_at).not.toEqual(new Date(0));
});
