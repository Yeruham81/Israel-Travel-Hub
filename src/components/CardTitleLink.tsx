import type { ReactNode } from "react";
import type { LinkProps } from "@tanstack/react-router";
import { SiteLink } from "@/components/SiteLink";

/** Use within a positioned data-stretched-card body with a single destination. */
export function CardTitleLink({
  to,
  className,
  children,
}: {
  to: LinkProps["to"];
  className?: string;
  children: ReactNode;
}) {
  return (
    <SiteLink
      to={to}
      className={className ? "stretched-card-link " + className : "stretched-card-link"}
      data-card-title-link=""
      data-editorial-card-title=""
    >
      {children}
    </SiteLink>
  );
}
