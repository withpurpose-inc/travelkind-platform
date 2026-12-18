// The way out, among the header's links.
import { NAV_BUTTON } from "@/ui/nav-styles";
import { leave } from "./actions";
import { accountCopy } from "./copy";

export function SignOutButton() {
  return (
    <form action={leave} className="flex flex-col">
      <button type="submit" className={NAV_BUTTON}>
        {accountCopy.signedIn.leave}
      </button>
    </form>
  );
}
