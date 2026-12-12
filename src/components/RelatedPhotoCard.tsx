import type { ReactNode } from "react";
import type { LinkProps } from "@tanstack/react-router";
import { CardTitleLink } from "@/components/CardTitleLink";

/** Shared compact editorial photo card for tour and cruise-port recommendations. */
export function RelatedPhotoCard({
  to,
  title,
  description,
  children,
}: {
  to: LinkProps["to"];
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div
      className="stretched-card editorial-card-link group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary hover:shadow-sm"
      data-stretched-card=""
    >
      {children}
      <span className="flex flex-1 flex-col p-3.5">
        <CardTitleLink
          to={to}
          className="text-base font-semibold leading-snug text-foreground group-hover:text-primary"
        >
          {title}
        </CardTitleLink>
        <span className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {description}
        </span>
      </span>
    </div>
  );
}
