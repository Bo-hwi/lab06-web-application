# AI Failure Audit

Journal of AI-generated and slide-sample defects found during Lab 6, per slides 18 and 29.

Every entry has a date and a four-part post-mortem:

1. **Prompt issued**: the natural-language request or context given to the AI
2. **Faulty AI output**: the exact invalid snippet or command
3. **Root cause**: why the model (or slide) produced it
4. **Verified manual fix**: commit hash and the test or command output proving the fix

Sections per homework:

- **(A) Defects in slide sample code**: slide 29 treats slide code as AI output. Each entry is reproduced (failing output pasted), then fixed.
- **(B) Observed AI failures in this session**: real mistakes by the assistant or Copilot while building this repo.
- **(C) Anticipated risks, not observed**: known traps that were avoided up front, so no failure was reproduced.

---

## Phase 0: Scaffold (`main`)

### (A) Defects in slide sample code

None reproduced in this phase.

### (B) Observed AI failures in this session

None observed.

### (C) Anticipated risks, not observed

#### C0-1 — `npm install typescript` resolves to an unsupported major (2026-12-13)

- **Risk**: an AI suggests `npm install -D typescript` with no version.
- **Evidence**: `npm view typescript dist-tags` shows `latest: 7.0.2`, while `npm view typescript-eslint peerDependencies` shows `typescript: '>=4.8.4 <6.1.0'`.
- **Mitigation**: TypeScript is pinned to `~6.0.3` in the root `package.json` (commit `8521c24`); `npx tsc -v` prints `Version 6.0.3`.

#### C0-2 — `npm install mongoose` resolves to 9.x (2026-12-13)

- **Risk**: the lab requires Mongoose 8, but `latest` is 9.x.
- **Mitigation**: Mongoose is installed as `mongoose@8` in homework 1; the pin is documented in `AGENTS.md`.

---

## Homework 1

### (A) Defects in slide sample code

_To be filled during homework 1._

### (B) Observed AI failures in this session

#### B1-1 — Wrong expected output for `git check-ignore -v` (2026-12-13)

1. **Prompt issued**: "Create `.env.example` and prove that real `.env` files are ignored by git."
2. **Faulty AI output**: the assistant gave the command
   `git check-ignore -v apps/web/.env apps/api/.env .env.example`
   with the expected result: "prints 2 lines for the two `.env` files and **no line** for `.env.example`."
   Actual output had a third line: `.gitignore:12:!.env.example     .env.example`.
3. **Root cause**: the assistant assumed `check-ignore` only lists ignored paths. With `-v`, git also reports a path whose last matching pattern is a negation (`!pattern`). The model reasoned from the common case instead of the documented `-v` behaviour, and stated the expectation without running it.
4. **Verified manual fix**: the expectation was corrected; ignore status is now proven by two checks together:
   `check-ignore -v` shows `.env` matched by `.gitignore:10:.env` and `.env.example` matched by the negation `!.env.example`, and `git status --short` lists `?? .env.example` (untracked, therefore not ignored).
   Recorded in `docs/homework-1/VERIFICATION.md`. Commit: _hash added after commit_.

### (C) Anticipated risks, not observed

_To be filled during homework 1._

---

## Homework 2

_To be filled during homework 2._

---

## Homework 3

_To be filled during homework 3._