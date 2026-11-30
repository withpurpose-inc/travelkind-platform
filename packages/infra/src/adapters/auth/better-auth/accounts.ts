// Tells the app each time the library saves a person's record, so that the app's
// own record can follow it.
export type SavedAccount = Readonly<{ subject: string; email: string; emailVerified: boolean }>;

export type AccountSaved = (account: SavedAccount) => Promise<void>;

type LibraryUser = Readonly<{ id: string; email: string; emailVerified: boolean }>;

export function accountHooks(accountSaved: AccountSaved) {
  const after = ({ id, email, emailVerified }: LibraryUser) =>
    accountSaved({ subject: id, email, emailVerified });
  return { create: { after }, update: { after } };
}
