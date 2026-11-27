# 2026-11-27 — CC session: reviewed Phase 0, fixed all five findings

Branch: `claude/phase0-trust-wire` (still unmerged — two commits ahead of `main`
before today, more now).

## What I did

Reviewed the branch for correctness before merge, found three real bugs and two small
ones under 106 green checks, and fixed all five plus the locks that would have caught
them.

### 1. The generated plan survived its own delete — and was re-offered

`lib/planData.js` swept plan-scoped records by the `_<planKey>` suffix, on a comment's
assurance that PlanView derives every key through `scopedPlanKey`. It does not:
`saveGenCache` writes `lb_gen_<hash of the request payload>` — written before a plan
exists, so a refresh doesn't re-bill an Opus call, and keyed on the payload, not the
plan. It holds the whole generated plan. So the delete left it, and `savedPlans()`,
which scans for exactly that prefix, offered the deleted prep's plan back — against the
door's own "nothing here will offer it to you again" and ADR-0006 consequence 1.

Fix: the plan-key derivation moved to **`lib/planKey.js`**, imported by both PlanView
(the writer) and planData (the deleter), so they cannot drift. `genCacheKeysForPlan`
matches a cache entry by the plan it HOLDS. The cached plan is named in the
confirmation and in the receipt.

### 2. The confirmation said "nothing is stored" while the delete removed records

`countLine` counted only answers/takes/notes/stories. With none of those yet it read
"There is nothing stored for this prep yet." — and the receipt a second later said
"Removed: 9 stored records." Every prep that has been opened holds records
(`lb_moments_`, `lb_checks_`, `lb_time_`, `lb_chat_`, `lb_briefed_`…), so this was the
normal early state, not an edge case.

