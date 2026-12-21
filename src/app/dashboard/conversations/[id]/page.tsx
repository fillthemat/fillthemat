import { ArrowLeft, CalendarCheck, Mail, Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import {
  bookingStatusVariant,
  formatBookingStatus,
  formatBookingWhen,
} from "@/components/dashboard/format";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { channelLabel, transcriptItems, visitorName } from "../format";
import { loadConversation } from "../queries";

const END_REASONS: Record<string, string> = {
  inactivity: "Ended after 30 days without a reply",
  message_limit: "Ended at the message limit",
};

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const result = await loadConversation(id);
  if (!result) notFound();
  const { conversation, messages, timezone } = result;
  const contact = conversation.contacts;
  const items = transcriptItems(messages);

  return (
    <main id="main-content" className="flex flex-col gap-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href="/dashboard/conversations">
            <ArrowLeft aria-hidden="true" />
            Conversations
          </Link>
        </Button>
      </div>
      <PageHeader
        eyebrow={channelLabel(conversation)}
        title={visitorName(contact)}
        description={`Started ${formatBookingWhen(new Date(conversation.created_at), timezone)}.`}
        actions={
          contact ? (
            <>
              {contact.email ? (
                <Button asChild variant="outline" size="sm">
                  <a href={`mailto:${contact.email}`} aria-label={`Email ${contact.name}`}>
                    <Mail aria-hidden="true" />
                    Email
                  </a>
                </Button>
              ) : null}
              <Button asChild size="sm">
                <a href={`tel:${contact.phone}`} aria-label={`Call ${contact.name}`}>
                  <Phone aria-hidden="true" />
                  Call
                </a>
              </Button>
            </>
          ) : null
        }
      />

      {conversation.bookings.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card px-4">
          {conversation.bookings.map((booking) => (
            <li key={booking.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <CalendarCheck aria-hidden="true" className="size-4 shrink-0 text-brand" />
              <span className="min-w-0 flex-1 text-pretty">
                <span className="font-semibold">{booking.offering_name_snapshot}</span> for{" "}
                {booking.participant_name_snapshot},{" "}
                {formatBookingWhen(new Date(booking.start_at), timezone)}
              </span>
              <Badge variant={bookingStatusVariant(booking.status)}>
                {formatBookingStatus(booking.status)}
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}

      <section
        aria-label="Transcript"
        className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 md:p-6"
      >
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages in this conversation.</p>
        ) : (
          items.map((item) => {
            if (item.kind === "event") {
              return (
                <p
                  key={item.key}
                  className="self-center rounded-lg bg-muted px-3 py-1 text-center text-xs font-medium text-pretty text-muted-foreground"
                >
                  {item.text}
                </p>
              );
            }
            if (item.kind === "interrupted") {
              return (
                <p key={item.key} className="text-xs text-muted-foreground italic">
                  This reply was cut off before it finished.
                </p>
              );
            }
            const prospect = item.speaker === "prospect";
            return (
              <div
                key={item.key}
                className={cn(
                  "flex max-w-[85%] flex-col gap-1",
                  prospect ? "items-end self-end" : "self-start",
                )}
              >
                <p className="text-xs text-muted-foreground">
                  {prospect ? visitorName(contact) : "Your agent"}
                </p>
                <p
                  className={cn(
                    "rounded-2xl px-4 py-2.5 text-sm text-pretty wrap-break-word whitespace-pre-wrap",
                    prospect
                      ? "rounded-br-sm bg-primary text-primary-foreground"
                      : "rounded-bl-sm bg-muted",
                  )}
                >
                  {item.text}
                </p>
              </div>
            );
          })
        )}
        {conversation.ended_at && conversation.end_reason ? (
          <p className="self-center pt-2 text-xs text-muted-foreground">
            {END_REASONS[conversation.end_reason] ?? "Ended"}
          </p>
        ) : null}
      </section>
    </main>
  );
}
