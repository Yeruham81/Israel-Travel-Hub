// Visible editorial headings, card titles, group headings and eyebrows only.
const minorWords = new Set([
  "a",
  "an",
  "the",
  "and",
  "but",
  "or",
  "nor",
  "for",
  "as",
  "at",
  "by",
  "from",
  "in",
  "into",
  "of",
  "on",
  "onto",
  "per",
  "to",
  "via",
  "vs",
  "with",
]);

/** Capitalize significant words, preserving spelling, punctuation and intentional mixed case. */
export function pageTitleCase(title: string): string;
export function pageTitleCase<T>(title: T): T | string;
export function pageTitleCase<T>(title: T): T | string {
  if (typeof title !== "string") return title;
  const words = [...title.matchAll(/[\p{L}\p{N}]+(?:[’'][\p{L}\p{N}]+)*/gu)];
  return title.replace(/[\p{L}\p{N}]+(?:[’'][\p{L}\p{N}]+)*/gu, (word: string, offset: number) => {
    const index = words.findIndex((match) => match.index === offset);
    const lower = word.toLocaleLowerCase("en");
    const previous = words[index - 1];
    const separator = previous ? title.slice(previous.index! + previous[0].length, offset) : "";
    const boundary = index === 0 || index === words.length - 1 || /[:!?–—]/.test(separator);
    // Keep acronyms and names with meaningful internal capitals, e.g. eSIM and iPhone.
    if (word === "I" || /[A-Z]/.test(word.slice(1))) return word;
    if (!boundary && minorWords.has(lower)) return lower;
    return word.charAt(0).toLocaleUpperCase("en") + word.slice(1);
  });
}
