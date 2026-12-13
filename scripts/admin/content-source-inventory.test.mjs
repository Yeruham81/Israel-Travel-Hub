import test from "node:test";
import assert from "node:assert/strict";
import { buildContentSourceInventory } from "./content-source-inventory.mjs";
import { collectSitemapPaths } from "../generate-sitemap.mjs";

test("canonical pages have source mappings with consistent reverse references", async () => {
  const inventory = await buildContentSourceInventory();
  assert.deepEqual(
    inventory.pages.map((page) => page.path),
    await collectSitemapPaths(),
  );
  assert.ok(inventory.pages.length >= 125);
  for (const page of inventory.pages) {
    assert.match(page.route, /^src\/routes\/.+\.tsx$/);
    assert.ok(page.files.includes(page.route));
    for (const file of page.files) {
      assert.ok(inventory.files[file].pages.includes(page.path));
      assert.equal(inventory.files[file].shared, inventory.files[file].pages.length > 1);
    }
  }
  const page = (url) => inventory.pages.find((entry) => entry.path === url);
  assert.equal(page("/").route, "src/routes/index.tsx");
  assert.ok(
    page("/accommodation/eilat/family/").files.includes("src/data/eilatCategoryGuides.ts"),
  );
  assert.ok(
    page("/travel-blog/ben-gurion-airport-to-jerusalem/").files.includes(
      "src/components/AirportJourneyPage.tsx",
    ),
  );
  assert.ok(
    page("/attractions/masada/").files.includes("src/data/masadaSite.ts"),
  );
  assert.ok(inventory.files["src/components/AirportJourneyPage.tsx"].shared);
  assert.ok(!inventory.pages.some((entry) => entry.path.startsWith("/api/")));
  assert.ok(!inventory.files["src/routes/__root.tsx"]);
});
