import { deletePlanNotes, getNotes } from "./drillNotes.js";
import { deletePlan, deleteResume, getClaims, storybankState } from "./storybank.js";
import { countTakes, deletePlanTakes } from "./takes.js";

// Plan-data deletion (ADR-0006 — "a user can delete a plan's data, and the
// delete is real") and the summary the confirmation copy is built from.
//
// Why a lib and not a handler inside the component: ADR-0006's checker rule is
// "fail the build on a writer with no corresponding delete." That rule can only
// be checked against ONE statement of what a plan wrote. This module is that
// statement; `scripts/check-fixtures.mjs` locks it.
//
// Scope of a plan delete (ADR-0006 + the 2026-07-18 storybank amendment):
//   - every plan-scoped browser record  — drafts, draft meta, moments, checks,
//     notes, banked marks, trims, time, feedback, chat, materials, canon, the
//     done set, and the plan-scoped coach review
//   - retained takes + their delivery metrics and disfluency marks (ADR-0002)
//   - drill notes for the plan
//   - storybank provenance events stamped with the plan, their grading, and any
//     claim left with zero surviving events (the survivor rule)
//   - the diagnostic baseline — the "before" snapshot — when it belongs to this
//     plan
// Erase-strength, per the amendment's consequence 6: it purges. No tombstone,
// nothing re-offered later.
//
// The resume is NOT in that scope. It is a per-user writer (consequence 7), so
// it gets its own door: deleteResumeData().

// Every plan-scoped browser record ends in the plan key, because PlanView
// derives all of them through scopedPlanKey(prefix, seq) -> `${prefix}_${planKey}`.
// Sweeping by that suffix is deliberate: a new scopedPlanKey prefix added later
// is covered without editing this list, which is the failure mode ADR-0006
// consequence 1 calls "silent survivors".
function planScopedKeys(storage, planKey) {
  return storage.keys().filter((key) => key === planKey || key.endsWith(`_${planKey}`));
}

function browserStorageAdapter() {
  if (typeof localStorage === "undefined") return null;
  return {
    keys: () => {
      const out = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key) out.push(key);
      }
      return out;
    },
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key),
  };
}

