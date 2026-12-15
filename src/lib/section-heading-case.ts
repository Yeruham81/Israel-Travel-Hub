// Exact reviewed H2 labels. Apply only at the Section H2 rendering boundary.
const reviewedSectionHeadings = new Map<string, string>([
  ["Guided tours and private visits", "Guided Tours and Private Visits"],
  ["Before you book", "Before You Book"],
  ["How to plan your visit", "How to Plan Your Visit"],
  ["Nearby sights & local character", "Nearby Sights & Local Character"],
  ["Confirm before paying", "Confirm Before Paying"],
]);

export function sectionHeadingText(value: string): string {
  return reviewedSectionHeadings.get(value) ?? value;
}
