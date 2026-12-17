# Reframe: Surface Expert Domain Terms

Read this when the user's draft describes a symptom or rough idea without naming the real domain problem, or when the user explicitly asks to reframe. Start from the user's own files, code, and description, not a secondhand summary.

## 1. Disambiguate First

When the draft could describe more than one problem:

- List the 2 or 3 problems it could be.
- Give each the single term that names it and the concrete sign that tells it apart from the others.
- Pick the likeliest problem, state why, and run the steps below for that one.

## 2. Teach Ranked Expert Terms

Give 5 to 12 expert terms (aim for 8 to 12 on broad design or architecture problems), ranked by how much each term would change what gets built. For each term, include:

- **Term and meaning:** the exact name and one plain-English sentence defining it.
- **Anchor:** the exact part of the user's description or code it names.
- **Real example:** one real project, paper, or system that uses the term that way (verify any link you cite before keeping it; drop any citation you cannot confirm).
- **Unlock:** what that word lets the user ask an agent to do.

## 3. Borrow from Neighboring Fields

Pick 2 or 3 neighboring fields that solved the same shape of problem under other names. For each field, state:

- What carries over.
- Where the analogy breaks.
- Which useful terms come back.

## 4. Surface Blind Spots & Feed the Rewrite

- Name what the user did not mention that materially affects the outcome.
- Fold the chosen terms into Section 4's rewritten prompt in `../SKILL.md`. Keep every line concrete with zero padding.
