// The wireframe's values at each width, as the browser computes them there.
type Values = Readonly<Record<string, Readonly<Record<string, string>>>>;

// The same at every width.
const ALWAYS: Values = {
  "main ol h3": {
    "font-size": "18px",
    "font-weight": "500",
    "line-height": "24.3px",
    "letter-spacing": "-0.3px",
  },
  "main section:first-of-type a": {
    height: "51px",
    "border-top-width": "1px",
    "padding-left": "22px",
    "font-size": "14px",
    "font-weight": "600",
    "background-color": "rgb(255, 187, 131)",
    color: "rgb(38, 61, 71)",
  },
  "#how-it-works > p": {
    "border-left-width": "3px",
    "padding-left": "20px",
    "background-color": "rgb(237, 243, 243)",
  },
  "body > footer": {
    "padding-top": "36px",
    "padding-bottom": "36px",
    "background-color": "rgb(255, 255, 255)",
  },
  body: {
    color: "rgb(38, 61, 71)",
    "background-color": "rgb(247, 250, 250)",
  },
};

// The same at every width from 701px, and at every width below it.
const WIDE: Values = {
  "body > header": {
    "column-gap": "28px",
    "padding-top": "24px",
    "padding-bottom": "24px",
    "border-bottom-width": "1px",
  },
  "header img": {
    width: "78px",
  },
  "#how-it-works h2": {
    "font-size": "30px",
    "font-weight": "500",
    "line-height": "36px",
    "letter-spacing": "-0.7px",
  },
  "main section:first-of-type > div": {
    "padding-top": "76px",
    "padding-bottom": "68px",
  },
  "main ol": {
    "column-gap": "40px",
  },
  "#about": {
    "column-gap": "48px",
    "padding-top": "64px",
  },
  "body > footer > div": {
    "column-gap": "36px",
    "row-gap": "36px",
    "flex-direction": "row",
  },
  "footer nav ul": {
    "column-gap": "22px",
  },
  "header nav a[href='/sign-in']": {
    height: "51px",
    "padding-left": "22px",
    "padding-top": "13px",
    "border-top-width": "1px",
    "font-weight": "600",
    "font-size": "14px",
  },
  "header nav a": {
    "font-size": "14px",
  },
};
const NARROW: Values = {
  "body > header": {
    "column-gap": "22px",
    "padding-top": "20px",
    "padding-bottom": "18px",
    "border-bottom-width": "1px",
  },
  "header img": {
    width: "60px",
  },
  "main h1": {
    "font-size": "42px",
    "font-weight": "500",
    "line-height": "44.52px",
    "letter-spacing": "-1px",
  },
  "#how-it-works h2": {
    "font-size": "26px",
    "font-weight": "500",
    "line-height": "31.2px",
    "letter-spacing": "-0.7px",
  },
  "main section:first-of-type > div": {
    "padding-top": "48px",
    "padding-bottom": "48px",
  },
  "main ol": {
    "column-gap": "28px",
  },
  "#about": {
    "column-gap": "10px",
    "padding-top": "44px",
  },
  "body > footer > div": {
    "column-gap": "24px",
    "row-gap": "24px",
    "flex-direction": "column",
  },
  "footer nav ul": {
    "column-gap": "16px",
  },
};

export const WIREFRAME: ReadonlyArray<Readonly<{ width: number; parts: Values }>> = [
  {
    width: 1280,
    parts: {
      ...ALWAYS,
      ...WIDE,
      "main h1": {
        "font-size": "72px",
        "font-weight": "500",
        "line-height": "76.32px",
        "letter-spacing": "-2px",
      },
      "header nav ul": { "column-gap": "22px", "row-gap": "22px" },
    },
  },
  {
    width: 1051,
    parts: {
      ...ALWAYS,
      ...WIDE,
      "main h1": {
        "font-size": "63.06px",
        "font-weight": "500",
        "line-height": "66.8436px",
        "letter-spacing": "-2px",
      },
      "header nav ul": { "column-gap": "22px", "row-gap": "22px" },
    },
  },
  {
    width: 1050,
    parts: {
      ...ALWAYS,
      ...WIDE,
      "main h1": {
        "font-size": "63px",
        "font-weight": "500",
        "line-height": "66.78px",
        "letter-spacing": "-2px",
      },
      "header nav ul": { "column-gap": "18px", "row-gap": "18px" },
    },
  },
  {
    width: 701,
    parts: {
      ...ALWAYS,
      ...WIDE,
      "main h1": {
        "font-size": "42.06px",
        "font-weight": "500",
        "line-height": "44.5836px",
        "letter-spacing": "-2px",
      },
      "header nav ul": { "column-gap": "18px", "row-gap": "18px" },
    },
  },
  { width: 700, parts: { ...ALWAYS, ...NARROW } },
  { width: 390, parts: { ...ALWAYS, ...NARROW } },
];
