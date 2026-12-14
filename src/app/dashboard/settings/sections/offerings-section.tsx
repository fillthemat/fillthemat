"use client";

import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SettingsFormState } from "../form-state";
import { createOfferingAction, toggleOfferingAction, updateOfferingAction } from "../actions";
import {
  DAY_NAMES,
  formatAgeRange,
  formatCount,
  formatMinutes,
  formatTimeRange,
  nullToEmpty,
  WEEK_ORDER,
} from "../format";
import { offeringSchema } from "../schemas";
import { Badge, Callout, EmptyState, FieldGroup } from "../ui/controls";
import { OfferingFields } from "../ui/offering-fields";
import { ItemActionForm, SaveBar, useSettingsForm } from "../ui/settings-form";
import { useTimedAnnouncement } from "../ui/use-timed-announcement";
import { type ScheduleWindowItem, WindowDetails, WindowForm } from "./schedule-section";

export type OfferingItem = {
  id: string;
  name: string;
  description: string | null;
  minimumAge: number | null;
  maximumAge: number | null;
  attire: string | null;
  expectations: string | null;
  active: boolean;
  windowCount: number;
  activeWindowCount: number;
  updatedAt: string;
};

const BLANK = {
  name: "",
  description: "",
  minimumAge: "",
  maximumAge: "",
  attire: "",
  expectations: "",
  waiverNotes: "",
};

type TimeDialog = { kind: "add"; offeringId: string } | { kind: "view"; windowId: string };

