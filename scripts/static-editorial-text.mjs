import assert from "node:assert/strict";

// Only explicitly tagged human-readable copy is insensitive to capitalization.
// Paths, IDs, product codes, filenames and markup remain exact HTML fragments.
export const prose = (text) => ({ text });

export function sameText(actual, expected) {
  return actual.toLowerCase() === expected.toLowerCase();
}

export function hasText(html, expected) {
  return html.toLowerCase().includes(expected.toLowerCase());
}

export function assertRequired(html, fragments, prefix) {
  for (const fragment of fragments) {
    const expected = typeof fragment === "string" ? fragment : fragment.text;
    assert(
      typeof fragment === "string" ? html.includes(expected) : hasText(html, expected),
      prefix + expected,
    );
  }
}
