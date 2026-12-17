// The look of the main action on a page, link or button: ink text on the orange
// fill.
export const ACTION_STYLE =
  "flex min-h-12 flex-wrap items-center justify-between gap-6 rounded-control border border-action bg-action px-5.5 py-3.25 text-small font-semibold text-action-ink hover:bg-action-hover";

// The look of the least of actions, such as one on a single record: words alone.
export const QUIET_STYLE = "tap-target text-small text-link underline";

// The look of a lesser action beside or instead of it: outlined, on the page.
export const SECONDARY_STYLE =
  "tap-target justify-center gap-2 rounded-control border border-field bg-raised px-5 text-small font-semibold hover:bg-sunken";

// The same, set in a row with the main action: its words centred in its height.
export const SECONDARY_IN_ROW_STYLE = `${SECONDARY_STYLE} inline-flex items-center`;
