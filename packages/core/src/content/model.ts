// Content that Admin can edit (docs/03 §4). The form schema stays in code.

export const FIELD_SET_KEYS = ["organisation_details", "placement", "application"] as const;

// What an override of the default wording applies to.
export const OVERRIDE_TARGETS = ["section", "field"] as const;
