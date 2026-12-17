// The wording of applying to a placement. PROVISIONAL: headings and short names
// are the wireframe's (handoff dist/volunteer/apply/); bracketed text is a
// placeholder, for TravelKind to write.
export const applyCopy = {
  title: "Apply free",
  back: "Back to placement",
  // From a placement's page.
  control: {
    apply: "Apply free",
    resume: "[Continue your application]",
    view: "[View your application]",
  },
  steps: {
    label: "[Steps of applying]",
    explain: "[Before you start]",
    answer: "[Your answers]",
    review: "Review",
    sent: "[Sent]",
    done: "[Done]",
  },
  free: "[What applying costs, when TravelKind’s fee is payable and who local costs are paid to]",
  explain: {
    heading: "[Before you apply]",
    body: "[What happens to an application, who reads it, and what it does and does not commit you to]",
    continue: "[Continue]",
    continuing: "[Starting]",
    cancel: "[Cancel]",
  },
  editor: {
    progress: (done: number, total: number) => `[${done} of ${total} needed answers given]`,
    save: "Save draft",
    saving: "[Saving…]",
    review: "Review application",
    reviewing: "[Saving…]",
    // Of a draft whose answer is to the question as it was.
    questionChanged:
      "[The Host has changed their question since you answered it. Check your answer against the new one, then save.]",
    // Of a save from a page that showed the question as it was.
    notSaved:
      "[Not saved: the question changed while this page was open. Your words are still below. Check them, then save.]",
    unavailable:
      "[Not saved: this placement is no longer open to applications. Copy anything you want to keep.]",
    discard: "[Discard this draft]",
    discardNote: "[Your answers are removed and cannot be got back.]",
    discardConfirm: "[Yes, discard it]",
    discarding: "[Discarding…]",
  },
  review: {
    heading: "Review your application",
    intro: "[Check your answers before sending. This commits you to nothing and takes no payment.]",
    change: "[Change]",
    changeOf: (label: string) => `[Change: ${label}]`,
    edit: "Edit application",
    submit: "Submit free application",
    submitting: "[Sending…]",
    incomplete: "[Some needed answers are missing. Add them before sending.]",
    problems: {
      incomplete: "[Not sent: some needed answers are missing.]",
      stale: "[Not sent: your draft changed somewhere else. Check it below, then send.]",
      question_changed:
        "[Not sent: the Host has changed their question. Check your answer to the new one.]",
      unavailable: "[Not sent: this placement is no longer open to applications.]",
      own_placement: "[Not sent: this placement belongs to your own organisation.]",
      limit: "[Not sent: you have as many applications open as is allowed at once.]",
    },
  },
  sent: {
    heading: "[Your application has been sent]",
    reference: "Reference",
    sentOn: "[Sent on]",
    body: "[What happens next, and how you will hear of the Host’s decision]",
    view: "[Follow your application]",
    dashboard: "Volunteer dashboard",
    another: "Find another placement",
  },
  own: "[This placement belongs to your own organisation, so you cannot apply to it.]",
} as const;
