// Reads a shell command into the commands it runs. One pass over the text, so a long heredoc costs nothing.
// Quoted text and heredoc bodies are data, unless a shell is what reads them.
const SHELL = /(?:^|\/)(?:ba|z|da|k)?sh$/;
const RUNS_INPUT = new Set(["ssh", "source", ".", "eval"]);
const MAX_DEPTH = 8;

// Words that only wrap the real command: `rtk git push` and `timeout 300 git push` are still pushes.
const WRAPPER =
  /^(?:time|command|(?:\/\S*\/)?env|setsid|\d*[<>]+&?\S+|sudo|nohup|exec|timeout|nice|stdbuf|xargs|rtk|bypass|proxy|\w+=.*)$/s;
const KEYWORD = /^(?:[{!]|if|elif|then|else|while|until|do)$/;

class Reader {
  constructor(text, depth) {
    this.text = text;
    this.depth = depth;
    this.at = 0;
    this.commands = [];
    this.nested = [];
    this.words = [];
    this.word = null;
    this.pipeline = { reads: false }; // whether a command in it runs what it is fed
    this.heredocs = [];
    this.open = 0; // round brackets opened and not closed yet
    this.isRun = false; // inside `eval "$(…)"`, where the output is run
    this.unclosed = new Map(); // quote mark -> where one was found to have no end
  }

  add(text, bare = text) {
    this.word ??= { text: "", bare: "" };
    this.word.text += text;
    this.word.bare += bare;
  }

  endWord() {
    if (!this.word) return;
    this.words.push(this.word);
    this.word = null;
  }

  endCommand(isPipe = false) {
    this.endWord();
    if (this.words.length) this.commands.push(this.words);
    this.pipeline.reads ||= runsInput(this.words);
    if (!isPipe) this.pipeline = { reads: false };
    this.words = [];
  }

  keep(commands) {
    for (const words of commands) this.nested.push(words);
  }

  nest(text) {
    if (this.depth < MAX_DEPTH) this.keep(readCommands(text, this.depth + 1));
  }

  // The index of the next `mark` that no backslash escapes, or -1. A mark never found is not looked for again.
  close(mark, from, escapes) {
    if (this.isUnclosed(mark, from)) return -1;
    let end = this.text.indexOf(mark, from);
    while (escapes && end > 0 && this.isEscaped(end, from)) end = this.text.indexOf(mark, end + 1);
    if (end < 0) this.unclosed.set(mark, from);
    return end;
  }

  isUnclosed(mark, from) {
    return from >= (this.unclosed.get(mark) ?? Infinity);
  }

  isEscaped(index, from) {
    let slashes = 0;
    while (index - 1 - slashes >= from && this.text[index - 1 - slashes] === "\\") slashes++;
    return slashes % 2 === 1;
  }

  // `$(…)`: reads the inside as commands of its own, up to the bracket that closes it.
  substitution(from) {
    const inner = new Reader(this.text, this.depth + 1);
    inner.at = from;
    inner.unclosed = this.unclosed;
    inner.isRun = this.isRun || runsInput([...this.words, ...(this.word ? [this.word] : [])]);
    this.keep(inner.read(")"));
    this.at = inner.at + 1;
  }

  // `((…))` holds numbers, not commands. Without its `))` it was two subshells. Returns false then.
  arithmetic(from) {
    const end = this.close("))", from, false);
    if (end < 0) return false;
    this.at = end + 2;
    return true;
  }

  // `$((`, `$(` and backticks, inside or outside double quotes. Returns false when there is none here.
  expansion() {
    const { text, at } = this;
    if (text.startsWith("$((", at) && this.arithmetic(at + 3)) return true;
    if (text.startsWith("$(", at) && this.depth < MAX_DEPTH) this.substitution(at + 2);
    else if (text[at] === "`") {
      const end = this.close("`", at + 1, true);
      if (end < 0) return false;
      this.nest(text.slice(at + 1, end));
      this.at = end + 1;
    } else return false;
    return true;
  }

  doubleQuoted() {
    const start = this.at++;
    if (this.isUnclosed('"', start)) return this.add('"');
    const from = this.at;
    let value = "";
    while (this.at < this.text.length && this.text[this.at] !== '"') {
      if (this.text[this.at] === "\\") {
        value += this.text[this.at + 1] ?? "";
        this.at += 2;
      } else if (this.expansion()) value += "$()";
      else {
        const stop = nextOf(this.text, this.at + 1, '"\\$`');
        value += this.text.slice(this.at, stop);
        this.at = stop;
      }
    }
    if (this.at >= this.text.length) {
      // Never closed, so the quote is only a character: what follows still counts.
      this.unclosed.set('"', start);
      this.at = from;
      return this.add('"');
    }
    this.at++;
    return this.add(value, "_");
  }

  singleQuoted(from, escapes) {
    const end = this.close("'", from, escapes);
    if (end < 0) {
      this.add("'");
      this.at = from;
      return;
    }
    this.add(this.text.slice(from, end), "_");
    this.at = end + 1;
  }

  // `<<TAG`, `<<-TAG`, `<<'TAG'` and `<<\TAG`. The body starts after this line.
  heredoc() {
    const rest = /^<<(-?)[ \t]*((?:'[^'\n]*'|"[^"\n]*"|\\.|[^\s'"\\;|&<>()`])+)/.exec(
      this.text.slice(this.at, this.at + 300),
    );
    if (!rest) return false;
    this.endWord();
    const tag = rest[2].replace(/['"\\]/g, "");
    this.heredocs.push({
      tabs: rest[1] === "-",
      tag,
      quoted: tag !== rest[2],
      pipeline: this.pipeline,
    });
    this.at += rest[0].length;
    return true;
  }

  // Moves past the line that closes the heredoc. Returns where its body ends, or -1 when no line does.
  heredocEnd({ tabs, tag }) {
    while (this.at < this.text.length) {
      const at = this.at;
      const stop = nextOf(this.text, at, "\n");
      const line = this.text.slice(at, stop).replace(/\r$/, "");
      this.at = stop + 1;
      if ((tabs ? line.replace(/^\t+/, "") : line) === tag) return at;
    }
    return -1;
  }

  heredocBodies() {
    for (const heredoc of this.heredocs) {
      const from = this.at;
      const end = this.heredocEnd(heredoc);
      const body = this.text.slice(from, end < 0 ? undefined : end);
      // With no closing line it may have been no heredoc at all, as in `echo ${a:1<<2}`.
      if (end < 0 || this.isRun || heredoc.pipeline.reads) this.nest(body);
      else if (!heredoc.quoted && this.depth < MAX_DEPTH)
        this.keep(new Reader(body, this.depth + 1).readExpansions());
    }
    this.heredocs = [];
  }

  newline() {
    this.endCommand();
    this.at++;
    if (this.heredocs.length) this.heredocBodies();
  }

  ampersand() {
    const { text, at } = this;
    if (/[<>]/.test(text[at - 1] ?? "") || text[at + 1] === ">") this.add("&");
    else this.endCommand(text[at - 1] === "|");
    this.at++;
  }

  // Handles one character that means something to the shell. Returns false for plain text.
  special(char) {
    if (char === "\n") this.newline();
    else if (char === "&") this.ampersand();
    else if (char === "\\") this.backslash();
    else if (char === "#" && !this.word) this.at = nextOf(this.text, this.at, "\n");
    else if (!this.separator(char)) return this.quoteOrExpansion(char);
    return true;
  }

  separator(char) {
    if (" \t\r".includes(char)) this.endWord();
    else if (char === "|") this.endCommand(!this.isBeside("|"));
    else if (";()".includes(char)) this.endCommand();
    else return false;
    this.at++;
    return true;
  }

  isBeside(char) {
    return this.text[this.at - 1] === char || this.text[this.at + 1] === char;
  }

  backslash() {
    const next = this.text[this.at + 1];
    if (next !== "\n") this.add(next ?? "");
    this.at += 2;
  }

  quoteOrExpansion(char) {
    const { text, at } = this;
    if (char === '"') this.doubleQuoted();
    else if (char === "'") this.singleQuoted(at + 1, false);
    else if (text.startsWith("$'", at)) this.singleQuoted(at + 2, true);
    else if (text.startsWith("<<<", at)) this.at += 3;
    else if (text.startsWith("<<", at)) return this.heredoc();
    else if (this.expansion()) this.add("$()", "_");
    else return false;
    return true;
  }

  // `((…))`, and the count of open brackets that tells where a `$(…)` ends.
  bracket(char) {
    if (char === ")" && this.open > 0) this.open--;
    if (char !== "(") return false;
    if (!this.word && this.text[this.at + 1] === "(" && this.arithmetic(this.at + 2)) return true;
    this.open++;
    return false;
  }

  read(until = null) {
    const { text } = this;
    while (this.at < text.length) {
      const char = text[this.at];
      if (char === until && this.open === 0) break;
      if (this.bracket(char) || this.special(char)) continue;
      const stop = nextOf(text, this.at + 1, " \t\r\n;|&()<\\'\"`$");
      this.add(text.slice(this.at, stop));
      this.at = stop;
    }
    this.endCommand();
    return this.commands.concat(this.nested);
  }

  // The substitutions in an unquoted heredoc body, which the shell runs before the command reads it.
  readExpansions() {
    while (this.at < this.text.length) {
      this.at = nextOf(this.text, this.at, "\\$`");
      if (this.text[this.at] === "\\") this.at += 2;
      else if (!this.expansion()) this.at++;
    }
    return this.nested;
  }
}

function nextOf(text, from, marks) {
  let i = from;
  while (i < text.length && !marks.includes(text[i])) i++;
  return i;
}

// Whether the command runs what it reads: `bash`, `ssh host`, `. /dev/stdin`, or a shell behind `wsl` or `docker exec`.
function runsInput(words) {
  const name = words[unwrapAt(words)]?.text;
  return RUNS_INPUT.has(name) || words.some((w) => w.text === w.bare && SHELL.test(w.text));
}

// `bash -c "…"` and `eval "…"` run their argument.
function inner(words) {
  const at = unwrapAt(words);
  const name = words[at]?.text ?? "";
  if (name === "eval")
    return words
      .slice(at + 1)
      .map((w) => w.text)
      .join(" ");
  if (!SHELL.test(name)) return null;
  const flag = words.findIndex((w, i) => i > at && /^-\w*c$/.test(w.text));
  return flag > 0 ? (words[flag + 1]?.text ?? null) : null;
}

// Every command in the text, as words of { text, bare }. `bare` holds `_` where the shell saw quotes.
export function readCommands(text, depth = 0) {
  const commands = new Reader(text, depth).read();
  if (depth >= MAX_DEPTH) return commands;
  const scripts = commands.map(inner).filter(Boolean);
  return commands.concat(scripts.flatMap((script) => readCommands(script, depth + 1)));
}

// Where the real command starts, past keywords, variables and wrappers with their options.
export function unwrapAt(words) {
  let i = 0;
  let wrapped = false;
  for (; i < words.length; i++) {
    const { text } = words[i];
    if (WRAPPER.test(text)) wrapped = true;
    else if (!KEYWORD.test(text) && !(wrapped && /^(?:-|[\d.]+[smhd]?$)/.test(text))) break;
  }
  return i;
}
