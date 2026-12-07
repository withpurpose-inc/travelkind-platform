// Draws a QR code here, so that what it holds goes to no other service.
import "server-only";
import { generate } from "lean-qr";
import { toSvgPath } from "lean-qr/extras/svg";
import type { QrPicture } from "@/ui/qr-code";

export function qrPicture(text: string): QrPicture {
  const code = generate(text);
  return { size: code.size, path: toSvgPath(code) };
}
