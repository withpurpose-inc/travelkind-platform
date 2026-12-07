// A message as it is delivered, in a window as narrow as the app is checked at.
import { SIGN_IN_CODE } from "@travelkind/core";
import { NARROWEST } from "../../playwright.config";
import { expect, test } from "./account";
import { sideways } from "./fixtures";

const CODE = new RegExp(String.raw`^\d{${SIGN_IN_CODE.digits}}$`);

test("the code's message fits a narrow screen, with the code in the middle", async ({
  context,
  mail,
  person,
}) => {
  const email = mail.address();
  await person.askToRegister(email);
  const { HTML } = await mail.next(email);
  // A page of its own: the app's would refuse the message's styles.
  const page = await context.newPage();
  await page.setViewportSize(NARROWEST);
  await page.setContent(HTML);
  const code = page.getByText(CODE);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  // The card keeps the same room on both sides of it.
  const card = (await code.locator("..").boundingBox())!;
  expect(NARROWEST.width - card.x - card.width).toBeCloseTo(card.x, 0);
  // So do the digits in their box, whose spacing follows the last one too.
  const room = await code.evaluate((box) => {
    const digits = document.createRange();
    digits.selectNodeContents(box);
    const [seen, held] = [digits.getBoundingClientRect(), box.getBoundingClientRect()];
    const spacing = parseFloat(getComputedStyle(box).letterSpacing);
    return { before: seen.left - held.left, after: held.right - seen.right + spacing };
  });
  expect(room.after).toBeCloseTo(room.before, 0);
});
