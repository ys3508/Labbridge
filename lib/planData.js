import { deletePlanNotes, getNotes } from "./drillNotes.js";
import { GEN_CACHE_PREFIX, GEN_INFLIGHT_KEY, planKey as planKeyForSeq } from "./planKey.js";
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
//   - the cached generated plan itself (`lb_gen_<payload-hash>`), identified by
//     the plan it holds rather than by its key
// Erase-strength, per the amendment's consequence 6: it purges. No tombstone,
// nothing re-offered later.
//
// The resume is NOT in that scope. It is a per-user writer (consequence 7), so
// it gets its own door: deleteResumeData().

// Almost every plan-scoped browser record ends in the plan key, because
// PlanView derives it through scopedPlanKey(prefix, seq) -> `${prefix}_${planKey}`
// (lib/planKey.js — shared with this module, so writer and deleter cannot drift
// apart). Sweeping by that suffix is deliberate: a new scopedPlanKey prefix
// added later is covered without editing this list, which is the failure mode
// ADR-0006 consequence 1 calls "silent survivors".
//
// The generation cache is the ONE exception, and it was a silent survivor until
// 2026-11-27: `lb_gen_<hash of the request payload>` is written before a plan
// exists (so a refresh doesn't re-bill an Opus call), and its key says nothing
// about the plan. It holds the whole generated plan, so leaving it meant the
// restore gate offered a deleted prep's plan straight back — against the door's
// own "nothing here will offer it to you again". It is swept by the plan it
// HOLDS instead, with the same derivation the writer used.
function planScopedKeys(storage, planKey) {
  return storage.keys().filter((key) => key === planKey || key.endsWith(`_${planKey}`));
}

// What the OTHER plan-scoped records are, in words, so the confirmation can
// name them (ADR-0006 consequence 3) instead of counting keys at the user.
// Order is the order they are spoken in. `null` means "already named by one of
// the counted items, or a flag with nothing of the user's in it":
//   lb_drafts   -> counted as answers        lb_draftmeta -> their timestamps
//   lb_banked   -> a flag on counted stories lb_briefed   -> a flag
// A prefix that is in neither list is NOT dropped silently: it comes back as
// `unlabeled`, the confirmation says so in general terms, and a zero-API lock
// fails the build until someone gives it words. That is consequence 1 applied
// to the copy rather than to the storage.
const PLAN_RECORD_LABELS = [
  ["lb_moments", "where you were in each task"],
  ["lb_notes", "your task notes"],
  ["lb_checks", "your self-checks"],
  ["lb_review", "the grading kept with those answers"],
  ["lb_chat", "what you asked the assistant"],
  ["lb_materials", "the materials generated for you"],
  ["lb_canon", "the worked-example world they are set in"],
  ["lb_time", "your time on each task"],
  ["lb_trims", "what you marked as already known"],
  ["lb_feedback", "what you told us helped"],
  ["lb_drafts", null],
  ["lb_draftmeta", null],
  ["lb_banked", null],
  ["lb_briefed", null],
  // Not a localStorage key at all: `lb_drill_<planKey>` is the plan IDENTITY
  // handed to drillNotes and stamped on storybank events. Those live in their
  // own global stores with their own deleters (deletePlanNotes / deletePlan),
  // and the notes are already counted. Listed so the coverage lock can see it
  // was considered rather than forgotten.
  ["lb_drill", null],
];

// `lb_chat_3_lb_progress_x` -> `lb_chat`; the done set is the bare plan key.
function recordPrefix(key, planKey) {
  if (key === planKey) return "done";
  return key.slice(0, key.length - `_${planKey}`.length).replace(/_\d+$/, "");
}

export function planRecordLabels(storage, planKey) {
  const labels = [];
  const unlabeled = [];
  const prefixes = new Set(planScopedKeys(storage, planKey).map((key) => recordPrefix(key, planKey)));
  if (prefixes.has("done")) labels.push("which tasks you marked done");
  PLAN_RECORD_LABELS.forEach(([prefix, label]) => {
    if (label && prefixes.has(prefix)) labels.push(label);
  });
  const known = new Set(["done", ...PLAN_RECORD_LABELS.map(([prefix]) => prefix)]);
  prefixes.forEach((prefix) => {
    if (!known.has(prefix)) unlabeled.push(prefix);
  });
  return { labels, unlabeled: unlabeled.sort() };
}

export function genCacheKeysForPlan(storage, planKey) {
  return storage.keys().filter((key) => {
    if (!key.startsWith(GEN_CACHE_PREFIX) || key === GEN_INFLIGHT_KEY) return false;
    const seq = readJson(storage, key)?.plan?.learningSequence;
    if (!Array.isArray(seq) || !seq.length) return false;
    return planKeyForSeq(seq) === planKey;
  });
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
  const { labels, unlabeled } = planRecordLabels(storage, planKey);
  const cachedPlans = genCacheKeysForPlan(storage, planKey);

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
    records: planScopedKeys(storage, planKey).length + cachedPlans.length,
    // Named separately because the confirmation owes it its own clause: this is
    // the generated plan, and while it survived, the restore gate re-offered it.
    cachedPlans: cachedPlans.length,
    // The working state, in words. Without these the confirmation could say
    // "there is nothing stored for this prep yet" while the delete removed a
    // dozen records and the receipt said so — the surface contradicting itself
    // on the one question it exists to answer honestly.
    otherRecords: labels,
    unlabeledRecords: unlabeled,
  };
}

export function deletePlanData(planKey, options = {}) {
  if (!planKey) throw new Error("deletePlanData requires a planKey.");
  const storage = storageFor(options);
  const drillKey = drillKeyFor(planKey);

  const cachedPlans = genCacheKeysForPlan(storage, planKey);
  const keys = [...planScopedKeys(storage, planKey), ...cachedPlans];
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
    cachedPlans: cachedPlans.length,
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
  { writer: "saveGenCache (lb_gen_<payload-hash>)", deleter: "deletePlanData/genCacheKeysForPlan" },
  { writer: "lb_intake_last.resume", deleter: "deleteResumeData" },
];

export function assertPlanDataDeleteCoverage() {
  const missing = PLAN_DATA_WRITER_DELETERS.filter((entry) => !entry.deleter);
  return { ok: missing.length === 0, missing };
}
