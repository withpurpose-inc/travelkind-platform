// A made-up code of the app's length.
import { randomInt } from "node:crypto";
import { SIGN_IN_CODE } from "@travelkind/core";

export const newDigits = () =>
  String(randomInt(10 ** SIGN_IN_CODE.digits)).padStart(SIGN_IN_CODE.digits, "0");
