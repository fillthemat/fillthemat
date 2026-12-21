import type { UIMessage } from "ai";
import { z } from "zod";
import { MAX_USER_MESSAGE_CHARS } from "@/lib/security/request-limits";
import { textFromMessage } from "./messages";
import { CHAT_ERRORS } from "./protocol";

export const chatTranscriptRequestSchema = z.object({
  slug: z.string().min(1),
  resumeToken: z.string().min(1),
  preview: z.boolean().default(false),
});

export const chatRequestSchema = chatTranscriptRequestSchema.extend({
  message: z
    .looseObject({
      id: z.string().min(1),
      role: z.literal("user"),
      metadata: z.unknown().optional(),
      // A prospect sends text only. File, tool, reasoning and data parts would
      // reach the model or the saved transcript unchecked: a file part carries
      // content past the text limit, and a tool part can pose as a tool result.
      // The assistant boundary still performs SDK validation.
      parts: z.array(
        z.custom<UIMessage["parts"][number]>(
          (part) =>
            typeof part === "object" &&
            part !== null &&
            "type" in part &&
            (part.type === "step-start" ||
              (part.type === "text" && "text" in part && typeof part.text === "string")),
        ),
      ),
    })
    .refine((message) => {
      const text = textFromMessage(message);
      return text.length > 0 && text.length <= MAX_USER_MESSAGE_CHARS;
    }, CHAT_ERRORS.invalidMessage),
});
