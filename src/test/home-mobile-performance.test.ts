import { readRouteSource } from "@/test-utils/read-route-source";
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { services, homeGuideCards } from "@/routes/index";
import { eilatSite } from "@/data/eilatSite";
import { caesareaSite } from "@/data/caesareaSite";
import { guideHeroPhotoForPath } from "@/lib/guide-hero-photos";
import { homeCardSrcSet } from "@/lib/home-card-variants";
import { attractionSrcSet } from "@/lib/attraction-variants";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");
const bytes = (p: string) => statSync(resolve(process.cwd(), p)).size;

describe("home mobile performance optimizations", () => {
  it("uses self-hosted fonts without blocking Google Fonts CSS or external preconnects", () => {
    const root = read("src/routes/__root.tsx");
    const css = read("src/styles.css");
    expect(root).not.toContain("fonts.googleapis.com");
    expect(root).not.toContain("fonts.gstatic.com");
    expect(root).toMatch(/rel:\s*"preload",\s*href:\s*siteSansUrl\b/);
    expect(root).toMatch(/rel:\s*"preload",\s*href:\s*siteSerifUrl\b/);
    for (const filename of [
      "instrument-sans-latin-wght-normal.woff2",
      "newsreader-latin-400.woff2",
      "newsreader-latin-600.woff2",
    ]) {
      expect(bytes(`src/assets/fonts/${filename}`)).toBeGreaterThan(5000);
      expect(css).toContain(`./assets/fonts/${filename}`);
      expect(css).not.toContain(`url("/fonts/${filename}")`);
    }
    expect(css.match(/@font-face\s*\{/g)).toHaveLength(3);
    expect(css).not.toContain("newsreader-latin-400-italic.woff2");
    expect(existsSync("src/assets/fonts/newsreader-latin-400-italic.woff2")).toBe(false);
    expect(existsSync("public/fonts/newsreader-latin-400-italic.woff2")).toBe(false);
    const layout = read("src/components/Layout.tsx");
    const wordmark = layout.slice(
      layout.indexOf("export function Wordmark()"),
      layout.indexOf("function SidebarLink("),
    );
    expect(wordmark).toContain("Israel Taxi");
    expect(wordmark).toContain("&amp;");
    expect(wordmark).not.toMatch(/\bitalic\b/);
    expect(css).toMatch(/font-display:\s*optional/);
    expect(root).toMatch(/rel:\s*"preload",\s*href:\s*siteSerifSemiboldUrl\b/);
    expect(bytes("public/fonts/LICENSE-instrument-sans.txt")).toBeGreaterThan(100);
    expect(bytes("public/fonts/LICENSE-newsreader.txt")).toBeGreaterThan(100);
  });

  it("keeps compact home cards lazy-loaded with the destination hero and thumbnail fallback", () => {
    const homepage = read("src/routes/index.tsx");
    const compact = homepage.slice(
      homepage.indexOf("function CompactCard("),
      homepage.indexOf("function AirportTransferCard("),
    );
    expect(compact).toContain(
      "guideHeroPhotoForPath(String(c.to))?.src ?? c.img.thumb ?? c.img.src",
    );
    expect(compact).toMatch(/loading="lazy"\s+decoding="async"/);
    expect(compact).toMatch(/width=\{224\}\s+height=\{160\}/);
    expect(homepage).toContain("<CompactCard key={c.label} c={c} />");
    const photo = homepage.slice(
      homepage.indexOf("function PhotoCard("),
      homepage.indexOf("function CompactCard("),
    );
    expect(photo).toContain("guideHeroPhotoForPath(String(c.to))?.src ?? c.img.src");
    expect(photo).toMatch(/loading="lazy"\s+decoding="async"/);
  });

  it("uses optimized and clearly labeled AI destination illustrations only in the accommodation gallery", () => {
    const home = read("src/routes/index.tsx");
    const section = home.slice(
      home.indexOf("export const accommodationDestinationCards"),
      home.indexOf("export const services"),
    );
    for (const place of ["jerusalem", "tel-aviv-jaffa", "tiberias-galilee", "dead-sea", "haifa"]) {
      for (const suffix of ["", "-tile"]) {
        const relativePath = `public/images/home/accommodation-${place}-ai${suffix}.webp`;
        expect(bytes(relativePath), relativePath).toBeGreaterThan(5000);
        expect(bytes(relativePath), relativePath).toBeLessThan(110000);
        expect(section, relativePath).toContain(
          `/images/home/accommodation-${place}-ai${suffix}.webp`,
        );
      }
    }
    expect(section.match(/AI-generated illustration/g)).toHaveLength(5);
    expect(home).not.toContain("Destination illustrations generated with AI; not photographs");
    expect(read("src/components/Layout.tsx")).toContain(
      "Some images on this website were generated using artificial intelligence.",
    );
    expect(home).not.toMatch(/media="\(min-width: 1280px\)"\s+srcSet=\{c\.img\.thumb\}/);
    expect(home).toContain("xl:aspect-[4/3]");
    expect(home).toContain("aspect-[8/5]");
    expect(home).not.toContain("xl:aspect-[4/5]");
  });

  it("provides a head preload for the exact LCP image variant, not every slide", () => {
    const page = readRouteSource("src/routes/index.tsx");
    for (const key of ["lcpHeroMobile", "lcpHeroMedium", "lcpHeroLarge"]) {
      expect(page).toContain(`href: ${key}`);
    }
    expect(page).toContain('media: "(max-width: 767px)"');
    expect(page).toContain('media: "(min-width: 768px) and (max-width: 1800px)"');
    expect(page).toContain('media: "(min-width: 1801px)"');
    expect(page).toContain('fetchPriority: "high"');
    expect(page.match(/rel:\s*"preload",\s*as:\s*"image"/g)).toHaveLength(3);
  });

  it("skips expensive offscreen paint on phones but does not hide SEO content", () => {
    const page = read("src/routes/index.tsx");
    const css = read("src/styles.css");
    expect(page).toContain('className="home-offscreen');
    expect(page).toContain("<TripadvisorReviewsSection />");
    expect(page).toContain("<PersonalTestimonialsSection />");
    expect(page).toContain(
      "<HomeContactForm showPortrait={false} showTripadvisorReviews={false} />",
    );
    expect(read("src/components/HomeContactForm.tsx")).toContain("showPortrait = true");
    // The first transfer/service section remains on the normal rendering path.
    expect(page).toContain("className={`scroll-mt-6 rounded-2xl border p-5 md:p-8");
    expect(css).toContain("content-visibility: auto;");
    expect(css).toContain("contain-intrinsic-size: auto 850px;");
    expect(css).toContain("@media (max-width: 767px)");
  });

  it("defers second hero image until after initial render", () => {
    const carousel = read("src/components/HeroCarousel.tsx");
    expect(carousel).toContain("index === 0 ? 4800 : 350");
    expect(carousel).toContain('fetchPriority={i === 0 ? "high" : "auto"}');
    expect(carousel).toContain("prefers-reduced-motion: reduce");
  });

  it("uses right-sized first hero on mobile and standard desktop viewports", () => {
    const slides = read("src/components/HomeHero.tsx");
    const carousel = read("src/components/HeroCarousel.tsx");
    expect(slides).toContain("hero-jerusalem-medium.webp");
    expect(slides).toContain("hero-jerusalem-psi-mobile.webp");
    expect(slides).toContain("hero-jerusalem-large.webp");
    // Full-resolution original crops, not enlarged small derivatives.
    const optimizedSlugs = [
      "haifa-gardens",
      "masada-dead-sea",
      "caesarea-coast",
      "jerusalem-jaffa-gate",
      "dead-sea-salt",
      "eilat-mountains",
      "jaffa-port",
      "ramon-crater",
      "tel-aviv-sarona",
    ];
    for (const slug of optimizedSlugs) {
      for (const [variant, budget] of [
        ["large", 480000],
        ["medium", 300000],
        ["mobile", 150000],
      ] as const) {
        const file =
          variant === "mobile" &&
          ["jaffa-port", "tel-aviv-sarona", "jerusalem-jaffa-gate"].includes(slug)
            ? `hero-refresh-${slug}-v5-mobile.webp`
            : `hero-refresh-${slug}-v4-${variant}.webp`;
        expect(slides).toContain(file);
        expect(bytes(`src/assets/home/${file}`)).toBeLessThanOrEqual(budget);
      }
    }
    expect(slides).toContain("hero-refresh-tel-aviv-coastline-v3-mobile.webp");
    expect(bytes("src/assets/home/hero-refresh-tel-aviv-coastline-v3-mobile.webp")).toBeLessThan(
      145000,
    );
    expect(slides).toContain("highDensity: true");
    expect(carousel).toContain(
      's.highDensity ? s.srcMedium + " 1x, " + s.src + " 2x" : s.srcMedium',
    );
    expect(slides).toContain('pos: "center 68%"');
    expect(carousel).toContain('media="(max-width: 767px)"');
    for (const place of ["jerusalem", "haifa", "tel-aviv", "masada", "caesarea", "galilee"]) {
      const full = bytes(`src/assets/home/hero-${place}-sm.webp`);
      const smaller = bytes(`src/assets/home/hero-${place}-sm-optimized.webp`);
      expect(smaller, place).toBeLessThan(full);
    }
    expect(carousel).toContain('media="(max-width: 1800px)"');
    expect(carousel).toContain('fetchPriority={i === 0 ? "high" : "auto"}');
    for (const place of ["jerusalem", "haifa", "tel-aviv", "masada", "caesarea", "galilee"]) {
      const original = bytes(`src/assets/home/hero-${place}.webp`);
      const medium = bytes(`src/assets/home/hero-${place}-medium.webp`);
      expect(medium, place).toBeLessThan(original);
    }
    expect(bytes("src/assets/home/hero-jerusalem-medium.webp")).toBeLessThan(250000);
  });

  it("uses resized hero-adjacent service images and destination tiles", () => {
    const home = read("src/routes/index.tsx");
    for (const name of ["guided-tour", "cruise-port"]) {
      const base = `src/assets/home/${name}`;
      expect(bytes(`${base}-feature.webp`)).toBeLessThan(bytes(`${base}.webp`));
      expect(home).toContain(`${name}-feature.webp`);
    }
    expect(home).toContain(
      'import benGurionApronPhoto from "@/assets/airport-transfers/airport.webp"',
    );
    expect(home).toMatch(
      /feature:\s*\{\s*src:\s*benGurionApronPhoto,\s*mobile:\s*benGurionApronPhotoMobile,\s*alt:/,
    );
    expect(home).not.toMatch(
      /feature:\s*\{\s*src:\s*"\/images\/travel-blog\/taxi-in-tel-aviv\.webp"/,
    );
    expect(bytes("src/assets/airport-transfers/airport.webp")).toBeGreaterThan(10000);
    expect(bytes("public/images/home/uber-in-israel-phone-question.webp")).toBeGreaterThan(10000);
    expect(bytes("public/images/home/uber-in-israel-phone-question.webp")).toBeLessThan(30000);
    expect(home).toMatch(
      /first:\s*guideDirectory\.filter\(\s*\(guide\)\s*=>\s*\["uber",\s*"esim",\s*"arrival"\]\.includes\(guide\.id\),?\s*\)/,
    );
    expect(home).not.toContain("hotel-room-feature.webp");
    expect(home).not.toContain("/images/guides/taxi-in-tel-aviv.webp");
    expect(home).not.toContain("airport-pickup");
    const gallery = home.slice(
      home.indexOf("export const accommodationDestinationCards"),
      home.indexOf("export const services"),
    );
    for (const place of ["jerusalem", "tel-aviv-jaffa", "tiberias-galilee", "dead-sea", "haifa"]) {
      const base = `public/images/home/accommodation-${place}-ai`;
      expect(bytes(`${base}-tile.webp`)).toBeLessThan(bytes(`${base}.webp`));
      expect(bytes(`${base}-tile.webp`)).toBeLessThan(40000);
      expect(gallery).toMatch(
        new RegExp(
          String.raw`src:\s*"/images/home/accommodation-${place}-ai\.webp",\s*thumb:\s*"/images/home/accommodation-${place}-ai-tile\.webp"`,
        ),
      );
    }
    expect(home).toContain("cards: accommodationDestinationCards");
    expect(home).toContain("<PhotoCard c={card} />");
    expect(home).toContain("guideHeroPhotoForPath(String(c.to))?.src ?? c.img.src");
    expect(home).not.toContain("c.img.tile ?? c.img.src");
    expect(home).toContain("xl:aspect-[4/3]");
    expect(home).toContain("aspect-[8/5]");
    expect(home).toContain("min-[480px]:grid-cols-2 lg:grid-cols-3");
  });

  it("keeps homepage service images and cards within the mobile grid even if an image fails", () => {
    const home = read("src/routes/index.tsx");
    expect(
      home.match(/grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 lg:items-stretch/g),
    ).toHaveLength(1);
    expect(home.match(/grid min-w-0 grid-cols-1 content-start gap-3/g)).toHaveLength(1);
    expect(home.split("aspect-[16/10] h-full min-h-64 w-full min-w-0")).toHaveLength(2);
    expect(home).toContain('<li className="min-w-0">');
    expect(home).toContain("grid w-full min-w-0 grid-cols-[96px_minmax(0,1fr)]");
    expect(home).toContain(
      'aria-label={s.id === "tours" ? "Tour destinations" : "Featured attractions"}',
    );
    expect(home).toContain('aria-label="Airport transfer destinations"');
    expect(home).toContain("lg:min-h-[280px] lg:grid-cols-2 lg:items-stretch");
    for (const name of [
      "jerusalem-tower-of-david",
      "tel-aviv-beach-skyline",
      "haifa-bahai-gardens",
      "ein-bokek-aerial",
    ]) {
      const path = `public/images/home/transfer-${name}.webp`;
      expect(bytes(path), path).toBeGreaterThan(10000);
      expect(bytes(path), path).toBeLessThan(100000);
    }
    expect(home).toContain("aspect-[16/9] overflow-hidden min-[480px]:aspect-auto");
    expect(home).toContain("lg:min-h-[280px] lg:grid-cols-2 lg:items-stretch");
    expect(home).toMatch(/auto-rows-fr gap-3"\s+aria-label="Shore excursions by port"/);
    expect(home).toContain("line-clamp-2 text-sm leading-snug text-muted-foreground");
  });

  it("serves smaller transfer pictures on phones without changing desktop photos", () => {
    const home = read("src/routes/index.tsx");
    expect(home).toContain("mobile?: string");
    expect(home).toMatch(/media="\(max-width: 767px\)"\s+srcSet=\{c\.img\.mobile\}/);
    expect(home).toContain('<picture className="absolute inset-0 block">');
    expect(home).toContain('type="image/webp"');
    expect(home).toMatch(/loading="lazy"\s+decoding="async"/);
    for (const slug of [
      "jerusalem-tower-of-david",
      "tel-aviv-beach-skyline",
      "haifa-bahai-gardens",
      "ein-bokek-aerial",
    ]) {
      const original = `public/images/home/transfer-${slug}.webp`;
      const mobile = `public/images/home/transfer-${slug}-mobile.webp`;
      expect(bytes(mobile), slug).toBeLessThan(bytes(original));
      expect(bytes(mobile), slug).toBeLessThan(46001);
      expect(home).toContain(`/images/home/transfer-${slug}-mobile.webp`);
      expect(home).toContain(`/images/home/transfer-${slug}.webp`);
    }
    const timnaOriginal = bytes("src/assets/home/timna-park-feature.jpg");
    const timnaOptimized = bytes("src/assets/home/timna-park-feature-optimized.webp");
    expect(timnaOptimized).toBeLessThan(timnaOriginal * 0.75);
    expect(home).toContain("timna-park-feature-optimized.webp");
  });

  it("uses right-sized mobile tour, feature and LCP images", () => {
    const homepage = read("src/routes/index.tsx");
    const hero = read("src/components/HomeHero.tsx");
    expect(homepage).toContain('<picture className="block">');
    expect(homepage).toMatch(/width=\{400\}\s+height=\{300\}/);
    expect(homepage).toMatch(/media="\(max-width: 767px\)"\s+srcSet=\{c\.img\.mobile\}/);
    expect(homepage).toMatch(/s\.feature\.mobile\s*&&\s*\(?\s*<(?:source|HeavyPictureSource)\b/);
    for (const path of [
      "public/images/attractions/jerusalem",
      "public/images/attractions/tel-aviv-jaffa",
      "public/images/tours/masada-ruins",
      "public/images/attractions/sea-of-galilee",
      "public/images/attractions/haifa-coast",
      "src/assets/guides/2026-10/jerusalem-to-bethlehem",
    ]) {
      const source = path + ".webp";
      const mobile = path + "-mobile.webp";
      expect(bytes(mobile), mobile).toBeLessThan(bytes(source));
      expect(bytes(mobile), mobile).toBeLessThan(44001);
    }
    for (const name of [
      "src/assets/home/guided-tour-feature-mobile.webp",
      "src/assets/airport-transfers/airport-mobile.webp",
      "src/assets/home/hero-jerusalem-psi-mobile.webp",
    ]) {
      expect(bytes(name), name).toBeGreaterThan(5000);
    }
    expect(bytes("src/assets/home/guided-tour-feature-mobile.webp")).toBeLessThan(
      bytes("src/assets/home/guided-tour-feature.webp"),
    );
    expect(bytes("src/assets/airport-transfers/airport-mobile.webp")).toBeLessThan(
      bytes("src/assets/airport-transfers/airport.webp"),
    );
    expect(bytes("src/assets/home/hero-jerusalem-psi-mobile.webp")).toBeLessThan(
      bytes("src/assets/home/hero-jerusalem-sm-optimized.webp"),
    );
    expect(hero).toContain("hero-jerusalem-psi-mobile.webp");
    const head = read("src/route-heads/index.head.tsx");
    expect(head).toContain(
      'import lcpHeroMobile from "@/assets/home/hero-refresh-tel-aviv-coastline-v3-mobile.webp"',
    );
    expect(bytes("src/assets/home/hero-refresh-tel-aviv-coastline-v3-mobile.webp")).toBeLessThan(
      bytes("src/assets/home/hero-jerusalem-psi-mobile.webp") * 0.51,
    );
    expect(head).toMatch(
      /href:\s*lcpHeroMobile,\s*media:\s*"\(max-width: 767px\)",\s*fetchPriority:\s*"high"/,
    );
    expect(homepage).toContain("bethlehemTourPhotoMobile");
    expect(homepage).toContain("guidedTourMobile");
    expect(homepage).toContain("benGurionApronPhotoMobile");
  });

  it("moves Eilat’s waterfront image to accommodation and replaces its attraction tile with Caesarea", () => {
    const stays = services.find((service) => service.id === "accommodation")!.cards;
    const attractions = services.find((service) => service.id === "attractions")!.cards;
    const eilat = stays.find((card) => card.to === "/accommodation/eilat/")!;
    expect(eilat.img).toEqual(eilatSite.hero);
    expect(guideHeroPhotoForPath(String(eilat.to)) ?? eilat.img).toEqual(eilatSite.hero);
    expect(attractions).toHaveLength(6);
    expect(attractions.some((card) => card.to === "/attractions/eilat/")).toBe(false);
    expect(attractions.at(-1)).toEqual({
      label: "Caesarea",
      to: "/attractions/caesarea/",
      img: caesareaSite.hero,
    });
    expect(guideHeroPhotoForPath("/attractions/caesarea/")).toEqual(caesareaSite.hero);
  });

  it("provides responsive candidates for homepage raster cards without replacing the canonical image", () => {
    const sources = [
      ...services.flatMap((service) =>
        service.cards.map((card) =>
          service.id === "shore-excursions"
            ? card.img.src
            : (guideHeroPhotoForPath(String(card.to))?.src ?? card.img.src),
        ),
      ),
      ...[...homeGuideCards.first, ...homeGuideCards.second].map((guide) => guide.photo?.src),
    ];
    expect(sources).toHaveLength(30);
    expect(new Set(sources).size).toBe(30);
    for (const src of sources) {
      expect(src).toBeTruthy();
      if (src === caesareaSite.hero.src) {
        // The established destination hero is a self-contained SVG image.
        expect(src).toMatch(/\.svg$/);
        expect(read(`public${src}`)).toContain("data:image/webp;base64,");
        expect(bytes(`public${src}`)).toBeLessThan(140000);
        continue;
      }
      const candidates = homeCardSrcSet(src!);
      expect(candidates, src).toBeTruthy();
      expect(candidates).toMatch(/320w/);
      expect(candidates).toMatch(/480w/);
    }
  });

  it("keeps original files and verifies derivative sizes and fidelity against the report", () => {
    const report = JSON.parse(read("docs/HOME_CARD_RESPONSIVE_REPORT.json")) as {
      sources: {
        source: string;
        sourceBytes: number;
        sourceSha256: string;
        sourceWidth: number;
        variants: { file: string; width: number; bytes: number; psnr: number; ssim: number }[];
      }[];
    };
    expect(report.sources).toHaveLength(29);
    for (const source of report.sources) {
      expect(bytes(source.source)).toBe(source.sourceBytes);
      expect(createHash("sha256").update(readFileSync(source.source)).digest("hex")).toBe(
        source.sourceSha256,
      );
      expect(source.variants.length).toBeGreaterThanOrEqual(3);
      for (const variant of source.variants) {
        expect(bytes(variant.file)).toBe(variant.bytes);
        expect(variant.bytes).toBeLessThan(source.sourceBytes);
        expect(variant.width).toBeLessThanOrEqual(source.sourceWidth);
        expect(variant.psnr).toBeGreaterThanOrEqual(32);
        expect(variant.ssim).toBeGreaterThanOrEqual(0.96);
      }
    }
  });

  it("reuses the audited Eilat marina derivatives without creating duplicate image files", () => {
    const report = JSON.parse(read("docs/ATTRACTION_IMAGE_REPORT.json")) as {
      sources: {
        source: string;
        sourceBytes: number;
        sourceSha256: string;
        variants: { path: string; width: number; bytes: number; psnr: number; ssim: number }[];
      }[];
    };
    const source = report.sources.find(
      (item) => item.source === "public/images/attractions/eilat-at-dusk.webp",
    );
    if (!source) throw new Error("Missing Eilat marina image audit");
    expect(bytes(source.source)).toBe(source.sourceBytes);
    expect(createHash("sha256").update(readFileSync(source.source)).digest("hex")).toBe(
      source.sourceSha256,
    );
    expect(source.variants.map((variant) => variant.width)).toEqual([448, 755]);
    for (const variant of source.variants) {
      expect(bytes(variant.path)).toBe(variant.bytes);
      expect(variant.bytes).toBeLessThan(source.sourceBytes);
      expect(variant.psnr).toBeGreaterThanOrEqual(32);
      expect(variant.ssim).toBeGreaterThanOrEqual(0.96);
      expect(attractionSrcSet("/images/attractions/eilat-at-dusk.webp")).toContain(
        variant.path.replace(/^public/, "") + " " + variant.width + "w",
      );
    }
  });

  it("uses the responsive candidates in each homepage card layout and retains mobile fallbacks", () => {
    const home = read("src/routes/index.tsx");
    for (const sizes of [
      "accommodationCardSizes",
      "transferCardSizes",
      "destinationCardSizes",
      "shoreCardSizes",
    ]) {
      expect(home).toContain(`sizes={srcSet ? ${sizes} : undefined}`);
    }
    expect(home.match(/!srcSet && !guideHeroPhotoForPath/g)).toHaveLength(2);
    expect(home).toContain("responsiveSizes={guideCardSizes}");
    expect(home).toContain(
      "responsiveSrcSet={guide.photo ? homeCardSrcSet(guide.photo.src) : undefined}",
    );
  });

  it("sets cache rules for static resources without caching HTML or API responses", () => {
    const rules = read("public/_headers");
    expect(rules).toContain("/fonts/*");
    expect(rules).toContain("/images/*");
    expect(rules).toContain("/assets/*");
    expect(rules).toContain("immutable");
    // Global hardening headers may use /*. Never apply a blanket cache
    // policy to HTML documents or JSON APIs through that catch-all rule.
    const globalHeaderBlock = rules.match(/^\/\*\s*\n((?:[ \t]+[^\n]*\n)*)/m)?.[1] ?? "";
    expect(globalHeaderBlock).not.toMatch(/cache-control/i);
    expect(rules).not.toMatch(/^\/api\/\*\s*$/m);
  });

  it("does not fetch the Tripadvisor icon from a third-party CDN", () => {
    const reviews = read("src/components/HomeTestimonials.tsx");
    expect(reviews).toContain('src="/images/tripadvisor.svg"');
    expect(reviews).not.toContain("cdn.simpleicons.org");
    expect(read("public/images/tripadvisor.svg")).toContain("<svg");
    const carousel = read("src/components/TripadvisorReviewCarousel.tsx");
    // Individual cards no longer repeat the Tripadvisor logo; the compact header does.
    expect(carousel).toContain("tripadvisorProfileUrl");
    expect(carousel).not.toContain("cdn.simpleicons.org");
  });
});
