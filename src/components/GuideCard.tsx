import { GuideCardView, type GuideCardProps } from "@/components/GuideCardView";
import { sharedCardSrcSet } from "@/lib/shared-card-srcset";

export { GuideTags, GuidePhotoCredit } from "@/components/GuideCardView";

export function GuideCard(props: GuideCardProps) {
  return (
    <GuideCardView
      {...props}
      responsiveSrcSet={props.responsiveSrcSet ?? sharedCardSrcSet(props.guide.photo?.src)}
    />
  );
}
