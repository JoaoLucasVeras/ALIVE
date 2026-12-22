# How we work: Joao and Claude

Claude loads this file at the start of every session, and again after a long chat is compressed,
through `CLAUDE.md`. It is the rule book for how the base game is built. If a summary of an earlier
chat disagrees with this file, this file is right. Only Joao changes these rules; Claude proposes a
change and asks first.

## 1. Who does what

- **Joao decides.** Every design question, every approval and every rule change is Joao's.
- **Claude builds and tests**, one step at a time, and never starts the next step without a go-ahead.
- **Teammates playtest** numbered versions (0.1, 0.2, …) on the
  [versions page](https://claude.ai/artifact/WtBCQvU3D3bktpzKqZUv1j). They do not build.

## 2. Words in chat

- Name things in plain words with **version and report numbers** only, for example "report 010, the
  panels". Never use task codes such as A01 or B04 in chat; they stay inside BUILD_PLAN.
- Keep brainstorming messages short. Put long material in a report or a document.
- Joao often reads from a phone, so the closing message carries the full answer, and a question
  for Joao is its own last paragraph.

## 3. The cycle for every step

1. **Breakdown.** A few lines: what the step is, why the game needs it, what Joao will see, and
   where it sits on the [checklist](CHECKLIST.md) (its item numbers and group). Wait for the
   go-ahead. When work starts, its items move to **Now** on the checklist.
2. **Build and test.** Lint, types and every test pass. For anything visible, compare it with the
   approved look (section 5).
3. **Report.** Make the approval report in the fixed format (section 4) and update its private page.
4. **Decision.** Joao answers "Approve NNN", "Approve NNN with changes" or "Reject NNN".
5. **Record.** Write Joao's exact words, the date and the commit into the report's decision table,
   update [START_HERE.md](START_HERE.md), and move the step's items to **Done** on the
   [checklist](CHECKLIST.md) with the report number and date. Only then does the next step begin.

A step with nothing on screen still gets a full report, never a chat summary.

### The completion checklist

[CHECKLIST.md](CHECKLIST.md) lists everything needed to complete the game, in three groups:
**Done**, **Now** and **Left to do**. Read it before proposing work.

- **Every breakdown and every approval report says where the step sits on the checklist**: the
  item numbers and their group.
- The checklist is updated whenever a step is approved, started or added, and the report shows
  the change: which items moved, and which were added.
- Item numbers never change. A new item gets the next free number.
- There is no fixed release date. The aim is to finish as early as quality allows, so the
  checklist tracks what is left, not dates.

## 4. The approval report: one fixed format

Each report lives in `docs/approvals/NNN-short-name/` and has a private claude.ai page.
**Start from the newest report's files and change the content; never write one from scratch.** The
newest is [report 011](approvals/011-larger-world/index.html). Its sections, in this order:

| # | Section | What it holds |
| --- | --- | --- |
| 1 | Header | "ALIVE · Approval report NNN · Revision N", the title, one paragraph on what this is |
| 2 | What changed | Only from revision 2 on: what Joao asked, and what changed because of it |
| 3 | Facts | Status, Tests (passed of total), Known problems, Date, Built and tested by, Approver, Checklist (where the step sits: item numbers and group) |
| 4 | Watch it | A short clip with captions |
| 5 | Try it yourself | The thing itself, playable in the page |
| 6 | How it works | Table: Piece · What it does · Why the game needs it |
| 7 | Look closely at these | At most three questions for Joao |
| 8 | How it looks | Side by side with the approved look, plus dark theme and phone size |
| 9 | What was tested | Table: Check · What happened · Result, then what was not tested |
| 10 | What matches the plan, and what is new | Matches the documents, new, earlier or later than planned, new rules (normally none), and the change to the checklist: items moved and items added |
| 11 | Known problems | Table: Problem · Effect · Plan |
| 12 | Decision | The three answers, then a table: each revision with Joao's exact words, the version (commit) covered, what comes next if approved |

Rules for reports:

- The same artifact page is updated for each new revision. Pages stay private; say "created" or
  "updated", never "published".
- Numbers in a report come from checks actually run in that session. Say what was not tested.
- A known problem that blocks the step is fixed before the report, not listed in it.

## 5. Art and feel: what sells the game

- **The look comes from [mockup 0.1](mockups/README.md)**, and its art style from the **Stone era
  camp**, not the mid game view.
- **Copy it exactly.** Port its own shapes, places, colours and motion, then compare screenshots
  pixel by pixel at the same view, with time frozen. No variants of Claude's own.
- **Approve the look first, then build.** Anything the mockup does not show (a new era's buildings,
  kingdom borders, a new panel) first gets a mockup, which Joao approves. Only then is it built, and
  the build is compared with that approved mockup.
- New approved mockups are saved as `docs/mockups/ALIVE-mockup-<version>.html`, and the old one
  moves to `docs/archive/`.

## 6. Git and sharing

- **An approved step goes to `main` without asking again.** Decided 2026-12-21, in Joao's words:
  "when I approve you merge to main without asking". Commit the step's own work, push its branch,
  open a pull request, and merge it once GitHub's checks pass.
- Local commits of the step's own work are fine before approval. **Never push or merge work that is
  not approved, delete a branch or change repository settings unless Joao asks** in that
  conversation.
- Never commit `output/` (Joao's personal files), `tmp/` or virtual environments.
- No attribution lines in commit messages or pull requests.
- Never share Joao's personal details with outside services.

## 7. After a chat is compressed, or in a new session

Before doing anything else:

1. Read this file, [START_HERE.md](START_HERE.md), [CHECKLIST.md](CHECKLIST.md) and
   [BRAINSTORM.md](BRAINSTORM.md).
2. Open the newest report's decision table to see what is approved and what is waiting.
3. Check `git status` and `git log` for the real state of the work.
4. If anything is unclear, ask Joao. Do not guess from a summary.

## 8. Where things are recorded

| What | Where |
| --- | --- |
| Newest version of everything, and each report's status | [START_HERE.md](START_HERE.md) |
| Everything needed to complete the game: Done, Now, Left to do | [CHECKLIST.md](CHECKLIST.md) |
| Steps, versions and progress ticks | [BUILD_PLAN.md](BUILD_PLAN.md) |
| Design decisions that are final | The decision log at the end of [GAME_VISION.md](GAME_VISION.md) |
| Ideas and decisions from brainstorms, not yet in the design documents | [BRAINSTORM.md](BRAINSTORM.md) |
| This rule book | This file |
