// Wording TravelKind has yet to supply is marked in sight, so that none of it
// can pass for theirs and a check before launch can find what is left (docs/03
// §4, G03).
export const toBeSupplied = (part: string, of: string) => `[${part} — TravelKind to supply: ${of}]`;
