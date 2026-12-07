# The code map — `developer-docs/map/`

Optional. Build one when agents keep re-deriving the same blast radius ("what else moves if I touch X"). It is a private, walkable graph: object cards for nouns, process cards for verbs, and an effects index. The repo stays the source of truth: cards cite the code and never restate the rules in `AGENTS.md`. If a graph tool such as `graphify` already answers "what calls X", don't map what it covers. Map only the *why* and the *Does not hit*, which it can't see.

## Tree

```
developer-docs/map/
├─ AGENTS.md            where to go + the card contract (Inputs / Process / Outputs / Check)
├─ CLAUDE.md            @AGENTS.md
├─ _meta/schema.md      closed types, clusters, fields
├─ _templates/          object.md, process.md
├─ _tools/              index.py, links.py, stale.py
├─ objects/<cluster>/   cards + generated _index.md
├─ processes/           cards + generated _index.md (only real movements)
└─ effects/index.md     "changing X → open these cards", one file per cluster beside it
```

Copy `assets/templates/developer-docs/map/` and `scripts/{index,links,stale}.py` into it. Never create `processes/` or `effects/` empty.

## Universes

| Universe | Means |
| --- | --- |
| `live` | In force. Implement and cite against it. |
| `leftover` | Present, no longer the main path. Touch only if that path is in scope. |
| `ghost` | Named, not wired. Never implement against it. |

When the product word and the code name differ, say both once in `map/AGENTS.md` ("Lists = `project`").

## Building it (checked slices)

Stop after each slice. A person, or a cold walk, reads the result before the next slice starts.

0. **Inventory.** List the tree, infer the nouns and verbs, mark each one's universe, and propose clusters (grouped by how an editor would ask, not by folder layout). Get approval.
1. **Catalog.** Write `AGENTS.md`, the schema and a stub (`status: draft`, frontmatter only) for every noun, so links resolve from the start. Run `python3 -I developer-docs/map/_tools/index.py developer-docs/map/objects/<cluster>`. Add a "Where to go" row in the repo root's `AGENTS.md`.
2. **Nouns.** One card per type. Every claim cites `path:line`. If a comment and the code disagree, the code wins and the card says so. **If you change this** is split into **Hits** (first-order only) and **Does not hit** (the obvious next noun that is the wrong one).
3. **Verbs.** Only movements that actually run: Input → Movement → Output, with numbered steps, each one cited.
4. **Effects.** `effects/index.md` is a catalog of the form "changing X → open these cards". It never copies a waterfall from a card. Then walk it backwards: ask the user what points *into* the tree from outside (configs, sibling repos, scheduled jobs), and record each one on the card it lands on.
5. **Re-verify.** Re-check the load-bearing claims, Hits and Does not hit above all. A wrong waterfall costs more than a missing card.

## Keeping it current

- Each card's frontmatter has `cites:` (repo-relative files) and `stamp:` (their content hash).
- `python3 -I developer-docs/map/_tools/stale.py` flips a `verified` card to `stale` once any cited file changes.
- Re-read the cites of a stale card, fix the card, then run `stale.py --stamp <card>`.
- Run it at every release (it's a step in the plan's ship checklist), and whenever an agent is about to trust a card for an edit.

## Walk test

1. Is the map one hop from the repo root's `AGENTS.md`?
2. Can `map/AGENTS.md` say what the colliding names mean without opening a card?
3. Does one card cite its source, state its why, and give a first-order waterfall?
4. From `effects/index.md`, can you say what a given change hits and what it doesn't?
5. Does `links.py developer-docs/map` pass, with no `draft` card left in an `_index.md`?

## Failure modes

- Mapping plans or aspirations as live: mark them ghost.
- Copying behaviour into cards: point at the file that owns it.
- Cards marked `verified` with no citations or no stamp.
- Loading all of `objects/` in a later session: open the index, then only the cards you need.
- An effects index that only walks outward.
