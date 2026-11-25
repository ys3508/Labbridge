"use client";

// The data doors (Phase 0) — ADR-0006 made real in the UI.
//
// Two doors, because the records have two owners:
//   1. this prep's data — per plan, erase-strength (purges; no tombstone,
//      nothing re-offered later)
//   2. your resume — a per-user writer (consequence 7), so deleting every prep
//      would otherwise leave resume text on file: consequence 1's failure mode
//      in a new place
// The third door, deleting one story, lives on the story bank itself where the
// stories are.
//
// Confirmation discipline (consequences 3-5 + the amendment's extension): it
// names what is lost WITH COUNTS, names the lost "before" snapshot, states the
// survivor rule for stories grounded elsewhere, and is framed as a loss — never
// as a deterrent, never as a question about why. The register is Neutral (ADR-
// 0007: a disclosure has no evidence to dial on).

import { useState } from "react";
import { deletePlanData, deleteResumeData, planDataSummary, resumeDataSummary } from "@/lib/planData";
import { TRUST_COPY } from "@/lib/trustCopy";

function countLine(summary) {
  const parts = [];
  if (summary.answers) parts.push(`${summary.answers} confirmed answer${summary.answers === 1 ? "" : "s"}`);
  if (summary.takes) parts.push(`${summary.takes} take${summary.takes === 1 ? "" : "s"} and their delivery reads`);
  if (summary.notes) parts.push(`${summary.notes} kept note${summary.notes === 1 ? "" : "s"}`);
  if (summary.claimsDeleted)
    parts.push(`${summary.claimsDeleted} banked stor${summary.claimsDeleted === 1 ? "y" : "ies"}`);
  if (!parts.length) return "There is nothing stored for this prep yet.";
  const last = parts.pop();
  return `${parts.length ? `${parts.join(", ")} and ${last}` : last} go.`;
}

export default function DataDoors({ planKey, onDeleted }) {
  const [open, setOpen] = useState("");
  const [summary, setSummary] = useState(null);
  const [resume, setResume] = useState(null);
  const [resumeGone, setResumeGone] = useState(false);

  const openPlanDoor = () => {
    if (open === "plan") return setOpen("");
    setSummary(planDataSummary(planKey));
    setOpen("plan");
  };

  const openResumeDoor = () => {
    if (open === "resume") return setOpen("");
    setResume(resumeDataSummary());
    setOpen("resume");
  };

  return (
    <section className="space-y-3" aria-label="Your data">
      <div>
        <h2 className="text-sm font-semibold text-slate-950">Your data</h2>
        <p className="mt-1 max-w-prose text-xs leading-relaxed text-ink-soft">{TRUST_COPY}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={openPlanDoor}
          className="text-xs font-semibold text-ink-soft underline underline-offset-2"
        >
          Delete this prep&apos;s data
        </button>
        <button
          type="button"
          onClick={openResumeDoor}
          className="text-xs font-semibold text-ink-soft underline underline-offset-2"
        >
          Delete your resume
        </button>
      </div>

      {open === "plan" && summary && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
          <p className="text-sm leading-relaxed text-ink">{countLine(summary)}</p>
          {summary.baseline && (
            // Consequence 3: the "before" snapshot dies with the delete, and the
            // progress moment built on it dies too. Said as a loss.
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              Your first two answers go with it — the cold ones, from before any of this. That is the
              &ldquo;before&rdquo; we would have measured you against later, so after this there is nothing to
              show you how far you moved.
            </p>
          )}
          {summary.claimsSurviving > 0 && (
            // The survivor rule, stated with its number — the copy promises it,
            // so the user is owed the count rather than the principle.
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              {summary.claimsSurviving} stor{summary.claimsSurviving === 1 ? "y" : "ies"} stay
              {summary.claimsSurviving === 1 ? "s" : ""} in your bank, because you also told{" "}
              {summary.claimsSurviving === 1 ? "it" : "them"} in another prep. Delete that prep too and{" "}
              {summary.claimsSurviving === 1 ? "it goes" : "they go"} as well.
            </p>
          )}
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">
            This is a real delete: it will not come back, and nothing here will offer it to you again.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const result = deletePlanData(planKey);
                setOpen("");
                onDeleted?.({ ...result, summary });
              }}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Delete it
            </button>
            <button
              type="button"
              onClick={() => setOpen("")}
              className="text-xs font-semibold text-ink-soft underline underline-offset-2"
            >
              Keep it
            </button>
          </div>
        </div>
      )}

      {open === "resume" && resume && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
          {resume.present ? (
            <>
              <p className="text-sm leading-relaxed text-ink">
                Your resume text goes — the background every prep reads from, {resume.words} word
                {resume.words === 1 ? "" : "s"} of it.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                After this, the drill can only work from what you say in it; nothing will trace a sentence back
                to your history{resume.claimsDeleted
                  ? `, and ${resume.claimsDeleted} stor${resume.claimsDeleted === 1 ? "y" : "ies"} grounded only in the resume go with it`
                  : ""}
                . Your preps keep their own answers.
              </p>
              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    deleteResumeData();
                    setResumeGone(true);
                    setOpen("");
                  }}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Delete it
                </button>
                <button
                  type="button"
                  onClick={() => setOpen("")}
                  className="text-xs font-semibold text-ink-soft underline underline-offset-2"
                >
                  Keep it
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm leading-relaxed text-ink-soft">There is no resume text on file.</p>
          )}
        </div>
      )}

      {resumeGone && <p className="text-xs leading-relaxed text-ink-soft">Your resume text is deleted.</p>}
    </section>
  );
}