Fix: `planRecordLabels` gives each record prefix words for the confirmation ("where you
were in each task", "what you asked the assistant"), and the door speaks them — either
as "Also gone: …" after the counted line, or as "No answers, takes, notes or stories
yet. What goes: …" when there is no counted line.

### 3. "Keep for this prep" wrote a note that no surface read

The story-bank reuse called `addNote` with no `taskIndex`, and all three readers key on
one: the dig strip filtered it out, the cheatsheet's `taskIndexOf` returned null and
matched no section, the assist context bucketed it under `"null"` → `NaN` → dropped.
The button still confirmed "Kept for this prep". The "reuse from one interview to the
next" clause had a surface and no mechanism — the exact failure Phase 0 existed to fix.

Fix: prep-level kept material is now a first-class thing. Its own block in the assist
context, a "Kept for this prep" section at the top of the cheatsheet and its Markdown
export, and visible on every question's kept list. The cheatsheet's assembly moved to
**`lib/cheatsheet.js`** so the lock tests the output instead of grepping the component.

### 4. Take numbering ignored the takes it had just restored

`takes.length || 1` was correct while the take list always began empty; Phase 0 seeded
it from storage and it became off-by-one, labelling a typed answer with the LAST take's
number. **Smaller than the review said:** it never reached the coach prompt, because the
typed metrics line omits `take=` entirely — it was wrong in the stored record, not in
what the model saw.

Fix: the delivery read moved to **`lib/delivery.js`** (pure, so the checker can call it,
which is why this was invisible before), and `nextTakeNumber` is the one derivation for
the voice path and the typed path alike. `formatDeliveryMetrics` is re-exported from
VoiceInput so PlanView and DiagnosticFlow are untouched.

### 5. The delete confirmation kept counts that had stopped being true

The door snapshotted `planDataSummary` when it opened. The story bank sits directly
above it in the same panel and can erase a story or keep one for this prep while a
confirmation is open — so a user could agree to a sentence that was no longer true.

Fix: `DataDoors` takes a `revision` prop (the workspace's `bankTick`) and re-reads its
counts whenever the records change.

## The locks (127 checks, was 106)

All three bugs passed review AND passed the checker, because the checks were
presence-greps. The new ones are behavioural where it matters:

- the gen cache is matched to its plan, purged by a delete, and another plan's cache
  plus `lb_gen_inflight` are spared
- PlanView imports the plan key from `lib/planKey.js` and does not re-implement it
- **any new global `localStorage.setItem("lb_…")` in PlanView fails the build** unless
  it is in the declared exemption list — a global key is by definition un-sweepable
- **any new `scopedPlanKey` prefix fails the build** until the confirmation has words
  for it (the known-prefix list is derived from PlanView's own writers)
- a prep-level note reaches the cheatsheet markdown; the dig strip and assist context
  read prep-level material
- `nextTakeNumber([]) === 1` and `nextTakeNumber([{}, {}]) === 3`; a typed answer after
  two restored takes is take three AND still claims no pacing (ADR-0005); the history
  the coach is shown carries each take once, by its own number
- an open confirmation re-reads its counts, and the workspace tells the doors when the
  bank changed

## Verified (zero API spend, all in demo)

- "Keep for this prep" → "KEPT FOR THIS PREP" at the top of the cheatsheet, and in the
  Markdown export
- the quiet-prep confirmation: "No answers, takes, notes or stories yet. What goes:
  where you were in each task, your self-checks, the materials generated for you, the
  worked-example world they are set in, your time on each task and the plan itself, as
  it was generated for you."
- the populated confirmation: counted line + "Also gone: …"
- the delete: `lb_gen_` for this plan gone, another plan's cache and the in-flight
  marker untouched, zero plan-scoped survivors after two interval ticks, the earlier
  prep's story still in the bank
- receipt: "Removed: 9 stored records, the generated plan among them."
- `lib/planKey.js` produces the same key as the old private copy (the live plan is
  still `lb_progress_drw1ga`), so no one's saved progress moved
- the two nits: the speak panel still rehydrates ("2 takes kept as coaching signal")
  after the delivery-read extraction; an OPEN confirmation went from "2 takes and their
  delivery reads and 1 banked story go." to "2 takes and their delivery reads go." the
  moment that story was deleted from the bank above it, with the survivor clause intact
- 127 zero-API checks green, lint clean, no console errors on a clean load

## Notes by audience

- **Sissi:** the branch is worth merging now; the three bugs it shipped with are fixed
  and locked. Still not verified headlessly: the voice round-trip (Web Speech needs a
  real mic) — speak two takes, reload, confirm the next take says three. 30 seconds in
  Chrome. One correction to my review: I said the typed take-number collision would put
  "take=2" twice in a paid coach call — it would not, because the typed metrics line has
  no `take=` field. The number was wrong in storage, not in the prompt. Fixed either way.
- **Codex:** three new pure seams: `lib/planKey.js` (the ONE
  plan-key derivation — never re-implement it) and `lib/cheatsheet.js` (assembly,
  exported for the checker) and `lib/delivery.js` (the ADR-0005 delivery read +
  `nextTakeNumber` — never number a take inline). The coverage rule now has teeth in two
  directions: a new
  global localStorage key in PlanView, or a new `scopedPlanKey` prefix without
  confirmation copy, both fail the build. Add storage and you will meet them.
- **Claude chat:** the lesson worth keeping is about the locks, not the bugs. All three
  survived 106 green checks because the checks asked "is this module/surface present?"
  instead of "does this reach a user?". Where a lock can call the function and read the
  output, it should.

## To-do (next session)

1. **Merge `claude/phase0-trust-wire` to `main`** (no agent merges its own branch).
2. Sissi's 30-second mic check of the take round-trip.
3. Interview mode's remaining half (Session B): **mock runner**, **walk-in card**,
   **post-interview loop**.
4. Unchanged and still open: **Q2 derivation fork** (~5 paid intake calls), **G8** (map
   fallback labelling), **G9** (the map's own validation instrument), and the keyless
   Vercel demo deploy.
5. Untracked and not mine, still: `LabBridge_Sissi.docx`, `revise/q2-gate-jd-fixtures.md`,
   `updates/2026-07-18-receipt-split-trust-copy.md`, and the local `.claude/launch.json`
   `ryan-birthday` entry. Left alone.
