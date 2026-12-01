// The account pages as someone not yet signed in is shown them.
import type { Mock } from "vitest";
import EnterCode from "@/app/(auth)/enter-code/page";
import SignIn from "@/app/(auth)/sign-in/page";
import SignUp from "@/app/(auth)/sign-up/page";
import { render } from "../site/render";

type Server = Readonly<{ currentVisitor: Mock; pendingAddress: Mock }>;

// What Next.js gives a page, with the query of its address.
export const asked = (query: Record<string, string> = {}) => ({
  searchParams: Promise.resolve(query),
  params: Promise.resolve({}),
});

export const openAccount = (server: Server) => ({
  // As the address "?role=host" opens it, for the Host role.
  async signUp(chosen: "volunteer" | "host_member") {
    server.currentVisitor.mockResolvedValue({ status: "signed-out", cookies: [] });
    const query: Record<string, string> = chosen === "host_member" ? { role: "host" } : {};
    return render(await SignUp(asked(query)));
  },
  async signIn() {
    server.currentVisitor.mockResolvedValue({ status: "signed-out", cookies: [] });
    return render(await SignIn(asked()));
  },
  async enterCode() {
    server.pendingAddress.mockResolvedValue("person@example.test");
    return render(await EnterCode());
  },
});
