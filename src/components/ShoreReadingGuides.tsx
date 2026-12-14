import { pageTitleCase } from "@/lib/page-title-case";
import { HeavyResponsiveImage } from "@/components/HeavyResponsiveImage";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";
import { Link } from "@tanstack/react-router";
import type { ShoreReadingGuide } from "@/data/shoreReading";
import { guideHeroPhotoForPath } from "@/lib/guide-hero-photos";

export function RelatedGuideCards({
  guides,
  title = "Useful guides for your day ashore",
  id,
  intro,
  eyebrow,
}: {
  guides: ShoreReadingGuide[];
  title?: string;
  id?: string;
  intro?: string;
  eyebrow?: string;
}) {
  return (
    <section id={id} aria-label={title} className="mt-14">
      {eyebrow && <p className="eyebrow mb-2">{pageTitleCase(eyebrow)}</p>}
      <h2 className="text-3xl font-semibold">{pageTitleCase(title)}</h2>
      {intro && <p className="mt-3 text-muted-foreground">{intro}</p>}
      <ul
        className={
          guides.length === 6
            ? "mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3"
            : "mt-5 grid gap-4 sm:grid-cols-2"
        }
      >
        {guides.map((guide) => (
          <li key={guide.to} className="min-w-0">
            <article className="group flex h-full min-w-0 flex-col gap-4 rounded-2xl border bg-card p-3 sm:flex-row sm:p-4 transition-shadow hover:border-primary/40 hover:shadow-md">
              <div className="flex min-w-0 flex-1 flex-col items-start">
                <h3 className="text-xl font-semibold leading-tight text-foreground">
                  {pageTitleCase(guide.title)}
                </h3>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                  {guide.description}
                </p>
                <Link
                  to={guide.to}
                  className="mt-auto pt-3 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                  aria-label={`Read More about ${guide.title}`}
                >
                  Read More
                </Link>
              </div>
              <HeavyResponsiveImage
                src={guideHeroPhotoForPath(String(guide.to))?.src ?? guide.photo.src}
                srcSet={sharedCardSrcSet(
                  guideHeroPhotoForPath(String(guide.to))?.src ?? guide.photo.src,
                )}
                sizes="(min-width: 640px) 220px, calc(100vw - 48px)"
                alt={guideHeroPhotoForPath(String(guide.to))?.alt ?? guide.photo.alt}
                width={160}
                height={200}
                loading="lazy"
                decoding="async"
                className="order-first aspect-[3/2] h-auto w-full rounded-xl object-cover sm:order-last sm:aspect-auto sm:h-32 sm:w-24 sm:shrink-0"
              />
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const ShoreReadingGuides = RelatedGuideCards;
