// UI-copy hype words (rule copy.hype-word): the one list lint, scan.mjs and probe.js all match against.
export const HYPE_WORDS = [
  "supercharge\\w*", "seamless\\w*", "unlock\\w*", "magic(al)?", "revolutioni[sz]\\w*", "game[- ]?chang\\w*",
  "next[- ]?gen\\w*", "ai[- ]powered", "cutting[- ]edge", "blazing(ly)? fast", "10x",
];
export const HYPE_RE = new RegExp(`\\b(${HYPE_WORDS.join("|")})\\b`, "i");

// Button and link labels that say nothing about the action (rule copy.generic-verb).
export const GENERIC_VERBS = ["Submit", "OK", "Manage", "Click here"];
// Social-proof claims that need the user's own numbers (rule copy.unverified-claim).
export const CLAIM_RE = /Trusted by \d|\d[\d,]*\+ (?:teams|users|customers|companies)|★{3,}/;

// Empty words the Five-Line Direction bans (philosophy-and-laws.md 1B), checked in option names and captions.
export const DIRECTION_WORDS = ["clean", "modern", "sleek", "minimal", "premium", "cutting-edge", "seamless"];
