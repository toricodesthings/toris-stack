# TypeScript patterns

The house shapes behind `SKILL.md`.

## Branded types

```ts
type AgentId = string & { readonly __brand: "AgentId" };

function isAgentId(input: string): input is AgentId {
  return isUUID(input);
}

function parseAgentId(input: string): AgentId {
  if (!isAgentId(input)) throw new Error(`Invalid agent id: ${input}`);
  return input;
}
```

## Discriminated unions

```ts
type DiffState =
  | { kind: "loading" }
  | { kind: "ready"; diff: GitDiff }
  | { kind: "error"; error: string };
```

Use the discriminant name the repo already has, else `kind`.

## Explicit state transitions

```ts
type State =
  | { kind: "idle" }
  | { kind: "submitting"; requestId: number }
  | { kind: "saved" }
  | { kind: "failed"; reason: string };

type Event =
  | { kind: "submit"; requestId: number }
  | { kind: "succeeded"; requestId: number }
  | { kind: "errored"; requestId: number; reason: string };

function transition(state: State, event: Event): State {
  switch (event.kind) {
    case "submit":
      return state.kind === "submitting" ? state : { kind: "submitting", requestId: event.requestId };
    case "succeeded":
    case "errored":
      // a response for an older request is ignored, not applied
      if (state.kind !== "submitting" || state.requestId !== event.requestId) return state;
      return event.kind === "succeeded" ? { kind: "saved" } : { kind: "failed", reason: event.reason };
    default: {
      const _exhaustive: never = event;
      return _exhaustive;
    }
  }
}
```

Every write goes through `transition`, so an illegal pair of flags cannot exist and an illegal move returns the current state. In UI code, feed `transition` to the framework's reducer (`useReducer`, a store) instead of several setters.

## Exhaustiveness

```ts
function area(s: Shape): number {
  switch (s.kind) {
    case "circle":
      return Math.PI * s.radius ** 2;
    case "rect":
      return s.width * s.height;
    default: {
      const _exhaustive: never = s;
      return _exhaustive;
    }
  }
}
```

In a statement switch, write `void _exhaustive;` instead of returning it.

## Boundary details

- **Validator for a type that comes first:** annotate it, `const userSchema: z.ZodType<User> = z.object({ ... })`, so a validator that proves less than the type fails to compile.
- **Wire formats** (proto, JSON-RPC): parse with `ignoreUnknownFields`, so a newer server does not break an older client.
- **Persisted JSON:** a versioned blob with a try/catch around the parse.
- **`durationMs`:** a plain number; brand it only where a raw number could be passed by mistake.
