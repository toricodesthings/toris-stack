# Reframe: Find the Expert Words

The right word does two jobs: it names the problem exactly, and it brings a whole practice with it. "Make the kick hit harder" gets a louder kick. "Sidechain ducking" gets the bass moving out of its way.

## 1. Find the Real Problem

Start from the user's own code, screen and description. When the draft could mean two or three different problems, find the sign that tells them apart and look for it. Take the problem that fits. When nothing settles it and each would lead to different work, treat it as an interview question.

## 2. Find the Field

Ask who fixes this for a living. It is often not a programmer: a painter for a flat scene, a typographer for a crowded table, a stage lighter for a glow, a traffic engineer for a slow queue. Take that field's words first. Then try two or three neighbouring fields that solved the same shape of problem under other names. Take a word from them when it is sharper, and leave behind the part that does not carry over here.

## 3. Choose the Terms

List more than you need, rank them by how much each changes what gets built, and keep every one that passes all three:

- **Exact:** specialists use it, and it means what you think. Look it up when unsure.
- **Anchored:** you can point to the part of the user's code, screen or description it names.
- **Steers:** swap it for the user's plain word. When the agent would build the same thing, drop it.

Prefer a word that brings a practice with it (`sidechain ducking`, `backpressure`, `optical alignment`) over a number that fixes one detail. Use a number only when the user gave it, or when crossing it breaks something. Words that fit everything (`clean`, `modern`, `robust`) steer nothing.

## 4. Find the Blind Spot

Name what an expert would raise that the user did not: the failure mode, the edge case, the quality bar. Keep it only when it changes the result. It becomes a term line, an `Assumed`, or rarely a question, and never a new feature.

## 5. Write It as an Instruction

In the prompt, a term says what to do here: `**Optical alignment:** move the play icon right until it looks centred, even if it measures off-centre`. Its dictionary meaning goes under **New words**, for the user.
