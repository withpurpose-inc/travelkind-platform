// Takes an Admin's second step away, when they have lost the device and the backup
// codes: `pnpm admin:reset-second-step someone@example.test`. Run where the release
// step runs, and only once sure that the person asking is the Admin.
import { runOperatorCommand } from "../src/config/operator-command";

await runOperatorCommand(
  {
    usage: "pnpm admin:reset-second-step someone@example.test",
    act: (services, address) => services.operator.resetSecondStep(address),
    says: {
      reset: {
        text: "Their sign-ins have ended and the second step is gone. They sign in with a code and set up a new one.",
        done: true,
      },
      none: { text: "Nothing done: they have no second step set up.", done: false },
      unknown: { text: "Nothing done: nobody has that address.", done: false },
      invalid: { text: "Nothing done: that is not an address mail can be sent to.", done: false },
    },
  },
  process.argv.slice(2),
);
