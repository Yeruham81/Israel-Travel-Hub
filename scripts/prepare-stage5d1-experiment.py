#!/usr/bin/env python3
"""Temporary experiment edits applied only in a CI runner, never committed to site code."""
from pathlib import Path

def replace_once(text, old, new):
    if text.count(old)!=1:
        raise RuntimeError("Unexpected source shape: "+old)
    return text.replace(old,new,1)

p=Path("src/components/GuideCard.tsx")
s=p.read_text()
s=replace_once(s,"  responsiveSizes,\n}: {","  responsiveSizes,\n  auditImagePolicy = \"lazy\",\n}: {")
s=replace_once(s,"  responsiveSizes?: string | undefined;","  responsiveSizes?: string | undefined;\n  auditImagePolicy?: \"lazy\" | \"eager\" | \"high\";")
s=replace_once(s,'  const displayedPhoto = guide.photo;','  const displayedPhoto = guide.photo;\n  const eager = auditImagePolicy !== "lazy";')
s=replace_once(s,'(responsiveSrcSet ?? sharedCardSrcSet(displayedPhoto.src))\n                ?', '(responsiveSrcSet ?? sharedCardSrcSet(displayedPhoto.src)) || eager\n                ?')
s=replace_once(s,'(responsiveSizes ??\n                  "auto, (min-width: 1280px) 360px, (min-width: 640px) calc(50vw - 26px), calc(100vw - 32px)")','(responsiveSizes ??\n                  (eager ? "(min-width: 1280px) 360px, (min-width: 640px) calc(50vw - 26px), calc(100vw - 32px)" : "auto, (min-width: 1280px) 360px, (min-width: 640px) calc(50vw - 26px), calc(100vw - 32px)"))')
s=replace_once(s,'            loading="lazy"','            loading={eager ? "eager" : "lazy"}\n            fetchPriority={auditImagePolicy === "high" ? "high" : undefined}')
p.write_text(s)
p=Path("src/routes/travel-blog.index.tsx")
s=p.read_text()
s=replace_once(s,'  const guides = filterGuides("", activeTopic);','''  const originalGuides = filterGuides("", activeTopic);
  const auditOrder = import.meta.env["VITE_STAGE5D1_ORDER"];
  const offset = auditOrder === "rotated" && !activeTopic ? Math.min(7, Math.max(0, originalGuides.length - 1)) : 0;
  const guides = [...originalGuides.slice(offset), ...originalGuides.slice(0, offset)];
  const auditPolicy = import.meta.env["VITE_STAGE5D1_POLICY"];
  const firstPhotoIndex = guides.findIndex((guide) => !!guide.photo);''')
s=replace_once(s,'picturedGuides.map(({ guide, cardPhoto }) => (','picturedGuides.map(({ guide, cardPhoto }, index) => (')
s=replace_once(s,'              responsiveSrcSet={travelBlogHubImageSets[cardPhoto?.src ?? ""]}','''              responsiveSrcSet={travelBlogHubImageSets[cardPhoto?.src ?? ""]}
              auditImagePolicy={index === firstPhotoIndex && (auditPolicy === "eager" || auditPolicy === "high") ? auditPolicy : "lazy"}''')
p.write_text(s)
print("Temporary experiment source edits applied.",flush=True)
