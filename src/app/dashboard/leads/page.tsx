import { Inbox, Mail, Phone } from "lucide-react";
import { EmptyPanel } from "@/components/dashboard/empty-panel";
import { formatOwnerDate } from "@/components/dashboard/format";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { loadLeads } from "./queries";

export default async function LeadsPage() {
  const { leads, timezone } = await loadLeads();

  return (
    <main id="main-content" className="flex flex-col gap-6">
      <PageHeader
        title="Leads"
        description="People who asked about a trial class and want you to follow up."
      />
      {leads.length === 0 ? (
        <EmptyPanel
          icon={Inbox}
          title="No leads yet"
          description="When someone asks your agent to contact them about a trial, their details and question appear here."
        />
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card px-4 md:hidden">
            {leads.map((lead) => (
              <li key={lead.id} className="flex flex-col gap-2 py-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex min-w-0 items-center gap-3 font-semibold text-pretty">
                    <Initials name={lead.contacts.name} />
                    {lead.contacts.name}
                  </p>
                  <p className="shrink-0 text-xs text-muted-foreground">
                    {formatOwnerDate(new Date(lead.created_at), timezone)}
                  </p>
                </div>
                <ContactLinks email={lead.contacts.email} phone={lead.contacts.phone} />
                {participantLabel(lead) ? (
                  <p className="text-sm">For {participantLabel(lead)}</p>
                ) : null}
                {lead.stated_need ? (
                  <p className="text-sm text-pretty wrap-break-word text-muted-foreground">
                    {lead.stated_need}
                  </p>
                ) : null}
                <FollowUp
                  name={lead.contacts.name}
                  email={lead.contacts.email}
                  phone={lead.contacts.phone}
                />
              </li>
            ))}
          </ul>

          <div className="hidden rounded-lg border border-border bg-card px-2 md:block">
            <Table aria-label="Leads">
              <TableHeader>
                <TableRow>
                  <TableHead>Contact</TableHead>
                  <TableHead>Participant</TableHead>
                  <TableHead>Enquiry</TableHead>
                  <TableHead>Received</TableHead>
                  <TableHead>
                    <span className="sr-only">Follow up</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <p className="font-semibold text-pretty">{lead.contacts.name}</p>
                        <ContactLinks email={lead.contacts.email} phone={lead.contacts.phone} />
                      </div>
                    </TableCell>
                    <TableCell className="text-pretty">{participantLabel(lead) || "—"}</TableCell>
                    <TableCell className="text-pretty wrap-break-word">
                      {lead.stated_need || "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatOwnerDate(new Date(lead.created_at), timezone)}
                    </TableCell>
                    <TableCell>
                      <FollowUp
                        name={lead.contacts.name}
                        email={lead.contacts.email}
                        phone={lead.contacts.phone}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </main>
  );
}

function participantLabel(lead: {
  participant_name: string | null;
  participant_age: number | null;
}) {
  return [
    lead.participant_name,
    lead.participant_age != null ? `(age ${lead.participant_age})` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

function ContactLinks({ email, phone }: { email: string | null; phone: string | null }) {
  return (
    <p className="text-sm text-muted-foreground">
      {email ? (
        <a href={`mailto:${email}`} className="wrap-break-word underline-offset-4 hover:underline">
          {email}
        </a>
      ) : null}
      {email && phone ? " · " : null}
      {phone ? (
        <a href={`tel:${phone}`} className="whitespace-nowrap underline-offset-4 hover:underline">
          {phone}
        </a>
      ) : null}
    </p>
  );
}

function Initials({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold"
    >
      {initials || "?"}
    </span>
  );
}

/** One-tap follow-up: the reason this page exists. Call leads when there's a phone. */
function FollowUp({
  name,
  email,
  phone,
}: {
  name: string;
  email: string | null;
  phone: string | null;
}) {
  if (!email && !phone) return null;
  return (
    <div className="flex gap-2 md:justify-end">
      {email ? (
        <Button
          asChild
          variant={phone ? "outline" : "default"}
          size="sm"
          className="flex-1 md:flex-none"
        >
          <a href={`mailto:${email}`} aria-label={`Email ${name}`}>
            <Mail aria-hidden="true" />
            Email
          </a>
        </Button>
      ) : null}
      {phone ? (
        <Button asChild size="sm" className="flex-1 md:flex-none">
          <a href={`tel:${phone}`} aria-label={`Call ${name}`}>
            <Phone aria-hidden="true" />
            Call
          </a>
        </Button>
      ) : null}
    </div>
  );
}
