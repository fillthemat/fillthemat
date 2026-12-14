import { expect, it, vi } from "vitest";
import type { Fetcher } from "@/lib/fetcher";
import { provisionUtilityTemplates } from "./template-provisioning";
import { renderWhatsAppTemplateBody } from "./templates";

vi.mock("server-only", () => ({}));

it("creates each utility template on the school's account with examples", async () => {
  const fetcher = vi.fn<Fetcher>(async () => Response.json({ id: "1", status: "PENDING" }));
  const results = await provisionUtilityTemplates("456", "business-token", fetcher);
  expect(results.every((result) => result.ok)).toBe(true);
  expect(fetcher).toHaveBeenCalledTimes(3);
  const [url, init] = fetcher.mock.calls[0] ?? [];
  expect(url).toContain("/456/message_templates");
  expect(init?.headers).toMatchObject({ authorization: "Bearer business-token" });
  const body = JSON.parse(String(init?.body));
  expect(body).toMatchObject({
    name: "booking_confirmation",
    category: "UTILITY",
    language: "en_US",
  });
  expect(body.components[0].example.body_text[0]).toHaveLength(4);
});

it("treats an existing template as success and reports other errors", async () => {
  const fetcher = vi
    .fn<Fetcher>()
    .mockResolvedValueOnce(
      Response.json({ error: { code: 100, error_subcode: 2388024 } }, { status: 400 }),
    )
    .mockResolvedValueOnce(Response.json({ error: { code: 200 } }, { status: 403 }))
    .mockRejectedValueOnce(new Error("network"));
  const results = await provisionUtilityTemplates("456", "token", fetcher);
  expect(results.map((result) => result.ok)).toEqual([true, false, false]);
  expect(results[1]).toMatchObject({ code: 200 });
});

it("renders local template bodies from the submitted copy", () => {
  expect(renderWhatsAppTemplateBody("booking_reminder", ["Dojo", "Sam", "Friday"])).toBe(
    "Reminder from Dojo: Sam has a trial class on Friday. Reply to this message if you need to change anything.",
  );
});
