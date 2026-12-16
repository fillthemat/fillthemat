import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A static picture of the prospect's side: a parent asking a school's
 * assistant about a kids class and picking a trial time. Illustration only;
 * hidden from assistive tech, which gets the caption instead.
 */
const MESSAGES: { from: "assistant" | "prospect"; text: string }[] = [
  {
    from: "assistant",
    text: "Hi! I can answer questions about our classes and book you a free trial. What are you looking for?",
  },
  { from: "prospect", text: "My 7-year-old is a complete beginner. Do you have kids BJJ?" },
  {
    from: "assistant",
    text: "We do. Kids BJJ is for ages 4 to 9: movement, confidence and lots of fun. Here are this week's trial times:",
  },
];

const SLOTS = [
  { day: "Tue", time: "4:30 PM" },
  { day: "Wed", time: "5:00 PM" },
  { day: "Thu", time: "4:30 PM" },
  { day: "Sat", time: "10:00 AM" },
];

export function PhoneChatDemo({ className }: { className?: string }) {
  return (
    <figure className={cn("relative mx-auto w-full max-w-sm", className)}>
      <div
        aria-hidden="true"
        className="absolute -inset-10 -z-10 rounded-full bg-brand/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-[2.25rem] border border-border bg-card p-2 shadow-2xl shadow-black/60"
      >
        <div className="flex flex-col rounded-[1.75rem] bg-background">
          <div className="flex items-center gap-3 border-b border-border px-4 py-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-primary-foreground">
              O
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold">OpenMat MMA</p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="size-1.5 rounded-full bg-success" />
                Replies instantly
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2.5 px-3 py-4 text-[13px] leading-snug">
            {MESSAGES.map((message) => (
              <p
                key={message.text}
                className={cn(
                  "max-w-[85%] rounded-2xl px-3.5 py-2.5",
                  message.from === "assistant"
                    ? "self-start rounded-bl-md bg-secondary"
                    : "self-end rounded-br-md bg-foreground text-background",
                )}
              >
                {message.text}
              </p>
            ))}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {SLOTS.map((slot, index) => (
                <span
                  key={slot.day}
                  className={cn(
                    "rounded-xl border px-3 py-2",
                    index === 0
                      ? "border-brand bg-brand-soft text-foreground"
                      : "border-border text-muted-foreground",
                  )}
                >
                  <span className="block text-xs font-bold text-foreground">{slot.day}</span>
                  {slot.time}
                </span>
              ))}
            </div>
            <span className="mt-1 flex h-11 items-center justify-center rounded-full bg-brand text-sm font-bold text-primary-foreground">
              Book trial · Tue 4:30 PM
            </span>
          </div>
          <div className="mx-3 mb-3 flex items-center gap-2 rounded-full border border-border px-4 py-2.5 text-xs text-muted-foreground">
            <Sparkles className="size-3.5 text-brand" />
            Ask about classes or times
          </div>
        </div>
      </div>
      <figcaption className="sr-only">
        A parent asks a school&apos;s assistant about a kids class and books a trial time.
      </figcaption>
    </figure>
  );
}
