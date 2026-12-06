#!/usr/bin/env python3
"""Lab only: change the hero to the existing lighter beach image; no hotel card changes."""
from pathlib import Path
p=Path("src/components/EilatHotelEditorialGuide.tsx")
s=p.read_text()
old='''          ...eilatEditorialPhoto,
          mobileSrc: "/images/eilat-stays/marina-overview-mobile-v1.webp",
          srcSet: eilatStaySrcSet(
            eilatEditorialPhoto.src,
            sharedCardSrcSet(eilatEditorialPhoto.src),
          ),'''
new='''          src: "/images/attractions/eilat-coral-beach.webp",
          alt: "Turquoise Red Sea water and mountains along Eilat's southern coast",
          srcSet: eilatStaySrcSet(
            "/images/attractions/eilat-coral-beach.webp",
            sharedCardSrcSet("/images/attractions/eilat-coral-beach.webp"),
          ),'''
assert s.count(old)==1
p.write_text(s.replace(old,new))
