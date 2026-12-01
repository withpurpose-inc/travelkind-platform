// The account pages as someone not yet signed in is shown them.
import type { Mock } from "vitest";
import EnterCode from "@/app/(auth)/enter-code/page";
import SignIn from "@/app/(auth)/sign-in/page";
import SignUp from "@/app/(auth)/sign-up/page";
import { render } from "../site/render";

type Server = Readonly<{ currentVisitor: Mock; pendingAddress: Mock }>;

export const openAccount = (server: Server) => ({
  // As the address "?role=host" opens it, for the Host role.
  async signUp(chosen: "volunteer" | "host_member") {
    server.currentVisitor.mockResolvedValue({ status: "signed-out", cookies: [] });
    const query = chosen === "host_member" ? { role: "host" } : {};
    const searchParams = Promise.resolve(query);
    return render(await SignUp({ searchParams, params: Promise.resolve({}) }));
  },
  async signIn() {
    server.currentVisitor.mockResolvedValue({ status: "signed-out", cookies: [] });
    return render(await SignIn());
  },
  async enterCode() {
    server.pendingAddress.mockResolvedValue("person@example.test");
    return render(await EnterCode());
  },
});
