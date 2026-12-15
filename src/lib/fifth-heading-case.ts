// Exact H5 replacements from the public sitemap inventory. Unknown labels stay unchanged.
const reviewedHeadings = new Map<string, string>([
  ["Take a regional day trip", "Take a Regional Day Trip"],
  ["Choose nature", "Choose Nature"],
  ["Prefer heritage or a slower day?", "Prefer Heritage or a Slower Day?"],
  ["Four-base option: stay in Haifa", "Four-Base Option: Stay in Haifa"],
  ["Three-base option: continue to Tel Aviv", "Three-Base Option: Continue to Tel Aviv"],
  ["Already staying in Tel Aviv?", "Already Staying in Tel Aviv?"],
  ["A full sightseeing day", "A Full Sightseeing Day"],
  ["Flying home on Day 10?", "Flying Home on Day 10?"],
  [
    "Full coastal excursion · flight on Day 6 or later",
    "Full Coastal Excursion · Flight on Day 6 or Later",
  ],
  ["Explore the heritage sites", "Explore the Heritage Sites"],
  ["Prefer nature?", "Prefer Nature?"],
  ["Travelling by car or with a driver?", "Travelling by Car or with a Driver?"],
  ["Using trains and buses?", "Using Trains and Buses?"],
  ["A full day in Tel Aviv", "A Full Day in Tel Aviv"],
  ["Flying home on Day 7?", "Flying Home on Day 7?"],
]);

export function fifthHeadingText(value: string): string {
  return reviewedHeadings.get(value) ?? value;
}
