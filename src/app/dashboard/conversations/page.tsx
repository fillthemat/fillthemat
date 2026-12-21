import { ChevronRight, MessagesSquare } from "lucide-react";
import Link from "next/link";
import { EmptyPanel } from "@/components/dashboard/empty-panel";
import { formatBookingWhen } from "@/components/dashboard/format";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { channelLabel, messagePreview, visitorName } from "./format";
import { loadConversations, PAGE_SIZE } from "./queries";

function resolveBefore(value: unknown): string | null {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : null;
}

export default async function ConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{ before?: string }>;
}) {
  const before = resolveBefore((await searchParams).before);
  const { conversations, timezone } = await loadConversations(before);
  const last = conversations.at(-1);
  const olderHref =
    conversations.length === PAGE_SIZE && last?.last_message_at
      ? `/dashboard/conversations?before=${encodeURIComponent(last.last_message_at)}`
      : null;

  return (
    <main id="main-content" className="flex flex-col gap-6">
      <PageHeader
        title="Conversations"
        description="Every chat your agent has had with families, on your page and on WhatsApp."
        actions={
          before ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/conversations">Newest</Link>
            </Button>
          ) : null
        }
      />
      {conversations.length === 0 ? (
        <EmptyPanel
          icon={MessagesSquare}
          title={before ? "No older conversations" : "No conversations yet"}
          description="When someone chats with your agent on your school page or on WhatsApp, the whole conversation appears here."
        />
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
          {conversations.map((conversation) => {
            const lastMessage = conversation.last_message[0];
            const messageCount = conversation.message_count[0]?.count ?? 0;
            const booked = (conversation.bookings[0]?.count ?? 0) > 0;
            const preview = lastMessage ? messagePreview(lastMessage.parts) : "";
            return (
              <li key={conversation.id}>
                <Link
                  href={`/dashboard/conversations/${conversation.id}`}
                  className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="font-semibold">{visitorName(conversation.contacts)}</p>
                      <Badge variant="muted">{channelLabel(conversation)}</Badge>
                      {booked ? <Badge variant="success">Booked</Badge> : null}
                      {conversation.ended_at ? null : <Badge variant="outline">Active</Badge>}
                    </div>
                    {preview ? (
                      <p className="line-clamp-2 text-sm text-pretty wrap-break-word text-muted-foreground">
                        {lastMessage?.role === "assistant" ? "Agent: " : ""}
                        {preview}
                      </p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      {conversation.last_message_at
                        ? formatBookingWhen(new Date(conversation.last_message_at), timezone)
                        : null}
                      {" · "}
                      {messageCount} {messageCount === 1 ? "message" : "messages"}
                    </p>
                  </div>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {olderHref ? (
        <div className="flex justify-center">
          <Button asChild variant="outline">
            <Link href={olderHref}>Older conversations</Link>
          </Button>
        </div>
      ) : null}
    </main>
  );
}
