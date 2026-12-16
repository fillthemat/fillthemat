export function PageHeader({
  eyebrow,
  title,
  titleId,
  description,
  actions,
}: {
  /** Where the page sits, such as "Settings · Classes". */
  eyebrow?: string;
  title: string;
  titleId?: string;
  /** One sentence on what the page is for. */
  description?: string;
  /** Page-level buttons, aligned right on wide screens. */
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow ? (
          <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1
          id={titleId}
          className="text-page-title leading-tight font-extrabold tracking-tight md:text-[2rem]"
        >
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
