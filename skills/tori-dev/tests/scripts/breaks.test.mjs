import assert from "node:assert/strict";
import { test } from "node:test";
import { breakFile, breakLine, changedLines, pickBreaks } from "../../scripts/breaks.mjs";

test("each break changes one comparison, joiner, flag, number or condition", () => {
  assert.deepEqual(breakLine("return a > b && c === true;"), ["return a >= b && c === true;", "return a > b || c === true;", "return a > b && c !== true;", "return a > b && c === false;"]);
  assert.deepEqual(breakLine("wait(30);"), ["wait(31);"]);
  assert.deepEqual(breakLine("if (!(await gone(id))) return;"), ["if (true || (!(await gone(id)))) return;", "if (false && (!(await gone(id)))) return;"]);
  assert.deepEqual(breakLine("if self.busy {"), ["if true || (self.busy) {", "if false && (self.busy) {"]);
});

test("strings, comments, types, names and unclosed conditions are left alone", () => {
  for (const line of ['say("if (a > 1) true");', "// if (a > 1) return true", "   * wait 30 seconds", "const seen = new Map<string, Row>();", "const f = (x) => x;", "h2.size1 = v1.5;", "if (first ||", "if let Some(x) = y {", "# wait 30", "// wait 30, true if a > 1\r", "{/* 30 */}", "  -- keep 30 days", "if (n):", "if err := g(); err {"]) assert.deepEqual(breakLine(line), [], line);
  assert.deepEqual(breakLine("wait(30); // not 60"), ["wait(31); // not 60"]);
});

test("only the changed lines are broken, and each break is a whole file", () => {
  const diff = "--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\n@@ -4,2 +4,0 @@\n-c\n@@ -9,0 +8,2 @@\n+d\n+e\n";
  assert.deepEqual(changedLines(diff), [1, 8, 9]);
  assert.deepEqual(breakFile("a = 1\nb = 2\n", [2, 9]), [{ line: 2, rank: 0, was: "b = 2", now: "b = 3", text: "a = 1\nb = 3\n" }]);
});

test("at most six breaks run, shared out over the lines", () => {
  const all = breakFile("if (a > 1) go(2, 3, 4);\nif (b) stop();\n", [1, 2]);
  assert.equal(all.length, 9);
  assert.deepEqual(pickBreaks(all).map((b) => b.line), [1, 2, 1, 2, 1, 1]);
});
