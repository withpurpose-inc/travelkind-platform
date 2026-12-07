// Moving an account to another address, as core's AuthProvider asks.
import { asciiAddress, SIGN_IN_CODE, type AuthProvider } from "@travelkind/core";
import { newDigits } from "./digits";
import { cookie, SESSION_COOKIE, type State } from "./state";

export function fakeAddress(state: State): Pick<AuthProvider, "newAddressCode" | "changeAddress"> {
  const held = (email: string) => state.accounts.get(email)?.proven === true;

  return {
    async newAddressCode(sent, typed) {
      const to = asciiAddress(typed);
      const account = state.live(sent)?.account;
      if (!account || account.email === to || held(to)) return undefined;
      const expiresAt = state.now() + SIGN_IN_CODE.validSeconds * 1000;
      account.move = { to, digits: newDigits(), expiresAt, wrong: 0 };
      return account.move.digits;
    },
    async changeAddress(sent, typed, digits) {
      const to = asciiAddress(typed);
      const session = state.live(sent);
      const account = session?.account;
      const move = account?.move;
      if (!session || !account || !move || move.to !== to) return undefined;
      if (state.now() >= move.expiresAt || move.wrong >= SIGN_IN_CODE.tries) return undefined;
      if (move.digits !== digits) {
        move.wrong += 1;
        return undefined;
      }
      account.move = undefined;
      // Signed in to meanwhile by whoever has the address.
      if (held(to)) return undefined;
      state.accounts.delete(account.email);
      account.email = to;
      account.code = undefined;
      state.accounts.set(to, account);
      state.endAll(account, sent[SESSION_COOKIE]);
      const left = Math.ceil((session.expiresAt - state.now()) / 1000);
      return [cookie(SESSION_COOKIE, sent[SESSION_COOKIE], left)];
    },
  };
}