export function OfferingsSection({
  offerings,
  windows,
  timezoneLabel,
}: {
  offerings: OfferingItem[];
  windows: ScheduleWindowItem[];
  timezoneLabel: string;
}) {
  const [editor, setEditor] = useState<{ offering?: OfferingItem } | null>(null);
  const [timeDialog, setTimeDialog] = useState<TimeDialog | null>(null);
  const viewedWindow =
    timeDialog?.kind === "view" ? windows.find((item) => item.id === timeDialog.windowId) : null;
  const [announcement, setAnnouncement] = useTimedAnnouncement();
  const opener = useRef<HTMLButtonElement | null>(null);
  const savedId = useRef<string | undefined>(undefined);
  const activeCount = offerings.filter((offering) => offering.active).length;
  const open = (button: HTMLButtonElement, offering?: OfferingItem) => {
    opener.current = button;
    savedId.current = undefined;
    setAnnouncement(null);
    setEditor({ offering });
  };
  const openTime = (button: HTMLButtonElement, dialog: TimeDialog) => {
    opener.current = button;
    savedId.current = undefined;
    setAnnouncement(null);
    setTimeDialog(dialog);
  };
  return (
    <div className="flex flex-col gap-6">
      <Callout>
        Age ranges decide who can book. A child outside every range is told they are not eligible.
      </Callout>
      {announcement ? (
        <p role="status" aria-live="polite" className="text-sm text-success">
          {announcement}
        </p>
      ) : null}
      <section className="flex flex-col gap-3" aria-labelledby="offerings-list">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 id="offerings-list" className="text-sm font-semibold">
              Your trial classes
            </h3>
            <p className="text-xs text-muted-foreground">
              {offerings.length === 0
                ? "None yet"
                : `${formatCount(offerings.length, "class", "classes")} · ${activeCount} offered to families`}
            </p>
          </div>
          <Button type="button" onClick={(event) => open(event.currentTarget)}>
            Add a Trial Class
          </Button>
        </div>
        {offerings.length === 0 ? (
          <EmptyState title="No trial classes yet">
            Add what a family books — for example “Kids beginner trial”.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card px-4">
            {offerings.map((offering) => (
              <OfferingRow
                key={offering.id}
                offering={offering}
                windows={sortByWeek(windows.filter((item) => item.offeringId === offering.id))}
                onEdit={(button) => open(button, offering)}
                onAddTime={(button) => openTime(button, { kind: "add", offeringId: offering.id })}
                onOpenTime={(button, windowId) => openTime(button, { kind: "view", windowId })}
              />
            ))}
          </ul>
        )}
      </section>
      <Dialog
        open={editor !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setEditor(null);
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const saved = savedId.current
              ? document
                  .getElementById(`offering-${savedId.current}`)
                  ?.querySelector<HTMLButtonElement>("button[data-edit]")
              : null;
            (saved ?? opener.current)?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {editor?.offering ? `Edit “${editor.offering.name}”` : "Add a trial class"}
            </DialogTitle>
            <DialogDescription>
              {editor?.offering
                ? "Saved changes are used by your agent right away."
                : "New trial classes are offered to families as soon as they are added."}
            </DialogDescription>
          </DialogHeader>
          {editor ? (
            <OfferingForm
              offering={editor.offering}
              onCancel={() => setEditor(null)}
              onSuccess={(state) => {
                setAnnouncement(state.message);
                savedId.current = editor.offering?.id ?? state.values?.id;
                setEditor(null);
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <Dialog
        open={timeDialog !== null && (timeDialog.kind === "add" || !!viewedWindow)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setTimeDialog(null);
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current?.isConnected) opener.current.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{viewedWindow?.offeringName ?? "Add a class time"}</DialogTitle>
            <DialogDescription>
              {viewedWindow
                ? `Every ${DAY_NAMES[viewedWindow.dayOfWeek]} · ${formatTimeRange(viewedWindow.startMinute, viewedWindow.durationMinutes)} · ${timezoneLabel}`
                : "Choose the day and time this class meets each week."}
            </DialogDescription>
          </DialogHeader>
          {viewedWindow ? <WindowDetails item={viewedWindow} /> : null}
          {timeDialog?.kind === "add" ? (
            <WindowForm
              offerings={offerings.map(({ id, name, active }) => ({ id, name, active }))}
              initialDay={1}
              preferredOfferingId={timeDialog.offeringId}
              timezoneLabel={timezoneLabel}
              onCancel={() => setTimeDialog(null)}
              onSuccess={(state) => {
                setAnnouncement(state.message);
                setTimeDialog(null);
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OfferingRow({
  offering,
  windows,
  onEdit,
  onAddTime,
  onOpenTime,
}: {
  offering: OfferingItem;
  windows: ScheduleWindowItem[];
  onEdit: (button: HTMLButtonElement) => void;
  onAddTime: (button: HTMLButtonElement) => void;
  onOpenTime: (button: HTMLButtonElement, windowId: string) => void;
}) {
  const bookable = offering.active && offering.activeWindowCount > 0;
  return (
    <li id={`offering-${offering.id}`} className="flex flex-col gap-3 py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-medium text-pretty">{offering.name}</h4>
            {offering.active ? (
              <Badge tone="active">Offered</Badge>
            ) : (
              <Badge tone="muted">Not offered</Badge>
            )}
            <Badge>{formatAgeRange(offering.minimumAge, offering.maximumAge)}</Badge>
          </div>
          {offering.description ? (
            <p className="line-clamp-3 max-w-prose text-sm leading-relaxed text-pretty text-muted-foreground">
              {offering.description}
            </p>
          ) : null}
          {offering.attire ? (
            <p className="text-xs text-muted-foreground">What to wear: {offering.attire}</p>
          ) : null}
          <ClassTimes
            offering={offering}
            windows={windows}
            onAddTime={onAddTime}
            onOpenTime={onOpenTime}
          />
        </div>
        <div className="flex flex-wrap items-start gap-2 sm:shrink-0 sm:flex-nowrap sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-edit=""
            onClick={(event) => onEdit(event.currentTarget)}
          >
            Edit
          </Button>
          <ItemActionForm
            action={toggleOfferingAction}
            id={offering.id}
            extraFields={{ active: offering.active ? "false" : "true" }}
            label={offering.active ? "Stop Offering" : "Offer Again"}
            pendingLabel={offering.active ? "Turning off…" : "Turning on…"}
            className="sm:items-end"
            confirm={
              offering.active
                ? {
                    title: `Stop offering “${offering.name}”?`,
                    body: (
                      <>
                        Families will no longer be able to book it. Trials already booked are not
                        cancelled.
                      </>
                    ),
                    confirmLabel: "Stop Offering",
                  }
                : undefined
            }
          />
        </div>
      </div>
    </li>
  );
}

function OfferingForm({
  offering,
  onCancel,
  onSuccess,
}: {
  offering?: OfferingItem;
  onCancel: () => void;
  onSuccess: (state: SettingsFormState) => void;
}) {
  const { state, onSubmit, pending, control, dirty } = useSettingsForm({
    action: offering ? updateOfferingAction : createOfferingAction,
    schema: offeringSchema,
    initialValues: offering
      ? {
          id: offering.id,
          updatedAt: offering.updatedAt,
          name: offering.name,
          description: nullToEmpty(offering.description),
          minimumAge: nullToEmpty(offering.minimumAge),
          maximumAge: nullToEmpty(offering.maximumAge),
          attire: nullToEmpty(offering.attire),
          expectations: nullToEmpty(offering.expectations),
          waiverNotes: "",
        }
      : BLANK,
    onSuccess,
  });
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      <FieldGroup>
        {offering ? (
          <Callout>
            Bookings already made keep the class name, ages, and instructions from when they were
            booked. New bookings use these settings.
          </Callout>
        ) : null}
        <OfferingFields control={control} disabled={pending} />
      </FieldGroup>
      <SaveBar
        saveLabel={offering ? "Save Changes" : "Add Trial Class"}
        savingLabel={offering ? "Saving…" : "Adding…"}
        pending={pending}
        dirty={dirty}
        onCancel={onCancel}
        state={state}
        idleHint={
          offering
            ? "Saved changes are used by your agent right away."
            : "New trial classes are offered to families as soon as they are added."
        }
      />
    </form>
  );
}

function sortByWeek(items: ScheduleWindowItem[]): ScheduleWindowItem[] {
  const dayRank = (day: number) => WEEK_ORDER.indexOf(day as (typeof WEEK_ORDER)[number]);
  return [...items].sort(
    (a, b) => dayRank(a.dayOfWeek) - dayRank(b.dayOfWeek) || a.startMinute - b.startMinute,
  );
}

/** A class and its weekly times sit together, the way owners describe their timetable. */
function ClassTimes({
  offering,
  windows,
  onAddTime,
  onOpenTime,
}: {
  offering: OfferingItem;
  windows: ScheduleWindowItem[];
  onAddTime: (button: HTMLButtonElement) => void;
  onOpenTime: (button: HTMLButtonElement, windowId: string) => void;
}) {
  return (
    <div className="mt-1 flex flex-col gap-1.5">
      {offering.active && offering.activeWindowCount === 0 ? (
        <p className="text-xs text-pretty text-warning">
          Offered, but families cannot book it until it has a weekly time.
        </p>
      ) : !offering.active && windows.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Not offered, so these times are hidden from families.
        </p>
      ) : null}
      <ul aria-label={`Weekly times for ${offering.name}`} className="flex flex-wrap gap-1.5">
        {windows.map((item) => (
          <li key={item.id}>
            <Button
              type="button"
              variant={item.active ? "outline" : "ghost"}
              size="sm"
              onClick={(event) => onOpenTime(event.currentTarget, item.id)}
            >
              <span className="tabular-nums">
                {DAY_NAMES[item.dayOfWeek]?.slice(0, 3)} {formatMinutes(item.startMinute)}
              </span>
              <span className="sr-only">
                , {item.active ? formatCount(item.capacity, "spot") : "turned off"}
              </span>
            </Button>
          </li>
        ))}
        <li>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(event) => onAddTime(event.currentTarget)}
          >
            <Plus aria-hidden="true" />
            Add a class time
          </Button>
        </li>
      </ul>
    </div>
  );
}
