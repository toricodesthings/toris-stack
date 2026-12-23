# Motion Words

Name the movement the user describes, then use the term in the rewritten prompt. The **In Tori** column is where that rule lives in `tori-design`.

| What people say | Term | In Tori | Not to be confused with |
| --- | --- | --- | --- |
| Grows out of the button | Origin-aware entrance | `.morph-surface`, motion §3B | A centered fade and scale |
| The card becomes the page | Shared element transition | View transitions, motion §4 | A push that slides a new view in |
| One after another | Stagger | One page entrance only, motion §1 | A sequence of separate steps |
| Bouncy | Spring overshoot | Throws only, motion §2B | Rubber-banding |
| Pulls and snaps back | Rubber-banding | Edge, motion §7 | Spring overshoot |
| Flick it away | Momentum dismiss | Throw, motion §7 | A swipe event that fires at the end |
| Follows my finger | Direct manipulation | Track, motion §7 | An animation triggered by a swipe |
| Slides as I scroll | Scroll-driven animation | `animation-timeline`, motion §5 | Parallax, banned on static content |
| Blends into the other | Crossfade or morph | Morph, motion §3B | Two fades stacked on each other |
| Numbers rolling | Number ticker | One owner, motion §1 | A count that only changes width |
| Gray loading shapes | Skeleton | Flows §3 | A spinner |
| Keeps moving by itself | Ambient loop | Only while live, `motion.attention-loop` | A progress indicator |
| Feels heavy | Long duration or slow start | Frequency gate, motion §1 | Dropped frames |
| Feels laggy | Dropped frames or input delay | `tori-dev` `perf` | A slow curve |
| Jumps | Layout shift | Flows §3, `layout.cls` | An animation that restarts, `motion.restarts` |
| Pops in from nowhere | Missing entrance | Coverage, motion §1 | `scale(0)`, banned |
