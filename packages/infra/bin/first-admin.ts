// Makes the first Admin, whom nobody can invite: `pnpm admin:first someone@example.test`.
// Run where the release step runs.
import { runOperatorCommand } from "../src/config/operator-command";

await runOperatorCommand(
  {
    usage: "pnpm admin:first someone@example.test",
    act: (services, address) => services.operator.makeFirstAdmin(address),
    says: {
      made: {
        text: "They are an Admin. They sign in with a code, then set up their second step.",
        done: true,
      },
      exists: { text: "Nothing done: there is an Admin already, who invites others.", done: false },
      invalid: { text: "Nothing done: that is not an address mail can be sent to.", done: false },
    },
  },
  process.argv.slice(2),
);
