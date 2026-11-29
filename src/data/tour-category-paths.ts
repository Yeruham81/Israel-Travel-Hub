export const tourCategoryPaths = {
  jerusalem: "/tours/jerusalem/",
  "tel-aviv-jaffa": "/tours/tel-aviv-jaffa/",
  "masada-dead-sea": "/tours/masada-dead-sea/",
  "bethlehem-jericho": "/tours/bethlehem-jericho-jordan-river/",
  "nazareth-galilee": "/tours/nazareth-sea-of-galilee/",
  "northern-coast": "/tours/caesarea-haifa-acre/",
  "negev-ramon": "/tours/negev-desert-ramon-crater/",
  "golan-heights": "/tours/golan-heights/",
  "food-markets": "/tours/food-market-tours/",
  "eilat-red-sea": "/tours/eilat-red-sea/",
} as const;
export type TourCategoryId = keyof typeof tourCategoryPaths;
