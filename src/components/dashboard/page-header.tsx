export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  /** One sentence on what the page is for. */
  description?: string;
  /** Page-level buttons, aligned right on wide screens. */
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-page-title leading-tight font-semibold tracking-tight md:text-2xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm text-pretty text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
