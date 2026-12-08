// What the wording form does when it is sent. The rules are core's: this reads
// the form, asks, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import {
  OVERRIDE_TARGETS,
  WORDING_PARTS,
  type FormKey,
  type WordingTarget,
} from "@travelkind/core";
import { WORDING_CONTROL, WORDING_INTENT, type WordingState } from "@/features/wording/states";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { getServices } from "./services";

const isOneOf = <Value extends string>(list: ReadonlyArray<Value>, text: string): text is Value =>
  (list as ReadonlyArray<string>).includes(text);

// `page` is where the form is, to come back to after signing in.
export async function submitWording(
  formKey: FormKey,
  page: string,
  form: FormData,
): Promise<WordingState> {
  const actor = await requireRole("admin", page);
  const typed = Object.fromEntries(WORDING_PARTS.map((part) => [part, textOf(form, part)]));
  const kind = textOf(form, WORDING_CONTROL.target);
  // Nothing a form from this app sends.
  if (!isOneOf(OVERRIDE_TARGETS, kind)) return { error: "gone", typed };
  const target: WordingTarget = {
    formKey,
    target: kind,
    targetKey: textOf(form, WORDING_CONTROL.key),
  };
  const sentVersion = textOf(form, WORDING_CONTROL.version);
  // A version is a whole number: a form that names none was not made by this page.
  if (!/^\d{1,9}$/.test(sentVersion)) return { error: "stale", typed };
  const version = Number(sentVersion);
  const { wording } = getServices();
  const resetting = textOf(form, WORDING_CONTROL.intent) === WORDING_INTENT.reset;
  const result = resetting
    ? await wording.reset(actor, { target, version })
    : await wording.change(actor, { target, version, typed });
  // Someone who may not is sent away by requireRole before here.
  if (result.outcome === "denied") notFound();
  if (result.outcome === "none") return { error: "gone", typed };
  if (result.outcome === "invalid") return { error: result.problem, part: result.part, typed };
  if (result.outcome === "unchanged") return { done: "unchanged" };
  // Shown afresh: what it was based on is not what it was, or has just changed.
  refresh();
  if (result.outcome === "stale") return { error: "stale", typed };
  return { done: resetting ? "reset" : "saved" };
}
