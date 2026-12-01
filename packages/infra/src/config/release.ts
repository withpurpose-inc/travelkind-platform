// What a release step is given: the address of the database, for the account
// that owns the tables, and no other setting (ADR-09).
export function releaseDatabaseUrl({ DATABASE_URL }: Readonly<Record<string, string | undefined>>) {
  if (!DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return DATABASE_URL;
}
