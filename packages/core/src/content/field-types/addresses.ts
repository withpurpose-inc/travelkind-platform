// Email and web addresses.
import { z } from "zod";
import { isEmailAddress } from "../../ports";
import { textRules } from "./text";

// The longest address mail can be sent to.
const EMAIL_LENGTH = 254;
const WEB_ADDRESS_LENGTH = 2000;

const web = z.httpUrl();

// An "@" before the path: a name to sign in with.
const SIGNS_IN = /^[a-z]+:\/\/[^/?#]*@/i;

// A public page's address: http or https, a domain name, no space and no sign-in.
const isWebAddress = (text: string) =>
  !/\s/.test(text) && !SIGNS_IN.test(text) && web.safeParse(text).success;

export const emailAddress = textRules(EMAIL_LENGTH, (text) =>
  isEmailAddress(text) ? undefined : "not_an_email_address",
);

export const webAddress = textRules(WEB_ADDRESS_LENGTH, (text) =>
  isWebAddress(text) ? undefined : "not_a_web_address",
);
