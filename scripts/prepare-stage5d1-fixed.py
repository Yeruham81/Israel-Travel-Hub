#!/usr/bin/env python3
"""Apply candidate code only in disposable CI checkout; baseline is built before this."""
from pathlib import Path

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError("Unexpected source shape: " + old)
    return text.replace(old, new, 1)

p = Path("src/components/GuideCard.tsx")
s = p.read_text()
s = replace_once(s, "  responsiveSizes,\n}: {", '  responsiveSizes,\n  auditImagePolicy = "lazy",\n}: {')
s = replace_once(s, "  responsiveSizes?: string | undefined;", '  responsiveSizes?: string | undefined;\n  auditImagePolicy?: "lazy" | "eager" | "high";')
s = replace_once(s, "  const displayedPhoto = guide.photo;", '  const displayedPhoto = guide.photo;\n  const eager = auditImagePolicy !== "lazy";')
s = replace_once(s, '(responsiveSrcSet ?? sharedCardSrcSet(displayedPhoto.src))\n                ?', '(responsiveSrcSet ?? sharedCardSrcSet(displayedPhoto.src)) || eager\n                ?')
s = replace_once(s, '(responsiveSizes ??\n                  "auto, (min-width: 1280px) 360px, (min-width: 640px) calc(50vw - 26px), calc(100vw - 32px)")', '(responsiveSizes ??\n                  (eager ? "(min-width: 1280px) 360px, (min-width: 640px) calc(50vw - 26px), calc(100vw - 32px)" : "auto, (min-width: 1280px) 360px, (min-width: 640px) calc(50vw - 26px), calc(100vw - 32px)"))')
s = replace_once(s, '            loading="lazy"', '            loading={eager ? "eager" : "lazy"}\n            fetchPriority={auditImagePolicy === "high" ? "high" : undefined}')
p.write_text(s)
p = Path("src/routes/travel-blog.index.tsx")
s = p.read_text()
s = replace_once(s, '  const picturedGuides = uniqueGuideCardPhotos(guides.map((guide) => ({ guide })));', '''  const picturedGuides = uniqueGuideCardPhotos(guides.map((guide) => ({ guide })));
  const auditPolicy = import.meta.env["VITE_STAGE5D1_FIXED_POLICY"];
  const firstImages = picturedGuides.filter((entry) => !!entry.guide.photo).slice(0, 3).map((entry) => entry.guide.id);
  function auditPriority(id: string): "lazy" | "eager" | "high" {
    const position = firstImages.indexOf(id);
    if (position === 0 && (auditPolicy === "high" || auditPolicy === "three")) return "high";
    if (position === 0 && auditPolicy === "eager") return "eager";
    if (position > 0 && auditPolicy === "three") return "eager";
    return "lazy";
  }''')
s = replace_once(s, '              responsiveSrcSet={travelBlogHubImageSets[cardPhoto?.src ?? ""]}', '''              responsiveSrcSet={travelBlogHubImageSets[cardPhoto?.src ?? ""]}
              auditImagePolicy={auditPriority(guide.id)}''')
p.write_text(s)
print("Temporary candidate code prepared; no editorial data or card order changed.")
