# Map schema — closed types and fields

## Node types

| type | Folder | What |
| --- | --- | --- |
| object | `objects/<cluster>/<slug>.md` | a noun: a module, store, component family, service, file format |
| process | `processes/<slug>.md` | a verb: a movement that actually runs across several objects |

No other types. `effects/index.md` is a catalog, not a node.

## Clusters

{Closed list, grouped by how an editor asks, e.g. `island`, `ui`, `music`. Add one only with its first card.}

## Fields

- `universe`: `live` (in force), `leftover` (present, no longer the main path), `ghost` (named, not wired: never implement against it).
- `status`: `draft` (written, not stamped), `verified` (set only by `_tools/stale.py --stamp` after a check), `stale` (a cited file changed since; re-read the cites before trusting the card).
- `cites`: every source file the card's claims depend on, repo-relative. The stamp hashes exactly these.
- `description`: one line, under 100 chars.

## Naming

Slugs are kebab-case, named for the product noun an editor would search (`island-window`, not `island-rs`). Citations are `path:line`, repo-relative, in backticks; never Markdown links to source.
