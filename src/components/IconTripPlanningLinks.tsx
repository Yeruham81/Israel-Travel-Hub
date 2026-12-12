import type { LinkProps } from "@tanstack/react-router";
import { CardTitleLink } from "@/components/CardTitleLink";
import type { LucideIcon } from "lucide-react";

export type IconTripPlanningLink = {
  title: string;
  description: string;
  to: LinkProps["to"];
  icon: LucideIcon;
};

/** Shared single-destination icon card with horizontal or vertical layout. */
export function IconTripPlanningCard({
  item,
  appearance = "horizontal",
}: {
  item: IconTripPlanningLink;
  appearance?: "horizontal" | "vertical";
}) {
  const Icon = item.icon;
  if (appearance === "vertical") {
    return (
      <div
        className="stretched-card group flex h-full flex-col gap-2 rounded-xl border bg-card p-3.5 transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-secondary/50 hover:shadow-md sm:p-4"
        data-stretched-card=""
      >
        <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden />
        <CardTitleLink
          to={item.to}
          className="text-sm font-semibold leading-snug text-foreground group-hover:text-primary sm:text-base"
        >
          {item.title}
        </CardTitleLink>
        <span className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {item.description}
        </span>
      </div>
    );
  }
  return (
    <div
      className="stretched-card group flex h-full items-start gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-secondary/20"
      data-stretched-card=""
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <span className="min-w-0">
        <CardTitleLink
          to={item.to}
          className="block text-sm font-semibold text-foreground group-hover:text-primary"
        >
          {item.title}
        </CardTitleLink>
        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
          {item.description}
        </span>
      </span>
    </div>
  );
}

/** Shared compact, icon-led trip-planning cards for hubs and travel guides. */
export function IconTripPlanningLinks({
  title,
  items,
  id = "trip-planning",
  className = "mt-9",
}: {
  title: string;
  items: readonly IconTripPlanningLink[];
  id?: string;
  className?: string;
}) {
  const headingId = `${id}-h`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={className}
      data-testid="icon-trip-planning-links"
    >
      <h2 id={headingId} className="text-2xl font-semibold">
        {title}
      </h2>
      <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {items.map((item) => (
          <li key={String(item.to)}>
            <IconTripPlanningCard item={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}
