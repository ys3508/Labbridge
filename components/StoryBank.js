"use client";

// The story bank surface (Phase 0).
//
// Why it exists: the approved trust copy says "the answers you build stay with
// you as a personal story bank you can reuse from one interview to the next."
// Storybank made that true in STORAGE (claims are per-user and survive a plan
// delete when grounded elsewhere) but nothing could read it, so the "you can
// reuse" half was copy without a mechanism. This is the mechanism — and, with
// the per-claim erase below, ADR-0006's third door.
//
// Only answers the user actually said out loud appear (tier 3+). Tier 1-2 are
// raw material — resume lines and dig sparks — not answers they built, and
// surfacing them here would read as "your bank" for words they never spoke.

import { useState } from "react";
import { TIERS } from "@/lib/storybank";

function tierLabel(tier) {
  if (tier >= TIERS.SURVIVED_PUSHBACK) return "held up under pushback";
  return "said aloud";
}

export default function StoryBank({ claims = [], currentPlanId = "", onReuse, onErase }) {
  const [confirming, setConfirming] = useState("");
  const [reused, setReused] = useState({});

  const spoken = claims
    .filter((claim) => (claim?.tier || 0) >= TIERS.SAID_ALOUD)
    .filter((claim) => String(claim?.text || "").trim());

  // Split by grounding, not by recency: "from this prep" is what the current
  // plan observed, "from earlier preps" is the part that makes the cross-
  // interview promise real. A claim grounded in both belongs to this prep.
  const here = spoken.filter((claim) =>
    (claim.events || []).some((event) => event.plan_id === currentPlanId)
  );
  const earlier = spoken.filter(
    (claim) => !(claim.events || []).some((event) => event.plan_id === currentPlanId)
  );

  const Row = ({ claim, fromEarlier }) => (
    <li className="rounded-lg border border-slate-200 bg-white px-3 py-2">
      <p className="text-sm leading-relaxed text-ink">{claim.text}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="t-label text-ink-faint">{tierLabel(claim.tier)}</span>
        {fromEarlier && onReuse && (
          <button
            type="button"
            onClick={() => {
              onReuse(claim);
              setReused((prev) => ({ ...prev, [claim.id]: true }));
            }}
            disabled={Boolean(reused[claim.id])}
            className="text-xs font-semibold text-brand-700 underline underline-offset-2 disabled:no-underline disabled:opacity-60"
          >
            {reused[claim.id] ? "Kept for this prep" : "Keep for this prep"}
          </button>
        )}
        {onErase && (
          <button
            type="button"
            onClick={() => setConfirming(confirming === claim.id ? "" : claim.id)}
            className="text-xs text-ink-faint underline underline-offset-2"
          >
            Delete this story
          </button>
        )}
      </div>
      {confirming === claim.id && (
        // Loss, not deterrent, and no "why?" (ADR-0006 consequence 5).
        <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2">
          <p className="text-xs leading-relaxed text-ink-soft">
            This removes the story and every record of where it came from, in every prep. It will not come back,
            and nothing here will offer it to you again.
          </p>
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onErase(claim);
                setConfirming("");
              }}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Delete it
            </button>
            <button
              type="button"
              onClick={() => setConfirming("")}
              className="text-xs font-semibold text-ink-soft underline underline-offset-2"
            >
              Keep it
            </button>
          </div>
        </div>
      )}
    </li>
  );

  return (
    <section className="space-y-3" aria-label="Your story bank">
      <div>
        <h2 className="text-sm font-semibold text-slate-950">Your story bank</h2>
        <p className="mt-1 max-w-prose text-xs leading-relaxed text-ink-soft">
          Answers you&apos;ve said out loud, kept with you rather than with one prep. They are here the next time
          you interview.
        </p>
      </div>

      {!spoken.length ? (
        <p className="text-sm text-ink-faint">
          Nothing here yet — an answer lands in the bank when you bank it in a question: a full take, the push
          answered, and your tap.
        </p>
      ) : (
        <div className="space-y-4">
          {here.length > 0 && (
            <div className="space-y-2">
              <h3 className="t-label text-ink-faint">From this prep</h3>
              <ul className="space-y-2">
                {here.map((claim) => (
                  <Row key={claim.id} claim={claim} fromEarlier={false} />
                ))}
              </ul>
            </div>
          )}
          {earlier.length > 0 && (
            <div className="space-y-2">
              <h3 className="t-label text-ink-faint">From earlier preps</h3>
              <ul className="space-y-2">
                {earlier.map((claim) => (
                  <Row key={claim.id} claim={claim} fromEarlier />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
