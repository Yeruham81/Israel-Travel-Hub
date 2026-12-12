import type { ReactNode } from "react";
import type { LinkProps } from "@tanstack/react-router";
import { CardTitleLink } from "@/components/CardTitleLink";

const appearances = {
  explore: {
    frame:
      "h-full gap-3 p-3 hover:border-primary/50 hover:bg-secondary/20 sm:flex-row sm:items-center",
    body: "min-w-0",
    title: "block text-sm font-semibold leading-snug text-foreground group-hover:text-primary",
    description: "mt-1 line-clamp-2 block text-xs leading-relaxed text-muted-foreground",
    strong: false,
  },
  itineraryDuration: {
    frame: "hover:bg-secondary/30",
    body: "p-4",
    title: "block font-semibold text-primary underline-offset-2 group-hover:underline",
    description: "mt-1.5 block text-xs leading-relaxed text-muted-foreground",
    strong: false,
  },
  itineraryRelated: {
    frame:
      "h-full hover:-translate-y-0.5 hover:border-primary hover:bg-secondary/30 hover:shadow-md",
    body: "p-3.5 sm:p-4",
    title: "text-sm font-bold leading-snug text-foreground group-hover:text-primary sm:text-base",
    description: "mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm",
    strong: false,
  },
  tipsBase: {
    frame: "h-full duration-200 hover:border-primary/60 hover:bg-secondary/40 hover:shadow-md",
    body: "p-4",
    title: "text-lg group-hover:text-primary",
    description: "mt-2 text-sm leading-relaxed text-muted-foreground",
    strong: true,
  },
  tipsRelated: {
    frame: "h-full",
    body: "p-4",
    title: "font-bold group-hover:text-primary",
    description: "mt-2 text-sm leading-relaxed text-muted-foreground",
    strong: false,
  },
  taxiDestination: {
    frame: "h-full hover:border-primary",
    body: "p-3 sm:p-4",
    title:
      "text-sm font-semibold leading-snug text-foreground group-hover:text-primary sm:text-base",
    description: "mt-2 line-clamp-2 text-xs leading-snug text-muted-foreground",
    strong: false,
  },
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
  as: Container = "div",
  subtitle,
}: {
  to: LinkProps["to"];
  title: string;
  description: string;
  children: ReactNode;
  appearance?: keyof typeof appearances;
  as?: "div" | "article";
  subtitle?: string;
}) {
  const style = appearances[appearance];
  const Body = appearance === "tipsRelated" ? "div" : "span";
  const transition =
    appearance === "tipsBase" || appearance === "itineraryRelated"
      ? "transition-all"
      : "transition-colors";
  return (
    <Container
      className={`stretched-card editorial-card-link group flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card ${transition} ${style.frame}`}
      data-stretched-card=""
    >
      {children}
      <Body className={`flex flex-1 flex-col ${style.body}`}>
        {appearance === "tipsRelated" ? (
          <h3 className={style.title}>
            <CardTitleLink to={to}>{title}</CardTitleLink>
          </h3>
        ) : style.strong ? (
          <strong className={style.title}>
            <CardTitleLink to={to}>{title}</CardTitleLink>
          </strong>
        ) : (
          <CardTitleLink to={to} className={style.title}>
            {title}
          </CardTitleLink>
        )}
        {subtitle && <span className="mt-1 text-xs font-medium text-primary">{subtitle}</span>}
        <span className={style.description}>{description}</span>
      </Body>
    </Container>
  );
}
