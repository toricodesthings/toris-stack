#!/usr/bin/env python3
"""Flag map cards whose cited source changed since they were verified.

    python3 -I <tori-repo>/scripts/stale.py [--map PATH] [--repo PATH]            # mark verified -> stale in place
    python3 -I <tori-repo>/scripts/stale.py --check [--map PATH] [--repo PATH]    # read-only gate: exit 2 if any card is stale
    python3 -I <tori-repo>/scripts/stale.py --stamp F [--map PATH] [--repo PATH]  # after re-verifying card F (or a folder): record its stamp

--map is the code map (default developer-docs/map) and --repo the repo root (default: the current folder).

A card's frontmatter holds `cites: [repo/relative/path, ...]`, `status:` and `stamp:` (sha256 of the cited
files' bytes, first 12 hex). Paths are relative to the repo root. A missing cited file counts as changed.
Hashing content, not commits, keeps uncommitted work from looking stale. Standard library only.
"""
import hashlib
import re
import sys
from pathlib import Path

FIELD = re.compile(r"^(\w+):\s*(.*?)\s*(?:#.*)?$")


def front(text):
    if not text.startswith("---\n"):
        return None, None
    end = text.find("\n---", 4)
    return (text[4:end], end) if end != -1 else (None, None)


def fields(block):
    out = {}
    for line in block.splitlines():
        m = FIELD.match(line)
        if m:
            out[m.group(1)] = m.group(2)
    return out


def cites(value):
    return [c.strip().strip("'\"") for c in value.strip("[]").split(",") if c.strip()]


def stamp(paths, repo):
    h = hashlib.sha256()
    for p in sorted(paths):
        f = repo / p
        h.update(p.encode() + b"\0" + (f.read_bytes() if f.is_file() else b"<missing>") + b"\0")
    return h.hexdigest()[:12]


def setfield(block, key, value):
    pat = re.compile(rf"^{key}:.*$", re.M)
    return pat.sub(f"{key}: {value}", block) if pat.search(block) else block + f"\n{key}: {value}"


def cards(target):
    return [target] if target.is_file() else sorted(p for p in target.rglob("*.md") if not p.name.startswith("_"))


def option(argv, name, default):
    if name not in argv:
        return Path(default).resolve(), argv
    i = argv.index(name)
    if i + 1 == len(argv):
        sys.exit(f"{name} needs a value")
    return Path(argv[i + 1]).resolve(), argv[:i] + argv[i + 2:]


def main(argv):
    map_dir, argv = option(argv, "--map", "developer-docs/map")
    repo, argv = option(argv, "--repo", ".")
    check = "--check" in argv
    if check:
        argv = [a for a in argv if a != "--check"]
    stamping = argv[:1] == ["--stamp"]
    targets = [Path(a).resolve() for a in argv[1:]] if stamping else [map_dir / "objects", map_dir / "processes"]
    if argv and not (stamping and targets):
        sys.exit(f"cannot use {' '.join(argv)}: see the usage at the top of stale.py")
    for needed in targets if stamping else [map_dir]:
        if not needed.exists():
            sys.exit(f"no such file or folder: {needed}")
    stale_count = 0
    for t in targets:
        for card in cards(t):
            text = card.read_text(encoding="utf-8")
            block, end = front(text)
            if block is None:
                continue
            f = fields(block)
            if "cites" not in f:
                continue
            now = stamp(cites(f["cites"]), repo)
            if stamping:
                block = setfield(setfield(block, "stamp", now), "status", "verified")
            elif f.get("status") == "verified" and f.get("stamp") != now:
                print(f"stale: {card.relative_to(map_dir)}")
                stale_count += 1
                if check:
                    continue
                block = setfield(block, "status", "stale")
            elif check and f.get("status") == "stale":
                print(f"stale: {card.relative_to(map_dir)}")
                stale_count += 1
                continue
            else:
                continue
            card.write_text("---\n" + block + text[end:], encoding="utf-8")
    if not stamping:
        print(f"{stale_count} card(s) stale")
        if check and stale_count:
            sys.exit(2)


def selftest():
    b = "type: object\ncites: [a.ts, 'b.rs']\nstatus: verified # note"
    f = fields(b)
    assert cites(f["cites"]) == ["a.ts", "b.rs"] and f["status"] == "verified"
    assert setfield(b, "stamp", "x").endswith("stamp: x") and "status: stale" in setfield(b, "status", "stale")
    here = Path(".").resolve()
    assert stamp(["nope/missing"], here) == stamp(["nope/missing"], here) != stamp(["nope/other"], here)


if __name__ == "__main__":
    selftest()
    main(sys.argv[1:])
