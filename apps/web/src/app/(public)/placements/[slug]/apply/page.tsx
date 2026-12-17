import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ApplyFrame } from "@/features/apply/apply-frame";
import { applyCopy } from "@/features/apply/copy";
import { Editor } from "@/features/apply/editor";
import { Explanation } from "@/features/apply/explanation";
import { Sent } from "@/features/apply/sent";
import { applyAt, volunteerApplicationAt } from "@/features/site/routes";
import { applyPage } from "@/server/apply-page";

export const metadata: Metadata = { title: applyCopy.title };

// It depends on who asks, and on a placement that can be taken down at any time.
export const instant = false;

export default async function Apply({ params }: PageProps<"/placements/[slug]/apply">) {
  const { slug } = await params;
  const { placement, placementForm, standing, form } = await applyPage(slug, applyAt(slug));
  const frame = { form: placementForm, placement };
  if (standing.outcome === "own_placement") {
    return (
      <ApplyFrame {...frame} step="explain">
        <p className="text-note font-semibold">{applyCopy.own}</p>
      </ApplyFrame>
    );
  }
  const { application, question, questionChanged } = standing;
  if (!application) {
    return (
      <ApplyFrame {...frame} step="explain">
        <Explanation slug={slug} />
      </ApplyFrame>
    );
  }
  // Once the Host has answered, or they have, the application's own page says it.
  if (application.status !== "draft" && application.status !== "submitted") {
    redirect(volunteerApplicationAt(application.id));
  }
  if (application.status === "submitted") {
    return (
      <ApplyFrame {...frame} step="sent">
        <Sent form={form} application={application} />
      </ApplyFrame>
    );
  }
  return (
    <ApplyFrame {...frame} step="answer">
      <Editor
        slug={slug}
        form={form}
        application={application}
        question={question}
        questionChanged={questionChanged}
      />
    </ApplyFrame>
  );
}