function memoryStorageAdapter(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    keys: () => [...map.keys()],
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

export function createPlanDataStorage(initial) {
  return memoryStorageAdapter(initial);
}

function storageFor(options = {}) {
  return options.storage || browserStorageAdapter() || memoryStorageAdapter();
}

// storybank, drillNotes and takes each read their injected store from
// `options.store`. Passing one options object straight through would hand all
// three the SAME store — fine in the browser (each has its own localStorage
// key) but wrong anywhere a store is injected, which is every zero-API check.
// So each module gets its own bag.
const bankOpts = (options = {}) => options.storybank || {};
const notesOpts = (options = {}) => options.notes || {};
const takesOpts = (options = {}) => options.takes || {};

// The drill's storybank plan_id and drill-notes planKey (SpeakPanel banks with
// `plan_id: drillKey`). Derived in one place so a delete can never miss by
// deriving it differently from the writer.
export function drillKeyFor(planKey) {
  return planKey ? `lb_drill_${planKey}` : "";
}

function readJson(storage, key) {
  try {
    return JSON.parse(storage.getItem(key) || "null");
  } catch {
    return null;
  }
}

// A plan claims the diagnostic baseline the first time its workspace opens.
// The baseline is written before any plan exists (it IS what the plan is built
// from), so without a stamp a delete could not tell whose "before" snapshot it
// was holding — and deleting another plan's baseline is the same silent harm as
// keeping this one.
export function claimDiagnosticBaseline(planKey, options = {}) {
  if (!planKey) return { claimed: false };
  const storage = storageFor(options);
  const intake = readJson(storage, "lb_intake_last");
  if (!intake || !intake.diagnostic) return { claimed: false };
  if (intake.diagnostic.planKey) return { claimed: intake.diagnostic.planKey === planKey };
  storage.setItem(
    "lb_intake_last",
    JSON.stringify({ ...intake, diagnostic: { ...intake.diagnostic, planKey } })
  );
  return { claimed: true };
}

function baselineBelongsTo(storage, planKey) {
  const intake = readJson(storage, "lb_intake_last");
  const diagnostic = intake?.diagnostic;
  if (!diagnostic) return false;
  const answered = Boolean(diagnostic.q1 || diagnostic.q2 || diagnostic.q2Skipped);
  return answered && diagnostic.planKey === planKey;
}

// What the confirmation names. ADR-0006 consequence 3 + the amendment's
// extension: the lost "before" snapshot and the lost claims WITH THEIR COUNT,
// framed as a loss, never as a deterrent, and never as a question about why.
export function planDataSummary(planKey, options = {}) {
  if (!planKey) return null;
  const storage = storageFor(options);
  const drillKey = drillKeyFor(planKey);
  const drafts = readJson(storage, `lb_drafts_${planKey}`) || {};
  const planClaims = getClaims({ planId: drillKey }, bankOpts(options));
  const dying = planClaims.filter((claim) =>
    (claim.events || []).every((event) => event.plan_id === drillKey)
  );

  return {
    planKey,
    drillKey,
    answers: Object.values(drafts).filter((text) => String(text || "").trim()).length,
    takes: countTakes(planKey, takesOpts(options)),
    notes: getNotes(drillKey, {}, notesOpts(options)).length,
    claimsDeleted: dying.length,
    // The survivor rule, stated: a story with grounding outside this plan stays
    // until that plan goes too. The copy promises exactly this, so the number
    // has to be real and shown, not implied.
    claimsSurviving: planClaims.length - dying.length,
    baseline: baselineBelongsTo(storage, planKey),
    records: planScopedKeys(storage, planKey).length,
  };
}

export function deletePlanData(planKey, options = {}) {
  if (!planKey) throw new Error("deletePlanData requires a planKey.");
  const storage = storageFor(options);
  const drillKey = drillKeyFor(planKey);

  const keys = planScopedKeys(storage, planKey);
  keys.forEach((key) => storage.removeItem(key));

  const takes = deletePlanTakes(planKey, takesOpts(options));
  const notes = deletePlanNotes(drillKey, notesOpts(options));
  const bank = deletePlan(drillKey, bankOpts(options));

  let baseline = false;
  if (baselineBelongsTo(storage, planKey)) {
    const intake = readJson(storage, "lb_intake_last") || {};
    const rest = { ...intake };
    delete rest.diagnostic;
    storage.setItem("lb_intake_last", JSON.stringify(rest));
    baseline = true;
  }

  return {
    records: keys.length,
    takes: takes.removedTakes,
    notes: notes.removedNotes,
    events: bank.removedEvents,
    claims: bank.removedClaims,
    baseline,
  };
}

// The resume door (ADR-0006 consequence 7). The resume rides in lb_intake_last
// so dig can trace a sentence to real history; deleting every plan leaves it
// behind, which is consequence 1's failure mode in a new place.
export function resumeDataSummary(options = {}) {
  const storage = storageFor(options);
  const intake = readJson(storage, "lb_intake_last");
  const text = String(intake?.resume || "").trim();
  const bank = storybankState(bankOpts(options));
  const resumeClaims = getClaims({ source: "lifted-from-resume" }, bankOpts(options)).filter((claim) =>
    (claim.events || []).every((event) => event.plan_id == null)
  );
  return {
    present: Boolean(text) || Boolean(bank.resume),
    words: text ? text.split(/\s+/).filter(Boolean).length : 0,
    claimsDeleted: resumeClaims.length,
  };
}

export function deleteResumeData(options = {}) {
  const storage = storageFor(options);
  const intake = readJson(storage, "lb_intake_last");
  let removedText = false;
  if (intake && intake.resume) {
    const rest = { ...intake };
    delete rest.resume;
    storage.setItem("lb_intake_last", JSON.stringify(rest));
    removedText = true;
  }
  const bank = deleteResume(bankOpts(options));
  return { removedText, events: bank.removedEvents, claims: bank.removedClaims };
}

// Writer -> deleter coverage for the records this module owns the delete of.
// Same shape as the storybank/drill-notes assertions so the checker reads one
// rule, not three.
export const PLAN_DATA_WRITER_DELETERS = [
  { writer: "scopedPlanKey:*", deleter: "deletePlanData" },
  { writer: "planKey (done set)", deleter: "deletePlanData" },
  { writer: "saveTakes", deleter: "deletePlanData/deletePlanTakes" },
  { writer: "addNote", deleter: "deletePlanData/deletePlanNotes" },
  { writer: "bankClaim:provenanceEvent", deleter: "deletePlanData/deleteResumeData" },
  { writer: "attachGrading", deleter: "deletePlanData" },
  { writer: "diagnostic baseline", deleter: "deletePlanData" },
  { writer: "lb_intake_last.resume", deleter: "deleteResumeData" },
];

export function assertPlanDataDeleteCoverage() {
  const missing = PLAN_DATA_WRITER_DELETERS.filter((entry) => !entry.deleter);
  return { ok: missing.length === 0, missing };
}
