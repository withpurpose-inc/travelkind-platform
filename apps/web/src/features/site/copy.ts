// All wording on the public pages. PROVISIONAL: taken from the wireframe
// (handoff dist/index.html, shared.js, app.js) until TravelKind supplies final
// text. Bracketed text is a placeholder. Admin-editable content blocks replace
// this file.
import { BRAND_NAME } from "@travelkind/core";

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
  // Pages that are linked but not built yet.
  placeholders: {
    placements: { title: "Placements", body: "[Page to be built.]" },
    forHosts: { title: "For host organisations", body: "[Page to be built.]" },
    signIn: { title: "Sign in", body: "[Page to be built.]" },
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
