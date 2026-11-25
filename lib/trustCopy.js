// The approved Neutral trust copy, verbatim from
// revise/2026-07-18-trust-copy-draft.md (register approved 2026-07-18; the
// Gentle draft was deleted under ADR-0007 — a disclosure has no evidence to
// dial its tone on, and two texts double the seam surface).
//
// It lives in one module because the seam rule cuts both ways: every clause
// here is a promise every downstream component must keep, and a second copy
// growing on another surface is a trust bug that reads fine in each version
// alone, so it survives review.
//
// Clause -> what makes it true (audited at wire time, 2026-11-25):
//   transcripts saved ............. lb_drafts_<plan>, diagnostic baseline
//   every take, not just the last .. lib/takes.js (drill) + the diagnostic
//                                    baseline's `takes` (ADR-0002 decision A)
//   delivery signals ............... metrics on every stored take
//   grading kept with the answer,
//     for this plan ................ plan-scoped lb_review_<i>_<plan> + the
//                                    plan-stamped provenance event's grading
//   never keep audio ............... no audio field exists anywhere; nothing
//                                    records or uploads audio
//   per-user story bank you can
//     reuse next interview ......... lib/storybank.js + components/StoryBank.js
//                                    ("Keep for this prep" across plans)
//   delete a plan's data, real ..... lib/planData.js deletePlanData, reached
//                                    from components/DataDoors.js
//   survivor rule .................. deletePlan keeps a claim with grounding
//                                    outside the plan; the count is shown
//   resume has its own delete ...... deleteResumeData, second door
//   nothing kept you can't remove .. the three doors (plan, resume, one story)
//
// Do not paraphrase it, do not trim a clause, and do not add a promise here
// before the code keeps it.
export const TRUST_COPY =
  "What we keep: the words you type and say — your confirmed transcripts, every take, not just the last — " +
  "and the delivery signals we read from them, like pace, pauses, and where you restart, plus the grading we " +
  "form from each answer, kept with that answer for this plan. We never keep audio. The answers you build " +
  "stay with you as a personal story bank you can reuse from one interview to the next. You can delete a " +
  "plan's data whenever you want, and the delete is real — but because the story bank is yours across every " +
  "plan, a story that also came up elsewhere stays until you delete that plan too, and your resume has its " +
  "own separate delete. Nothing is kept that you can't remove.";
