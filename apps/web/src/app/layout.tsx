import type { Metadata } from "next";
import { siteCopy } from "@/features/site/copy";
import { sansFont, wordmarkFont } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: siteCopy.meta.title, template: `%s — ${siteCopy.brandName}` },
  description: siteCopy.meta.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${sansFont.variable} ${wordmarkFont.variable} h-full scroll-smooth antialiased motion-reduce:scroll-auto`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
