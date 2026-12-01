// A page with one Server Action, added to a copy of the app that a test builds:
// the app has no form of its own yet (docs/02, ADR-09). actions-key.test.ts.
import { redirect } from "next/navigation";

async function send(form: FormData) {
  "use server";
  redirect(`/actions-check/received-${String(form.get("word"))}`);
}

export default function Page() {
  return (
    <form action={send}>
      <p>Build BUILD_NAME</p>
      <input name="word" aria-label="Word" />
      <button type="submit">Send</button>
    </form>
  );
}
