# CC session update — 2026-11-25 (Phase 0: the trust-copy wire)

Branch: **`claude/phase0-trust-wire`** (one commit, `862a511`), cut from `main`/`f126325`.
**Not pushed, not merged** — AGENTS.md says no agent merges its own branch.
Dev server running on **:3101** (3100 was taken by BackOnTrack); demo walk:
`http://localhost:3101/?mock=1&persona=interview`

## What I did

You said ship Phase 0. The wire itself was five minutes. The clause audit was the work:
read against the code, the approved Neutral copy would have shipped **three promises false**,
on top of the delete-door flag the July handoff already knew about.

1. **"every take, not just the last"** — takes lived in React state and died with the tab,
   deliberately, because the OLD copy said "this session only". `lib/takes.js` keeps them per
   plan and per answer slot; the diagnostic baseline stores its take history too
   (`retakeHistoryStored` is finally `true`); restored takes ride back into the speak loop so
   the coach surface can reference them — ADR-0002's rule that nothing is stored that can't be
   said back.
2. **"grading kept with that answer for this plan"** — the coach review was at
   `lb_review_<taskIndex>` with no plan in the key. Task 2 of a new prep read task 2 of an old
   one's grading, and no delete could find it. Plan-scoped now.
3. **"a story bank you can reuse from one interview to the next"** — storybank made that true
   in *storage*; nothing could READ it, so the reuse half was copy with no mechanism.
   `components/StoryBank.js` lists what you said aloud across preps; "Keep for this prep"
   pulls an earlier interview's story into this one's notes through the existing notes seam.
4. **The delete doors** — `lib/planData.js` (one statement of what a prep wrote; sweeps by
   plan-key suffix so a new `scopedPlanKey` prefix is covered without editing a list) +
   `components/DataDoors.js`. Plan door, resume door (ADR-0006 consequence 7), and the third
   door — delete one story — on the bank. I shipped the door rather than rephrasing the clause.

The copy lives once, in `lib/trustCopy.js`, rendered on the diagnostic and the drill's data
panel. Verbatim; nothing paraphrased.

## The bug live verification caught

The first real delete **left `lb_time_` behind.** The time tracker is an interval that
outlives the workspace render; it wrote the record back seconds after the delete. A silent
survivor (ADR-0006 consequence 1) — not a forgotten key, a live writer. Invisible to review,
obvious the moment you watch storage after a delete. Fixed and locked.

## Verified (zero API spend, all in demo)

- Populated confirmation: "1 confirmed answer, 2 takes and their delivery reads, 1 kept note
  and 1 banked story go" + the before-snapshot loss line + "1 story stays in your bank…"
- The delete: zero survivors after two interval ticks · another prep's records untouched ·
  the story grounded elsewhere still banked · the resume kept for its own door
- The resume door; the story bank rendering tiers ("said aloud" / "held up under pushback")
- Takes rehydrating into the speak loop: "2 takes kept as coaching signal."
- **106 zero-API checks** (was 71), lint clean, no console errors on a clean load.

## Notes by audience

- **Sissi:** Phase 0 is done and the drill build is complete. Two things I decided rather than
  asking, both reversible: (a) the story-bank surface — the "reuse" clause had no mechanism and
  I'd rather build the small surface than weaken copy you approved; (b) the doors live on the
  interview workspace home, under the cheatsheet. The one thing I could NOT verify headlessly
  is the voice round-trip (Web Speech needs a real mic): speak two takes, reload, confirm the
  count says 3 on your next take. 30 seconds in Chrome.
- **Codex:** `lib/planData.js`, `lib/takes.js`, `lib/trustCopy.js` are new and stable seams.
  The delete-coverage rule now has three assertions (`assertStorybankDeleteCoverage`,
  `assertDrillNotesDeleteCoverage`, `assertPlanDataDeleteCoverage`) — **any new persisted
  field needs a deleter declared, or the build fails.** That is the rule to respect if you add
  storage. The claims→cheatsheet join still needs a question index on provenance events;
  propose in `revise/`, don't build into `lib/storybank.js` unprompted.
- **Claude chat:** the copy↔code seam is locked zero-API — the takes-plural/no-audio pairing,
  the plan-scoped grading clause, the reuse mechanism, the three doors, the "no writer outlives
  a delete" rule, and the retired "for this session only" wording.

## To-do (next session)

1. **Push + review `claude/phase0-trust-wire`**, then merge to `main`.
2. **Sissi's 30-second mic check** of the take round-trip (above).
3. Interview mode's remaining half (Session B): **mock runner** (timed rapid-fire, scored via
   `/api/coach`), **walk-in card**, **post-interview loop**.
4. Still open and unchanged: **Q2 derivation fork** (posting-only vs gap-targeted, ~5 paid
   intake calls), **G8** (map fallback labelling), **G9** (the map's own validation instrument).
5. Untracked and not mine, still: `LabBridge_Sissi.docx`, `revise/q2-gate-jd-fixtures.md`,
   `updates/2026-07-18-receipt-split-trust-copy.md`, and a local `.claude/launch.json` entry
   for a `ryan-birthday` server — I left all four alone.
