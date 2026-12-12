import type { ReactNode } from "react";
import type { LinkProps } from "@tanstack/react-router";
import { CardTitleLink } from "@/components/CardTitleLink";

const appearances = {
  compact: {
    frame: "h-full hover:border-primary hover:shadow-sm",
    body: "p-3.5",
    title: "text-base font-semibold leading-snug text-foreground group-hover:text-primary",
    description: "mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground",
    strong: false,
  },
  city: {
    frame: "hover:border-primary/50",
    body: "p-3 sm:p-4",
    title: "text-sm leading-snug group-hover:text-primary sm:text-base",
    description: "mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm",
    strong: true,
  },
  citySoft: {
    frame: "hover:border-primary/50 hover:bg-secondary/20",
    body: "p-3 sm:p-4",
    title: "text-sm leading-snug group-hover:text-primary sm:text-base",
    description: "mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm",
    strong: true,
  },
  senior: {
    frame: "hover:border-primary/50 hover:bg-secondary/20",
    body: "p-3 sm:p-4",
    title: "text-base leading-snug group-hover:text-primary",
    description: "mt-2 text-sm leading-relaxed text-muted-foreground",
    strong: true,
  },
  followUp: {
    frame: "h-full hover:border-primary",
    body: "p-4",
    title: "text-base font-bold leading-snug text-foreground group-hover:text-primary",
    description: "mt-2 flex-1 text-sm leading-relaxed text-muted-foreground",
    strong: false,
  },
  seasonal: {
    frame: "h-full hover:border-primary/50 hover:bg-secondary/20",
    body: "p-3 sm:p-4",
    title: "text-sm leading-snug group-hover:text-primary sm:text-base",
    description: "mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm",
    strong: true,
  },
  pilgrimage: {
    frame: "hover:border-primary/40 hover:bg-secondary/20",
    body: "p-3 sm:p-4",
    title: "text-sm leading-snug sm:text-base",
    description: "mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm",
    strong: true,
  },
  standard: {
    frame: "h-full hover:border-primary/40 hover:bg-secondary/20",
    body: "p-4",
    title: "text-base",
    description: "mt-2 text-sm leading-relaxed text-muted-foreground",
    strong: true,
  },
  standardPlain: {
    frame: "h-full hover:border-primary/40 hover:bg-secondary/20",
    body: "p-4",
    title: "",
    description: "mt-2 text-sm text-muted-foreground",
    strong: true,
  },
  museum: {
    frame: "h-full hover:border-primary/50 hover:bg-secondary/30 hover:shadow-sm",
    body: "p-4",
    title: "text-base",
    description: "mt-2 text-sm leading-relaxed text-muted-foreground",
    strong: true,
  },
  holiday: {
    frame: "h-full hover:border-primary/40 hover:bg-secondary/20",
    body: "p-3 sm:p-4",
    title: "text-sm leading-snug sm:text-base",
    description: "mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm",
    strong: true,
  },
  journey: {
    frame: "h-full hover:border-primary/60 hover:bg-secondary/20 hover:shadow-sm",
    body: "p-3 sm:p-4",
    title:
      "text-sm font-semibold leading-snug text-foreground group-hover:text-primary sm:text-base",
    description: "mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm",
    strong: false,
  },
} as const;

/** Shared editorial photo card; keep each guide family's existing visual treatment. */
export function RelatedPhotoCard({
  to,
  title,
  description,
  children,
  appearance = "compact",
}: {
  to: LinkProps["to"];
  title: string;
  description: string;
  children: ReactNode;
  appearance?: keyof typeof appearances;
}) {
  const style = appearances[appearance];
  return (
    <div
      className={`stretched-card editorial-card-link group flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-colors ${style.frame}`}
      data-stretched-card=""
    >
      {children}
      <span className={`flex flex-1 flex-col ${style.body}`}>
        {style.strong ? (
          <strong className={style.title}>
            <CardTitleLink to={to}>{title}</CardTitleLink>
          </strong>
        ) : (
          <CardTitleLink to={to} className={style.title}>
            {title}
          </CardTitleLink>
        )}
        <span className={style.description}>{description}</span>
      </span>
    </div>
  );
}
