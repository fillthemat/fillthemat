import { describe, expect, it } from "vitest";
import { channelLabel, messagePreview, transcriptItems, visitorName } from "./format";

describe("transcriptItems", () => {
  it("shows prospect and assistant text in order", () => {
    expect(
      transcriptItems([
        {
          id: "a",
          role: "user",
          parts: [{ type: "text", text: "Hi there " }],
          completion: "complete",
        },
        {
          id: "b",
          role: "assistant",
          parts: [
            { type: "text", text: "Hello" },
            { type: "text", text: "!" },
          ],
          completion: "complete",
        },
      ]),
    ).toEqual([
      { kind: "message", key: "a:-1", speaker: "prospect", text: "Hi there" },
      { kind: "message", key: "b:-1", speaker: "assistant", text: "Hello!" },
    ]);
  });

  it("turns a successful trial offer into an event and hides lookups and failures", () => {
    const items = transcriptItems([
      {
        id: "m",
        role: "assistant",
        parts: [
          { type: "tool-trial_availability", state: "output-available", output: { ok: true } },
          { type: "tool-prepare_booking", state: "output-available", output: { ok: false } },
          {
            type: "tool-prepare_booking",
            state: "output-available",
            output: {
              ok: true,
              offering: { name: "Kids BJJ" },
              slot: { localDateLabel: "Monday, Dec 28", localTimeLabel: "4:30 PM" },
            },
          },
          { type: "text", text: "Tap Book to confirm." },
          { type: "tool-request_contact", state: "output-available", output: { ok: true } },
        ],
        completion: "complete",
      },
    ]);
    expect(items.map((item) => (item.kind === "interrupted" ? item.kind : item.text))).toEqual([
      "Offered a trial: Kids BJJ on Monday, Dec 28 at 4:30 PM",
      "Tap Book to confirm.",
      "Offered to pass their details to you",
    ]);
  });

  it("marks an assistant reply that did not finish", () => {
    const items = transcriptItems([
      {
        id: "m",
        role: "assistant",
        parts: [{ type: "text", text: "Let me" }],
        completion: "aborted",
      },
    ]);
    expect(items.at(-1)).toEqual({ kind: "interrupted", key: "m:interrupted" });
  });

  it("ignores malformed parts and other roles", () => {
    expect(
      transcriptItems([
        {
          id: "s",
          role: "system",
          parts: [{ type: "text", text: "secret" }],
          completion: "complete",
        },
        { id: "x", role: "user", parts: "nope", completion: "complete" },
      ]),
    ).toEqual([]);
  });
});

describe("WhatsApp button taps", () => {
  it("shows the button a family tapped instead of its raw id", () => {
    expect(
      transcriptItems([
        {
          id: "a",
          role: "user",
          parts: [{ type: "text", text: "confirm_booking:00000000-0000-4000-8000-000000000001" }],
          completion: "complete",
        },
        {
          id: "b",
          role: "user",
          parts: [{ type: "text", text: "choose_another_time" }],
          completion: "complete",
        },
      ]),
    ).toEqual([
      { kind: "message", key: "a:-1", speaker: "prospect", text: "Tapped “Confirm booking”" },
      { kind: "message", key: "b:-1", speaker: "prospect", text: "Tapped “Choose another time”" },
    ]);
  });

  it("leaves ordinary text that mentions a booking alone", () => {
    expect(
      transcriptItems([
        {
          id: "a",
          role: "user",
          parts: [{ type: "text", text: "can I confirm_booking later?" }],
          completion: "complete",
        },
      ]),
    ).toEqual([
      { kind: "message", key: "a:-1", speaker: "prospect", text: "can I confirm_booking later?" },
    ]);
  });

  it("previews a tap by its button label", () => {
    expect(
      messagePreview([
        { type: "text", text: "confirm_booking:00000000-0000-4000-8000-000000000001" },
      ]),
    ).toBe("Tapped “Confirm booking”");
  });
});

describe("messagePreview", () => {
  it("joins text, collapses whitespace and truncates", () => {
    expect(messagePreview([{ type: "text", text: " Hi\n\nthere " }, { type: "tool-x" }])).toBe(
      "Hi there",
    );
    expect(messagePreview([{ type: "text", text: "abcdefghij" }], 6)).toBe("abcde…");
  });
});

describe("labels", () => {
  it("names the channel and the visitor", () => {
    expect(channelLabel({ wa_id_hash: "h" })).toBe("WhatsApp");
    expect(channelLabel({ wa_id_hash: null })).toBe("Web chat");
    expect(visitorName(null)).toBe("Visitor");
    expect(visitorName({ name: "Alex" })).toBe("Alex");
  });
});
