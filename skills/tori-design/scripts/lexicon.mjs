// UI-copy hype words (rule copy.hype-word): the one list lint, scan.mjs and probe.js all match against.
export const HYPE_WORDS = [
  "supercharge\\w*", "seamless\\w*", "unlock\\w*", "magic(al)?", "revolutioni[sz]\\w*", "game[- ]?chang\\w*",
  "next[- ]?gen\\w*", "ai[- ]powered", "cutting[- ]edge", "blazing(ly)? fast", "10x",
];
export const HYPE_RE = new RegExp(`\\b(${HYPE_WORDS.join("|")})\\b`, "i");
