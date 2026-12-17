import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApplyFrame } from "@/features/apply/apply-frame";
import { applyCopy } from "@/features/apply/copy";
import { Review } from "@/features/apply/review";
import { applyAt, applyReviewAt } from "@/features/site/routes";
import { applyPage } from "@/server/apply-page";

export const metadata: Metadata = { title: applyCopy.review.heading };

export const instant = false;

export default async function ApplyReview({
  params,
}: PageProps<"/placements/[slug]/apply/review">) {
  const { slug } = await params;
  const { placement, placementForm, standing, form } = await applyPage(slug, applyReviewAt(slug));
  // Only a draft is looked over: whatever else they have, the first page says it.
  if (standing.outcome !== "open" || standing.application?.status !== "draft") {
    redirect(applyAt(slug));
  }
  const { application, question, questionChanged } = standing;
  return (
    <ApplyFrame form={placementForm} placement={placement} step="review">
      <Review
        slug={slug}
        form={form}
        application={application}
        question={question}
        questionChanged={questionChanged}
      />
    </ApplyFrame>
  );
}
