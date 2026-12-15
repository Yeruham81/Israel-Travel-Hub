import { cloneElement, isValidElement, type ComponentProps, type ReactNode } from "react";
import { EditorialDataText } from "@/components/EditorialDataText";
import { EditorialPageText } from "@/components/EditorialPageText";
import { sectionHeadingText } from "@/lib/section-heading-case";

type InlineProps = Pick<ComponentProps<"h2">, "children" | "hidden" | "aria-hidden" | "className">;

function excluded(props: InlineProps) {
  return (
    props.hidden ||
    props["aria-hidden"] === true ||
    props["aria-hidden"] === "true" ||
    /(?:^|\s)sr-only(?:\s|$)/.test(props.className ?? "")
  );
}

function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plainText).join("");
  if (isValidElement<InlineProps>(node) && !excluded(node.props) && node.type !== "svg") {
    return plainText(node.props.children);
  }
  return "";
}

function recaseChildren(node: ReactNode, target: string, offset: { value: number }): ReactNode {
  if (typeof node === "string" || typeof node === "number") {
    const text = target.slice(offset.value, offset.value + String(node).length);
    offset.value += String(node).length;
    return typeof node === "number" ? node : text;
  }
  if (Array.isArray(node)) return node.map((child) => recaseChildren(child, target, offset));
  if (isValidElement<InlineProps>(node) && !excluded(node.props) && node.type !== "svg") {
    if (node.props.children === undefined) return node;
    return cloneElement(node, {}, recaseChildren(node.props.children, target, offset));
  }
  return node;
}

function applyHeadingCase(children: ReactNode): ReactNode {
  // These editorial components resolve page-specific overrides before recasing.
  if (isValidElement<ComponentProps<typeof EditorialDataText>>(children)) {
    if (children.type === EditorialDataText) {
      return cloneElement(children, { sectionHeading: true });
    }
  }
  if (isValidElement<ComponentProps<typeof EditorialPageText>>(children)) {
    if (children.type === EditorialPageText) {
      return cloneElement(children, { sectionHeading: true });
    }
  }
  const source = plainText(children);
  const target = sectionHeadingText(source);
  if (target === source || target.length !== source.length) return children;
  return recaseChildren(children, target, { value: 0 });
}

/** Render the identical intrinsic H2; only its reviewed text children may change. */
export function HeadingCaseH2({ children, ...props }: ComponentProps<"h2">) {
  return <h2 {...props}>{excluded(props) ? children : applyHeadingCase(children)}</h2>;
}
