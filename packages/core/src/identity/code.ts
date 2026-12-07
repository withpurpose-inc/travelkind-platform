// A code as it was typed or pasted.
import { SIGN_IN_CODE } from "./sign-in-rules";

const CODE = new RegExp(`^\\d{${SIGN_IN_CODE.digits}}$`);

// Often pasted with spaces around it or within it. Nothing for what is no code.
export function typedCode(given: string): string | undefined {
  const code = given.replace(/\s/g, "");
  return CODE.test(code) ? code : undefined;
}
