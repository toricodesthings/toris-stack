# map — what each part is and what a change hits

A private, walkable map of the repo for agents about to edit it. The repo is the source of truth: cards cite it and never restate rules (those live in the repo's `AGENTS.md` files).

## Where to go

| If | Open |
| --- | --- |
| changing shared code and want its blast radius | `effects/index.md` |
| need to understand one part | `objects/<cluster>/_index.md`, then one card |
| need to follow a flow across parts | `processes/_index.md` |
| writing or fixing a card | this file and `_meta/schema.md` |

Never load all of `objects/`. Open the index, then the cards you need.

## Trust

- `stale`: a cited file changed since the card was checked. Re-read its cites before acting on it.
- `ghost`: named but not wired. Never implement against it.
- Card and code disagree: the code wins; fix the card.

## Inputs

- Reference (every card): `_meta/schema.md`, `_templates/object.md`, `_templates/process.md`, `../../AGENTS.md`.
- Working (this card): the source files it will cite.

Skip: all of `objects/`; plans in `../updates/` or `../archive/` (intent, not code).

## Process

1. Copy a template and fill it from source only. Every claim gets `path:line`.
2. **Hits** is first-order only. **Does not hit** names the obvious next noun that is the wrong one.
3. After a batch: `python3 -I <tori-repo>/scripts/index.py developer-docs/map/objects/<cluster> developer-docs/map/processes`.

## Outputs

- One card per noun in `objects/<cluster>/` or per verb in `processes/`, and that folder's generated `_index.md`.

## Check

A person or a second agent confirms three `path:line` citations of a card say what it claims, then `python3 -I <tori-repo>/scripts/stale.py --stamp <card>`. `python3 -I <tori-repo>/scripts/links.py developer-docs/map` passes.
