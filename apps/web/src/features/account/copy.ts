// The wording of the account pages. PROVISIONAL: taken from the wireframe
// (handoff dist/account/), with signing in by emailed code (docs/06), until
// TravelKind supplies final text. What the wireframe doesn't say is a
// placeholder, in brackets. Short names of fields and buttons are listed in 06.
import { SIGN_IN_CODE, SIGN_IN_RATE_LIMITS } from "@travelkind/core";

const MINUTES = SIGN_IN_CODE.validSeconds / 60;
const HOURS = SIGN_IN_RATE_LIMITS.codeRequest.fromClient.windowSeconds / 3600;

export const accountCopy = {
  titles: {
    signUp: "Create an account",
    signIn: "Sign in",
    enterCode: "Enter your code",
    secondStep: "Second step",
  },
  context: {
    back: "← Back to homepage",
    eyebrow: "Your TravelKind account",
    titleLines: ["Start with", "your purpose."],
    intro: "Find a placement that fits your expertise, or represent an organisation with a need.",
    noteTitle: "One shared starting point",
    note: "Volunteers and host organisations use this account entry. Their next steps are different.",
    noteSmall:
      "Volunteer registration uses minimal core details, without a full fixed profile. Each placement application may request additional relevant information. Host account creation and email verification are separate from fuller organisation details. Signing the host conditions then completes approval; there is no Host joining fee for MVP.",
  },
  modes: { label: "Account action", signUp: "Create an account", signIn: "Sign in" },
  register: {
    title: "Create your account",
    description: "Choose your starting point. You can hold more than one role later.",
    roleLegend: "I’m here to…",
    roles: {
      volunteer: {
        name: "Volunteer",
        about: "Explore placements and contribute my expertise.",
        submit: "Create volunteer account",
        next: "Enter the code we email you, then explore placements from your dashboard. Registration uses minimal core details; a full profile is not required. Relevant information can be added for each placement application. Browsing and applying are free.",
      },
      host_member: {
        name: "Represent a host organisation",
        about: "Start the process of joining TravelKind.",
        submit: "Create host account",
        next: "Enter the code we email you, then open your organisation dashboard. Complete your organisation details, then sign the conditions to become an active host. No Host joining fee applies in MVP.",
      },
    },
  },
  signIn: {
    title: "Welcome back",
    description: "Use the email address associated with your TravelKind account.",
    submit: "Email me a code",
    next: "We email you a code. Enter it to open your dashboard. Your existing roles determine what you can access.",
  },
  nextTitle: "What happens next",
  email: { label: "Email address", example: "you@example.com" },
  legal: "[Account terms and privacy information — final wording to be supplied.]",
  platform: {
    title: "Platform roles",
    now: ["Now:", "Volunteer · Host organisation · TravelKind Admin."],
    later: [
      "Later:",
      "Partner — universities, professional firms and institutions involved in programmes or groups of placements. Partner registration and a dashboard are not available yet.",
    ],
    admin:
      "TravelKind Admin access is restricted to authorised staff. Admin accounts cannot be created here.",
  },
  code: {
    back: "← Back to account entry",
    title: "Enter your code",
    // Said to everyone alike, whether or not the address has an account.
    sentTo: (email: string) =>
      `[If a code can be sent to ${email}, it is on its way. It works for ${MINUTES} minutes.]`,
    label: `${SIGN_IN_CODE.digits}-digit code`,
    submit: "Sign in",
    again: "Send a new code",
    sentAgain: "[If a code can be sent, a new one is on its way.]",
    noCode: "[New here, or never entered your first code?]",
    register: "Create an account",
    none: "[Ask for a code first.]",
  },
  errors: {
    email: "[Enter one email address, such as name@example.com.]",
    role: "[Choose how you are joining.]",
    code: "[That code didn’t work. Check it, or send a new one.]",
    limited: `[Too many tries for now. Wait ${HOURS === 1 ? "an hour" : `${HOURS} hours`}, then try again.]`,
  },
  sending: "Sending…",
  signedIn: {
    title: "[You’re signed in]",
    next: "[Your dashboard — coming next.]",
    setUp: "[Setting up your second step — coming next.]",
    leave: "Sign out",
  },
  secondStep: { title: "Second step", body: "[Entering your second step — coming next.]" },
  stale: {
    title: "[This page is out of date]",
    body: "[TravelKind has been updated since you opened it. Reload the page and try again.]",
    reload: "Reload",
  },
} as const;
