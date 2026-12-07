// The wording of the account pages. PROVISIONAL: taken from the wireframe
// (handoff dist/account/), with signing in by emailed code (docs/06), until
// TravelKind supplies final text. What the wireframe doesn't say is a
// placeholder, in brackets. Short names of fields and buttons are listed in 06.
import { SECOND_STEP, SIGN_IN_CODE, SIGN_IN_RATE_LIMITS } from "@travelkind/core";

const MINUTES = SIGN_IN_CODE.validSeconds / 60;
const HOURS = SIGN_IN_RATE_LIMITS.codeRequest.fromClient.windowSeconds / 3600;

const TOO_MANY = `[Too many tries for now. Wait ${HOURS === 1 ? "an hour" : `${HOURS} hours`}, then try again.]`;
const BAD_ADDRESS = "[Enter one email address, such as name@example.com.]";
const NAME_REFUSED = "[Why a name can’t be used — to be written.]";

export const accountCopy = {
  titles: {
    signUp: "Create an account",
    signIn: "Sign in",
    enterCode: "Enter your code",
    secondStep: "Second step",
  },
  context: {
    back: "Back to homepage",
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
    back: "Back to account entry",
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
    email: BAD_ADDRESS,
    role: "[Choose how you are joining.]",
    code: "[That code didn’t work. Check it, or send a new one.]",
    secondStep: `[That code didn’t work. Check it, or use a backup code. After ${SECOND_STEP.tries} wrong tries, sign in again.]`,
    setup: "[Setting up could not start. Reload the page and try again.]",
    setupCode:
      "[That code didn’t work. Enter the code your app shows now, and check the time on your device.]",
    name: NAME_REFUSED,
    limited: TOO_MANY,
  },
  sending: "Sending…",
  // Where a sign-in has got to, over its forms.
  stages: { done: "[Done]", email: "[Your email]", code: "[Your code]" },
  // The page of a person's own details.
  own: {
    eyebrow: "Account",
    title: "Your account",
    details: "Details",
    securityTitle: "Security",
    signOutOthers: "Sign out of other devices",
    othersSignedOut: "Signed out of other devices",
    proofLabel: "Authenticator or backup code",
    newBackupCodes: "Make new backup codes",
    newAuthenticator: "Use a new authenticator app",
    proofHint:
      "[Either of these needs a current code. A new authenticator app is set up straight away.]",
    proofErrors: {
      code: "[That code didn’t work. Check it, or use a backup code.]",
      limited: TOO_MANY,
    },
    emailTitle: "Change email address",
    newEmail: "New email address",
    sendCode: "Send code",
    codeLabel: "Code from your new email",
    changeEmail: "Change email address",
    // Said whether or not someone else has the address.
    codeSent: (email: string) =>
      `[If ${email} can be used, a code is on its way to it. It works for ${MINUTES} minutes.]`,
    emailChanged: "Email address changed",
    emailErrors: {
      email: BAD_ADDRESS,
      same: "[That is already your email address.]",
      code: "[That code didn’t work. Check it, or send a new one.]",
      limited: TOO_MANY,
      signInAgain: "[For your safety, sign out and sign in again, then change your email address.]",
    },
    nameTitle: "Your name",
    nameLabel: "Full name",
    nameOptional: "Full name (optional)",
    saveName: "Save name",
    nameSaved: "Saved",
    nameErrors: {
      name: NAME_REFUSED,
      stale: "[This was changed elsewhere. Check it and save again.]",
    },
    email: "Email",
    roles: "Roles",
    noRoles: "None",
    joined: "Joined",
    secondStep: "Second step",
    secondStepSetUp: "Set up",
  },
  signedIn: {
    title: "[You’re signed in]",
    setUp: "[Set up your second step to open your pages.]",
    setUpLink: "[Set up my second step]",
    leave: "Sign out",
  },
  secondStep: {
    title: "Second step",
    enter: {
      body: "[Enter the code from your authenticator app to finish signing in.]",
      label: "[Code from your authenticator app]",
      submit: "[Finish signing in]",
      backupBody: "[Lost your device? Use one of your backup codes instead. Each works once.]",
      backupLabel: "[Backup code]",
      backupSubmit: "[Use backup code]",
      again: "[Sign in again]",
      backupSummary: "[Use a backup code instead]",
    },
    setUp: {
      body: "[Admins sign in with an authenticator app as well as a code. Set it up now: it takes a minute.]",
      start: "[Show me how]",
      keyTitle: "[Add TravelKind to your authenticator app]",
      keyBody: "[Scan this code with your authenticator app.]",
      qrLabel: "[Code to scan]",
      openApp: "[On this device? Open your authenticator app]",
      typeInstead: "[Can’t scan? Type the key instead]",
      keyLabel: "[Setup key]",
      copyKey: "[Copy key]",
      backupTitle: "[Keep your backup codes]",
      backupBody:
        "[Each backup code works once, in place of the app, if you lose your device. Save them somewhere safe: they are not shown again.]",
      copyCodes: "[Copy codes]",
      download: "[Download codes]",
      copied: "[Copied.]",
      notCopied: "[That could not be copied. Select it and copy it yourself.]",
      confirmTitle: "[Enter the code your app shows]",
      confirmLabel: "[Code from your authenticator app]",
      confirmSubmit: "[Finish setting up]",
    },
    none: "[There is nothing to enter here.]",
  },
  stale: {
    title: "[This page is out of date]",
    body: "[TravelKind has been updated since you opened it. Reload the page and try again.]",
    reload: "Reload",
  },
} as const;
