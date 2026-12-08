// All wording on the public pages. PROVISIONAL: taken from the wireframe
// (handoff dist/index.html, shared.js, app.js) until TravelKind supplies final
// text. Bracketed text is a placeholder. Admin-editable content blocks replace
// this file.
import { BRAND_NAME } from "@travelkind/core";

// The words between the pages of any list.
export const pagerWords = {
  previous: "[Previous page]",
  next: "[Next page]",
  at: (page: number) => `[Page ${page}]`,
};

export const siteCopy = {
  brandName: BRAND_NAME,
  homeLabel: "TravelKind home",
  meta: {
    title: "TravelKind — professional skills, locally led",
    description: "Professional skills matched to locally defined needs.",
  },
  skipLink: "Skip to content",
  navigation: {
    main: "Main navigation",
    footer: "Footer",
    menu: "Menu",
    close: "Close",
  },
  links: {
    home: "Home",
    placements: "Placements",
    howItWorks: "How it works",
    about: "About",
    forHosts: "For host organisations",
    signIn: "Sign in",
    contact: "Contact",
    terms: "Terms",
    privacy: "Privacy",
  },
  footerNote: "TravelKind / With Purpose · Professional volunteering and knowledge exchange.",
  hero: {
    eyebrow: "Professional volunteering · Knowledge exchange",
    titleLines: ["Your skills.", "A locally defined need."],
    intro: "Connect your expertise with organisations shaping their own priorities.",
    placeholder: "[Short introduction to TravelKind — final wording to be agreed.]",
    action: "Find a placement",
    note: "Explore opportunities in person, remotely or through a combination of both.",
  },
  howItWorks: {
    eyebrow: "Your volunteer journey",
    title: "How volunteering with TravelKind works",
    aside: "Find the fit, then decide whether to proceed.",
    steps: [
      {
        title: "Explore the need",
        body: "Understand the placement, expertise required and practical arrangements.",
      },
      {
        title: "Apply and find the fit",
        body: "Apply free directly to the host, who reviews applications and selects volunteers. TravelKind can support when needed.",
      },
      {
        title: "Decide, then prepare",
        body: "If offered a placement, choose whether to proceed before paying the TravelKind fee.",
      },
    ],
    costNote:
      "Local accommodation, meals and travel costs are separate. Where charged, they are paid directly to the host or relevant provider.",
  },
  about: {
    eyebrow: "About TravelKind",
    titleLines: ["Useful expertise.", "Local leadership."],
    placeholder:
      "[Short explanation of TravelKind / With Purpose, its approach to responsible placements and mutual knowledge exchange.]",
    body: "Placements begin with an organisation’s own need. The aim is a useful contribution, shaped with the people doing the work.",
  },
  // The page for organisations that might host (docs/06). The wireframe's
  // wording, provisional. No fee is mentioned: there is no Host fee in the MVP.
  hosts: {
    title: "For host organisations",
    description:
      "A separate introduction for organisations interested in hosting skilled volunteers through TravelKind.",
    back: "← Volunteer homepage",
    eyebrow: "For host organisations",
    titleLines: ["Your organisation.", "Your priorities."],
    intro: "Explore professional volunteering around a need your organisation has defined.",
    placeholder:
      "[Short host introduction — who TravelKind can support and what a useful partnership looks like. Final wording to be agreed.]",
    create: "Create Host account",
    signIn: "Already have an account? Sign in →",
    note: "Creating an account starts the host journey. Complete fuller details and sign conditions to activate your organisation.",
    journey: {
      eyebrow: "A separate host journey",
      title: "From an identified need to a placement",
      lead: "Three stages keep account creation, organisation joining and placement development separate.",
      steps: [
        {
          label: "01 / Account",
          title: "Create an account",
          body: "Provide minimal details and verify your email. Then enter your organisation dashboard.",
        },
        {
          label: "02 / Organisation",
          title: "Complete details and sign",
          body: "Add fuller organisation information and review it. Signing the conditions completes approval and activates your Host organisation.",
        },
        {
          label: "03 / Placements",
          title: "Develop individual placements",
          body: "Add placements as needed. TravelKind reviews each placement before publication.",
        },
      ],
      followup: {
        title: "Review applicants and support the placement",
        body: "Applications go directly to your organisation, which reviews and selects a suitable volunteer. TravelKind can view applications and support you when needed. The volunteer then decides whether to proceed.",
      },
    },
    practical: {
      eyebrow: "Practical arrangements",
      title: "Make responsibilities clear.",
      paragraphs: [
        "Explain what you can provide, recommend or leave volunteers to arrange, including accommodation, meals, transport and equipment. Hosts are not expected to provide every service.",
        "Any local charges are paid directly to your organisation or the relevant provider. TravelKind does not collect or pay out those funds.",
      ],
    },
  },
  // Pages that are linked but not built yet.
  placeholders: {
    placements: { title: "Placements", body: "[Page to be built.]" },
    contact: { title: "Contact", body: "[Contact details and contact route — to be supplied.]" },
    terms: {
      title: "Terms",
      body: "[Final terms — to be supplied.] Hosts complete fuller organisation details, then sign conditions to complete approval and activation. No Host joining fee applies for MVP.",
    },
    privacy: {
      title: "Privacy",
      body: "[Privacy notice and final policy wording — to be supplied.]",
    },
    notFound: {
      title: "[Page not found]",
      body: "[What to say about an address that has no page — to be supplied.]",
    },
    failed: {
      title: "[Something went wrong]",
      body: "[What to say when a page fails — to be supplied.]",
    },
    backHome: "Back to homepage",
  },
} as const;
