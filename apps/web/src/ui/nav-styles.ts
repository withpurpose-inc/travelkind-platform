// What the header's links and buttons look like. Kept out of site-nav.tsx, a
// client module: a server component that imports from one is given a reference to
// what it holds, not the words.
export const NAV_LINK = [
  "tap-target text-small",
  "aria-[current=page]:text-link aria-[current=page]:underline",
  "aria-[current=page]:underline-offset-5",
].join(" ");

export const NAV_EMPHASIS = [
  "gap-1 rounded-control border border-line-strong px-3 wide:px-5.5 wide:py-3.25",
  "font-semibold text-secondary hover:bg-accent",
].join(" ");

// A button among the links.
export const NAV_BUTTON = `${NAV_LINK} ${NAV_EMPHASIS} cursor-pointer justify-center`;
