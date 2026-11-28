// Fonts are served from this app. The CSS variables are read by ui/tokens.css.
import localFont from "next/font/local";
import { Montserrat } from "next/font/google";

// Headings and body text.
export const sansFont = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});

// The TRAVELKIND wordmark only: TRAVEL in Bold (700), KIND in Book (300).
export const wordmarkFont = localFont({
  src: [
    { path: "./_fonts/BebasNeue-Bold.ttf", weight: "700", style: "normal" },
    { path: "./_fonts/BebasNeue-Book.ttf", weight: "300", style: "normal" },
  ],
  variable: "--font-bebas",
  display: "swap",
});
