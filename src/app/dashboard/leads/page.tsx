import { Inbox } from "lucide-react";
import { EmptyPanel } from "@/components/dashboard/empty-panel";
import { formatOwnerDate } from "@/components/dashboard/format";
import { PageHeader } from "@/components/dashboard/page-header";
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
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium text-pretty">{lead.contacts.name}</p>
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
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <p className="font-medium text-pretty">{lead.contacts.name}</p>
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
