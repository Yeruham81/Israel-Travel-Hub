import assert from "node:assert/strict";
import test from "node:test";
import { createSchemaIdentityAudit } from "./schema-identity-audit.mjs";

const origin = "https://example.com";
const paths = new Set(["/", "/about/", "/place/"]);
const orgId = origin + "/#organization";
const personId = origin + "/about/#person";
const placeId = origin + "/place/#place";

test("permits compatible partial entities and resolves references after traversal", () => {
  const audit = createSchemaIdentityAudit(origin, paths);
  audit.visit({ "@id": orgId }, "/about/");
  audit.visit({ "@type": "Organization", "@id": orgId, name: "Business" }, "/about/");
  audit.visit({ "@type": "Organization", "@id": orgId, name: "Business", logo: "logo.webp" }, "/");
  audit.visit({ "@type": "Organization", "@id": orgId, name: "Business" }, "/place/");
  assert.deepEqual(audit.finish(), []);
  assert.equal(audit.entityCount(), 1);
  assert.equal(audit.referenceCount(), 1);
});

test("detects contradictions in shared properties, including nested properties", () => {
  const audit = createSchemaIdentityAudit(origin, paths);
  audit.visit(
    {
      "@id": personId,
      "@type": "Person",
      image: "first.webp",
      worksFor: { "@id": orgId, name: "First" },
    },
    "/",
  );
  audit.visit(
    {
      "@id": personId,
      "@type": "Person",
      image: "second.webp",
      worksFor: { "@id": orgId, name: "Second" },
    },
    "/about/",
  );
  const issues = audit.finish();
  assert.equal(issues.length, 2);
  assert(issues.some((issue) => issue.includes("field image")));
  assert(issues.some((issue) => issue.includes("field worksFor.name")));
});

test("detects unresolved local identifiers but does not claim authority over external IDs", () => {
  const audit = createSchemaIdentityAudit(origin, paths);
  audit.visit({ "@id": placeId }, "/");
  audit.visit({ "@id": "https://external.example/#place" }, "/");
  assert.deepEqual(audit.finish(), ["/: unresolved local @id " + placeId]);
});

test("treats reordered types and profile links as equivalent", () => {
  const audit = createSchemaIdentityAudit(origin, paths);
  const fields = { "@id": placeId, name: "Place" };
  audit.visit(
    {
      ...fields,
      "@type": ["TouristAttraction", "TouristDestination"],
      sameAs: ["https://a.example", "https://b.example"],
    },
    "/",
  );
  audit.visit(
    {
      ...fields,
      "@type": ["TouristDestination", "TouristAttraction"],
      sameAs: ["https://b.example", "https://a.example"],
    },
    "/place/",
  );
  assert.deepEqual(audit.finish(), []);
});

test("reports invalid IDs and IDs pointing outside the local sitemap", () => {
  const audit = createSchemaIdentityAudit(origin, paths);
  audit.visit({ "@id": "not a URL" }, "/");
  audit.visit({ "@id": origin + "/missing/#place", "@type": "Place" }, "/");
  assert.equal(audit.finish().length, 2);
});
