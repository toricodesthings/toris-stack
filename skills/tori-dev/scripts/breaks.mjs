// Finds small ways to break the lines a fix changed, so prove.mjs can check that the red command notices each one.
const OPPOSITE = { ">": ">=", ">=": ">", "<": "<=", "<=": "<", "===": "!==", "!==": "===", "==": "!=", "!=": "==", "&&": "||", "||": "&&", true: "false", false: "true", True: "False", False: "True" };
const SWAPS = [/(?<= )(?:>=|<=|>|<|&&|\|\|)(?= )/g, /!==|===|!=|==/g, /\b(?:true|false|True|False)\b/g];
const NUMBER = /(?<![\w.$#-])\d+(?![\w.])/g;
const QUOTED = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g;
const COMMENT = /(?:^|\s)(?:\/\/|# |-- |\{?\/\*|<!--)[^]*$|^\s*\*[^]*$/;
const blank = (text) => "_".repeat(text.length);

/** Same length as the line, with strings and comments blanked, so positions still match. */
const codeOnly = (line) => line.replace(QUOTED, blank).replace(COMMENT, blank);

function closing(code, open) {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if (code[i] === "(") depth++;
    if (code[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

/** The [start, end] of each `if` condition that fits on the line, with parentheses or without. Python lines and Go's `if x := f(); x` would not compile when forced. */
function conditions(code) {
  if (/:\s*$/.test(code)) return [];
  const wrapped = [...code.matchAll(/\bif\s*\(/g)].map((m) => [m.index + m[0].length, closing(code, m.index + m[0].length - 1)]);
  const bare = [...code.matchAll(/\bif (?!\()((?:(?!\blet\b)[^{])+) \{/g)].map((m) => [m.index + 3, m.index + 3 + m[1].length]);
  return [...wrapped, ...bare].filter(([start, end]) => end >= 0 && !/:=|;/.test(code.slice(start, end)));
}

/** Every broken version of one line, each with a single change. */
export function breakLine(line) {
  const code = codeOnly(line);
  const put = (start, end, text) => line.slice(0, start) + text + line.slice(end);
  const swapped = SWAPS.flatMap((find) => [...code.matchAll(find)].map((m) => put(m.index, m.index + m[0].length, OPPOSITE[m[0]])));
  const counted = [...code.matchAll(NUMBER)].map((m) => put(m.index, m.index + m[0].length, String(BigInt(m[0]) + 1n)));
  const forced = conditions(code).flatMap(([start, end]) => ["true ||", "false &&"].map((force) => put(start, end, `${force} (${line.slice(start, end)})`)));
  return [...forced, ...swapped, ...counted];
}

/** Line numbers on the new side of a `git diff -U0`. */
export function changedLines(diff) {
  return [...diff.matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm)].flatMap(([, start, count = "1"]) => Array.from({ length: Number(count) }, (_, i) => Number(start) + i));
}

/** Each break as the whole broken file, with the line it changed. */
export function breakFile(text, numbers) {
  const lines = text.split("\n");
  return numbers.filter((n) => n <= lines.length).flatMap((n) => breakLine(lines[n - 1]).map((broken, rank) => ({ line: n, rank, was: lines[n - 1].trim(), now: broken.trim(), text: lines.with(n - 1, broken).join("\n") })));
}

/** At most six: the first break of every line, then the second of every line, so no single line uses them all. */
export const pickBreaks = (breaks, max = 6) => breaks.toSorted((a, b) => a.rank - b.rank).slice(0, max);
