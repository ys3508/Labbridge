// CI smoke: fixtures parse with the buildPayload shape, and the static checker
// passes a healthy Shift-1 module (teaching prose may say "learn about") while
// flagging pointer-style assignments. Zero API. Run: npm run check
import fs from "node:fs";
import { checkModule, checkPlan } from "../lib/moduleCheck.js";
import { diagnosticFingerprint, triageRestoreDecision } from "../lib/triage.js";
import {
  receiptMatchesSource,
  shouldAcknowledgeQ2Reset,
  shouldReuseFingerprint,
  stableFingerprint,
} from "../lib/textFingerprint.js";
import {
  SOURCES,
  TIERS,
  assertStorybankDeleteCoverage,
  attachGrading,
  bankClaim,
  createStorybankStore,
  deletePlan,
  deleteResume,
  getClaims,
  getGrading,
  tierOf,
} from "../lib/storybank.js";
import {
  addNote,
  assertDrillNotesDeleteCoverage,
  createDrillNotesStore,
  deleteNote,
  deletePlanNotes,
  getNotes,
} from "../lib/drillNotes.js";
import {
  assertTakesDeleteCoverage,
  createTakesStore,
  deletePlanTakes,
  getTakes,
  saveTakes,
} from "../lib/takes.js";
import {
  assertPlanDataDeleteCoverage,
  claimDiagnosticBaseline,
  createPlanDataStorage,
  deletePlanData,
  deleteResumeData,
  drillKeyFor,
  genCacheKeysForPlan,
  planDataSummary,
  planRecordLabels,
  resumeDataSummary,
} from "../lib/planData.js";
import { buildCheatsheetMarkdown } from "../lib/cheatsheet.js";
import { planKey as libPlanKey } from "../lib/planKey.js";
import { computeMetrics, formatDeliveryMetrics, nextTakeNumber } from "../lib/delivery.js";
import { TRUST_COPY } from "../lib/trustCopy.js";

let failures = 0;
const fail = (msg) => { console.error("✗", msg); failures++; };
const ok = (msg) => console.log("✓", msg);

// Plan-input fixtures (the golden-*-input.json set) get the payload-shape check.
// Other fixtures (e.g. coach eval cases) are validated separately below.
for (const f of fs.readdirSync("fixtures").filter((x) => x.endsWith("-input.json"))) {
  const p = JSON.parse(fs.readFileSync(`fixtures/${f}`, "utf8"));
  if (p.background && p.target && p.goals && p.timeline) ok(`${f} parses with payload shape`);
  else fail(`${f} missing payload sections`);
}

const healthy = {
  concept: { explanation: "Here you learn about enrollment spans. Read about the claims lifecycle. ".repeat(8) },
  workedExample: { setup: "Patient 104: continuous enrollment Jan-Dec, two E11 claims, one metformin fill, one endocrinology visit in May." },
  task: {
    title: "Data orientation memo",
    managerRequest: "Your RWE lead says: profile this extract.",
    givenInputs: ["claims_sample.csv"],
    steps: ["Profile tables", "Trace a patient", "List limitations"],
    deliverable: "One-page memo", doneWhen: "Counts reproduce", stakeholders: "RWE lead",
  },
  selfCheck: { criteria: ["a", "b", "c"], redFlags: ["x"] },
};
const bad = structuredClone(healthy);
bad.task.steps = ["Find a dataset online", "Simulate your own claims"];

if (checkModule(healthy, 0).filter((x) => x.severity === "error").length === 0) ok("healthy module passes (teaching prose may say 'learn about')");
else fail("healthy module flagged");
if (checkModule(bad, 0).some((x) => x.code === "banned_phrase")) ok("pointer-style assignment flagged");
else fail("bad assignment not flagged");

const interviewMap = {
  learningSequence: [
    { section: "fit", tag: "start_here", why: "JD: role asks for stakeholder summaries", concept: healthy.concept, workedExample: healthy.workedExample, task: healthy.task, selfCheck: healthy.selfCheck },
    { section: "capability", tag: "", why: "JD: cohort definitions", concept: healthy.concept, workedExample: healthy.workedExample, task: healthy.task, selfCheck: healthy.selfCheck },
    { section: "judgment", tag: "blind_spot", why: "Diagnostic: missed limitations", concept: healthy.concept, workedExample: healthy.workedExample, task: healthy.task, selfCheck: healthy.selfCheck },
  ],
};
const badInterviewMap = structuredClone(interviewMap);
badInterviewMap.learningSequence[0].tag = "";
badInterviewMap.learningSequence[1].why = "";

if (checkPlan(interviewMap, { purpose: "interview" }).findings.filter((x) => x.severity === "error").length === 0) ok("healthy interview map passes map rules");
else fail("healthy interview map flagged");
const badFindings = checkPlan(badInterviewMap, { purpose: "interview" }).findings;
if (badFindings.some((x) => x.code === "interview_start_here_count") && badFindings.some((x) => x.code === "interview_missing_receipt")) ok("bad interview map flags start_here and missing receipt");
else fail("bad interview map did not flag map rules");

// Coach axis separation (drill spec fork 4). The verdict itself is a paid eval;
// here we lock the two things a zero-API run can prove: the L2 reference case
// stays well-formed (strong substance, weak delivery), and the axis-separation
// rule cannot silently vanish from the coach prompt.
const l2 = JSON.parse(fs.readFileSync("fixtures/coach-axis-l2.json", "utf8"));
if (l2.draft && l2.expected?.substance === "met" && l2.expected?.delivery === "thin") ok("L2 axis fixture well-formed (strong substance, weak delivery)");
else fail("L2 axis fixture malformed");
const coachPrompt = fs.readFileSync("app/api/coach/route.js", "utf8");
if (/AXIS SEPARATION/.test(coachPrompt) && /never lower the SUBSTANCE/i.test(coachPrompt)) ok("coach prompt keeps the spoken-answer axis-separation rule");
else fail("coach prompt lost the axis-separation rule");

// Multi-turn coach (drill Phase 2). Locks: the route parses an optional `turns`
// payload and renders the rehearsal exchange; the single-draft contract stays
// byte-intact for existing callers (diagnostic, typed drafts); the exchange rule
// judges the whole exchange with the survival read on the post-push answer; and
// the drill's delivery metrics stay delivery-only (axis separation's channel).
if (/body\?\.turns/.test(coachPrompt) && /THE REHEARSAL EXCHANGE/.test(coachPrompt)) ok("coach route accepts the multi-turn rehearsal payload");
else fail("coach route lost the multi-turn rehearsal payload");
if (/THE DRAFT:/.test(coachPrompt) && /Nothing to review — the draft is empty\./.test(coachPrompt)) ok("coach route keeps the single-draft contract for existing callers");
else fail("coach route broke the single-draft contract");
if (/REHEARSAL EXCHANGE: when the input contains one/.test(coachPrompt) && /SURVIVED the push/.test(coachPrompt) && /FOLDED/.test(coachPrompt)) ok("coach prompt judges the whole exchange with the survival read");
else fail("coach prompt lost the exchange/survival rule");
if (/REHEARSAL DELIVERY METRICS/.test(coachPrompt) && /ONLY for delivery judgments/.test(coachPrompt)) ok("coach prompt keeps rehearsal metrics delivery-only");
else fail("coach prompt lost the rehearsal-metrics delivery-only rule");
const planViewSrc = fs.readFileSync("components/PlanView.js", "utf8");
if (/REHEARSAL DELIVERY METRICS/.test(planViewSrc) && /never critique a speed you did not observe/.test(planViewSrc)) ok("drill Score beat sends delivery metrics mode-scoped");
else fail("drill Score beat lost the mode-scoped delivery-metrics channel");

// The push (drill Phase 3). Locks: the push route keeps the no-invented-facts
// hard line (the spark stance's one hard line, generalized to the interviewer's
// voice) and a working fallback; the panel enforces ONE push per take in code;
// demo mode has a canned push so the drill can't leak a paid call (#58's class);
// and the Score beat actually ships the exchange to the coach.
const pushRoute = fs.readFileSync("app/api/push/route.js", "utf8");
if (/NEVER invent facts/.test(pushRoute) && /manufacturing new claims is forbidden/i.test(pushRoute)) ok("push prompt keeps the no-invented-facts hard line");
else fail("push prompt lost the no-invented-facts hard line");
if (/FALLBACK_PUSH/.test(pushRoute) && /degraded: true/.test(pushRoute)) ok("push route degrades to a static push, not a dead drill");
else fail("push route lost its honest fallback");
if (/exactly ONE pushback/.test(pushRoute) && /No escalation/.test(pushRoute)) ok("push prompt is one-shot, no escalation (G6 stays out of v1)");
else fail("push prompt lost the one-shot/no-escalation rule");
if (/pushBusy \|\| pushText/.test(planViewSrc)) ok("speak panel enforces one push per take in code");
else fail("speak panel lost the one-push-per-take guard");
const mockSrc = fs.readFileSync("lib/mockResponses.js", "utf8");
if (/\/api\/push/.test(mockSrc)) ok("demo mode mocks /api/push (no paid-call leak)");
else fail("demo mode does not mock /api/push — paid-call leak");
if (/\/api\/condense/.test(mockSrc)) ok("demo mode mocks /api/condense (no paid-call leak)");
else fail("demo mode does not mock /api/condense — paid-call leak");
if (/speakSignal\?\.turns\?\.length \? \{ turns: speakSignal\.turns \}/.test(planViewSrc)) ok("Score beat ships the exchange turns to the coach");
else fail("Score beat does not ship exchange turns");

// Dig UI (drill Phase 4, rulings B/C/D). Locks: the assist route carries both
// output-shape instructions (keywords = unassembled; full = assembled, nothing
// invented at either level) and the cross-question notes line; the toggle is
// labeled by OUTPUT SHAPE, defaults to keywords, and the per-tap empty guard's
// exact honest line exists — a bullet with no substance is told so, not filled.
const assistSrc = fs.readFileSync("app/api/assist/route.js", "utf8");
if (/DIG OUTPUT SHAPE: Full sentences/.test(assistSrc) && /DIG OUTPUT SHAPE: Keywords/.test(assistSrc) && /nothing invented at either encoding level/i.test(assistSrc)) ok("assist prompt carries both dig output shapes, provenance-gated");
else fail("assist prompt lost a dig output-shape instruction");
if (/THEIR NOTES \(this and earlier questions/.test(assistSrc)) ok("assist context supports cross-question note retrieval (ruling C)");
else fail("assist context lost cross-question note retrieval");
if (/"Keywords"/.test(planViewSrc) && /"Full sentences"/.test(planViewSrc) && /=== "full" \? "full" : "keywords"/.test(planViewSrc)) ok("dig toggle is output-shape labeled and defaults to keywords");
else fail("dig toggle lost its output-shape labels or keywords default");
if (/Nothing to build from yet — answer the hint first\./.test(planViewSrc) && /Say this in English/.test(planViewSrc)) ok("dig strip keeps the per-tap empty guard + the per-item tap (ruling B)");
else fail("dig strip lost the empty guard or the Say-this-in-English tap");
if (/buildDigNotesContext/.test(planViewSrc)) ok("dig strip and assistant share one cross-question notes formatter");
else fail("cross-question notes formatter missing");

// Tap-to-notes (drill Phase 5). Zero-API locks: the notes store is plan-scoped
// and delete-covered; the condense route has the free empty guard before the
// model path, keeps the never-invent rule, and degrades to an empty note set.
const notesStore = createDrillNotesStore();
const firstNote = addNote(
  { planKey: "plan-alpha", taskIndex: 1, text: "I defined the cohort with E11 diagnosis codes and enrollment dates.", source: "condense" },
  { store: notesStore, timestamp: "2026-07-18T01:00:00.000Z" }
);
addNote(
  { planKey: "plan-alpha", taskIndex: 2, text: "I would explain limitations before showing counts.", source: "condense" },
  { store: notesStore, timestamp: "2026-07-18T01:01:00.000Z" }
);
addNote(
  { planKey: "plan-beta", taskIndex: 1, text: "This belongs to a different plan.", source: "condense" },
  { store: notesStore, timestamp: "2026-07-18T01:02:00.000Z" }
);
if (getNotes("plan-alpha", {}, { store: notesStore }).length === 2 && getNotes("plan-alpha", { taskIndex: 1 }, { store: notesStore })[0]?.id === firstNote.id) ok("drillNotes round-trips plan-scoped notes in order");
else fail("drillNotes did not round-trip plan-scoped notes");
deleteNote("plan-alpha", firstNote.id, { store: notesStore });
if (getNotes("plan-alpha", {}, { store: notesStore }).length === 1) ok("drillNotes deletes one note by id");
else fail("drillNotes did not delete one note by id");
deletePlanNotes("plan-alpha", { store: notesStore });
if (!getNotes("plan-alpha", {}, { store: notesStore }).length && getNotes("plan-beta", {}, { store: notesStore }).length === 1) ok("drillNotes deletePlanNotes cascades only the target plan");
else fail("drillNotes deletePlanNotes did not stay plan-scoped");
if (assertDrillNotesDeleteCoverage().ok) ok("drillNotes writers all declare deleters (ADR-0006 debt #4)");
else fail("drillNotes writer/deleter coverage is incomplete");
const condenseRoute = fs.readFileSync("app/api/condense/route.js", "utf8");
if (/if \(!text\) return Response\.json\(\{ error: "Nothing to condense\." \}, \{ status: 400 \}\)/.test(condenseRoute) && condenseRoute.indexOf("if (!text)") < condenseRoute.indexOf("client.messages.create")) ok("condense route has a free empty-text 400 guard before the model call");
else fail("condense route lost the free empty-text guard");
if (/NEVER invent a bullet/.test(condenseRoute) && /return \[\]/.test(condenseRoute)) ok("condense prompt keeps the never-invent/empty-substance rule");
else fail("condense prompt lost the never-invent rule");
if (/bullets: \[\], degraded: true/.test(condenseRoute)) ok("condense route degrades to empty bullets instead of fabricated notes");
else fail("condense route lost its honest degraded fallback");

// Cheatsheet and cost note (drill Phases 7-8). The cheatsheet is pure assembly:
// it renders only passed notes/claims and exports Markdown; the cost note is a
// static bundle disclosure, not a running meter.
const cheatsheetSrc = fs.readFileSync("components/Cheatsheet.js", "utf8");
if (!/fetch\s*\(/.test(cheatsheetSrc) && !/mockResponses/.test(cheatsheetSrc)) ok("Cheatsheet is pure render: no fetch and no mockResponses dependency");
else fail("Cheatsheet is not pure render");
if (/Nothing banked here yet\./.test(cheatsheetSrc) && /data:text\/markdown/.test(cheatsheetSrc)) ok("Cheatsheet has honest empty sections and Markdown export");
else fail("Cheatsheet lost its empty-state or Markdown export");
const costNoteSrc = fs.readFileSync("components/DrillCostNote.js", "utf8");
if (/about a cent/.test(costNoteSrc) && /not metered per take/.test(costNoteSrc)) ok("DrillCostNote discloses the bundle-cost posture");
else fail("DrillCostNote lost the bundle-cost disclosure");
if (!/running total/i.test(costNoteSrc) && !/per-drill/i.test(costNoteSrc) && !/current cost/i.test(costNoteSrc)) ok("DrillCostNote has no per-drill running total");
else fail("DrillCostNote introduced a per-drill running total");

// Phases 5-8 WIRING (CC integration of the reviewed Codex seams). Locks: the
// keep-tap has an honest empty result; the banking gate is ruling A verbatim
// (take + push response + explicit tap) and interview done-marking keys on
// banked, not draft existence; the badge renders only on the coach's own
// survival verdict; the make-it-yours recommendation is visible at banking time
// (spark-stance obligation); and the cheatsheet + cost note are actually mounted.
if (/Keep as notes/.test(planViewSrc) && /Nothing to condense yet — say more first\./.test(planViewSrc)) ok("keep-tap wired with an honest empty-condense result");
else fail("keep-tap missing or lost its honest empty result");
if (/\(draft \|\| ""\)\.trim\(\) && \(exchange\?\.pushText \|\| ""\) && \(exchange\?\.pushResponse \|\| ""\)\.trim\(\)/.test(planViewSrc)) ok("banking gate is ruling A: full take + push response + explicit tap");
else fail("banking gate lost the ruling-A condition");
if (/purpose === "interview" \? banked\[i\] : \(drafts\[i\] \|\| ""\)\.trim\(\)/.test(planViewSrc)) ok("interview done-marking keys on banked, not draft existence");
else fail("interview done-marking is not gated on banked");
if (/taskBanked\.survived &&/.test(planViewSrc) && /\/surviv\/i\.test\(review\.overall/.test(planViewSrc)) ok("the survived badge is verdict-backed, never existence-backed");
else fail("the survived badge is not verdict-backed");
if (/make it yours before the room hears it/.test(planViewSrc)) ok("make-it-yours recommendation visible at banking time (spark stance)");
else fail("make-it-yours recommendation missing at banking time");
if (/<Cheatsheet/.test(planViewSrc) && /<DrillCostNote/.test(planViewSrc)) ok("cheatsheet and cost note are mounted in the workspace");
else fail("cheatsheet or cost note not mounted");
if (/bankClaim\(\{/.test(planViewSrc) && /SOURCES\.SAID_ALOUD/.test(planViewSrc) && /SOURCES\.SURVIVED_PUSHBACK/.test(planViewSrc)) ok("banking writes storybank events (said-aloud; survived only with the verdict)");
else fail("banking does not write storybank events");

// Dig spark stance (revise/2026-07-18-dig-spark-stance.md — supersedes 886fe43's
// dig Rules 1 & 2). Zero-API lock: the interview-dig prompt now OFFERS sparks and
// keeps the one hard line (never assert an unclaimed fact as the user's history),
// and must NOT carry the reversed "sentences must trace to their material" ban.
const assistPrompt = fs.readFileSync("app/api/assist/route.js", "utf8");
if (/spark stance/i.test(assistPrompt) && /NEVER ASSERT AN UNCLAIMED FACT/i.test(assistPrompt)) ok("assist prompt keeps the dig spark stance + the one hard line");
else fail("assist prompt lost the dig spark stance or the one hard line");
if (!/SENTENCES must come from THEM/i.test(assistPrompt) && !/must trace to something they actually/i.test(assistPrompt)) ok("assist prompt dropped the superseded 'sentences must trace' ban");
else fail("assist prompt still carries the superseded 'sentences must trace' ban");

// ADR-0005 (freeze on mic). Two zero-API locks so a CLOSED gate cannot re-open
// into prose: 10s is a NAMED constant (§5 — "the number most likely to be
// wrong"), and the freeze lifeline — the ADR's own named reference test case for
// tone-dial coverage of static strings — keeps BOTH a gentle and a neutral
// register. If a freeze-path string ever loses its dial coverage, this fails.
const voiceSrc = fs.readFileSync("components/VoiceInput.js", "utf8");
if (/FREEZE_MS\s*=\s*10000/.test(voiceSrc)) ok("freeze threshold is a named 10s constant (ADR-0005 §5)");
else fail("freeze threshold is not a named 10s constant (ADR-0005 §5)");
if (/No rush/.test(voiceSrc) && /Pick the thread back up/.test(voiceSrc)) ok("freeze lifeline keeps both gentle and neutral registers (ADR-0005 dial coverage)");
else fail("freeze lifeline lost a tone register (ADR-0005 dial coverage)");

// Triage stale-restore fix (post-audit item 2). The restore decision keys on the
// diagnostic READ, not just interview meta: same read → restore a correction,
// changed read → re-offer (never silently restore a stale order over a different
// weakness profile). Pure functions, zero API.
const readA = {
  q1: { review: { criteria: [{ status: "met" }, { status: "thin" }] } },
  q2: { review: { criteria: [{ status: "thin" }, { status: "missing" }] } },
};
const readB = structuredClone(readA);
readB.q2.review.criteria[0].status = "met"; // a materially different substance read
const fpA = diagnosticFingerprint(readA);
const fpB = diagnosticFingerprint(readB);
if (fpA === diagnosticFingerprint(structuredClone(readA))) ok("diagnostic fingerprint is stable for the same read");
else fail("diagnostic fingerprint not stable for the same read");
if (fpA !== fpB) ok("diagnostic fingerprint changes when a verdict changes");
else fail("diagnostic fingerprint blind to a changed verdict");
const correction = { userOverride: true, priority: [{ dimension: "delivery" }], fingerprint: fpA };
if (triageRestoreDecision(correction, fpA) === "restore") ok("unchanged read restores the user's correction");
else fail("unchanged read did not restore the correction");
if (triageRestoreDecision(correction, fpB) === "reoffer") ok("changed read re-offers the stale correction (never silent restore)");
else fail("changed read did not re-offer the stale correction");
if (triageRestoreDecision({ userOverride: false, priority: [{}], fingerprint: fpA }, fpA) === "recompute") ok("a non-correction recomputes from the fresh read");
else fail("a non-correction did not recompute");

// Intake reuse + receipt attribution (revise/2026-07-18-reuse-fingerprint-and-
// receipt-attribution.md). One normalized payload fingerprint drives the re-fetch
// guard; Q2 answer discard is separate and fires only when the actual Q2 text
// changed AND there is a real prior answer to discard.
const intakePayloadA = {
  jd: "Own quality of earnings diligence for sponsor-backed deals.",
  challenge: "I freeze on accounting questions.",
  round: "Middle",
  interviewer_kind: "Hiring manager",
  format: "Video",
  seniority: "First role in this field",
  resume: "Built three-statement operating models for 115 franchise units.",
};
const intakePayloadWhitespace = {
  ...intakePayloadA,
  jd: "  Own   quality of earnings diligence\nfor sponsor-backed deals.  ",
  challenge: "I freeze   on accounting questions.",
};
const intakePayloadSenior = { ...intakePayloadA, seniority: "Senior in this field" };
const intakeFp = stableFingerprint(intakePayloadA);
if (shouldReuseFingerprint(intakeFp, intakePayloadWhitespace)) ok("intake payload fingerprint is stable under whitespace normalization");
else fail("intake payload fingerprint changed for whitespace-only edits");
if (!shouldReuseFingerprint(intakeFp, intakePayloadSenior)) ok("intake payload fingerprint changes on seniority-only edit");
else fail("intake payload fingerprint reused after seniority-only edit");
if (!shouldAcknowledgeQ2Reset({ oldQ2: "Old question?", newQ2: "Old question?", priorDiagnostic: { q2: { answer: "My answer" } } })) ok("identical Q2 after re-fetch does not discard or acknowledge");
else fail("identical Q2 after re-fetch triggered discard acknowledgment");
if (!shouldAcknowledgeQ2Reset({ oldQ2: "Old question?", newQ2: "New question?", priorDiagnostic: { q2Skipped: true } })) ok("skip-Q2 path does not render discard acknowledgment");
else fail("skip-Q2 path rendered a discard acknowledgment");
if (shouldAcknowledgeQ2Reset({ oldQ2: "Old question?", newQ2: "New question?", priorDiagnostic: { q2: { answer: "My answer" } } })) ok("changed Q2 with a prior answer renders discard acknowledgment");
else fail("changed Q2 with a prior answer did not render discard acknowledgment");

const jdReceiptSource = [
  "Own quality of earnings diligence for sponsor-backed deals, including add-on integration scenarios.",
  "Evaluate working capital peg assumptions before investment committee.",
].join("\n");
const resumeOnlyLine = "Execute middle-market sell-side M&A and strategic advisory engagements";
if (!receiptMatchesSource({ receipt: resumeOnlyLine, sourceText: jdReceiptSource })) ok("receipt attributed to JD fails when quote only exists in resume");
else fail("receipt guard accepted a resume-only quote attributed to the JD");
if (receiptMatchesSource({ receipt: "Own quality of earnings diligence for sponsor-backed deals", sourceText: jdReceiptSource })) ok("receipt guard accepts a correct contiguous JD prefix");
else fail("receipt guard rejected a correct contiguous JD prefix");
if (!receiptMatchesSource({ receipt: "Own quality of earnings diligence for sponsor-backed deals Evaluate working capital peg assumptions", sourceText: jdReceiptSource })) ok("receipt guard rejects stitched non-adjacent JD lines");
else fail("receipt guard accepted a stitched receipt");

// Storybank Path A data layer: provenance is an append-only event log; tier is a
// computed fold over surviving events; grading attaches to plan-stamped events
// and dies with those events. ADR-0006 debt #4: every writer has a deleter.
const storyStore = createStorybankStore();
let unconfirmedBlocked = false;
try {
  bankClaim({ text: "Built a 115-unit franchisee model", source: SOURCES.RESUME, confirmed: false }, { store: storyStore, timestamp: "2026-07-18T00:00:00.000Z" });
} catch {
  unconfirmedBlocked = true;
}
if (unconfirmedBlocked) ok("storybank gates new claim entry on user confirmation");
else fail("storybank allowed an unconfirmed claim into the bank");

const resumeBank = bankClaim(
  {
    text: "Built a 115-unit franchisee model",
    evidence: "resume bullet",
    source: SOURCES.RESUME,
    confirmed: true,
    resumeText: "Built a 115-unit franchisee model.",
  },
  { store: storyStore, timestamp: "2026-07-18T00:01:00.000Z" }
);
bankClaim(
  {
    claim_id: resumeBank.claim.id,
    text: resumeBank.claim.text,
    source: SOURCES.SAID_ALOUD,
    tier: TIERS.SAID_ALOUD,
    plan_id: "plan-a",
  },
  { store: storyStore, timestamp: "2026-07-18T00:02:00.000Z" }
);
const survived = bankClaim(
  {
    claim_id: resumeBank.claim.id,
    text: resumeBank.claim.text,
    source: SOURCES.SURVIVED_PUSHBACK,
    tier: TIERS.SURVIVED_PUSHBACK,
    plan_id: "plan-b",
  },
  { store: storyStore, timestamp: "2026-07-18T00:03:00.000Z" }
);
if (tierOf(resumeBank.claim.id, { store: storyStore }) === 4) ok("storybank tier is max over surviving provenance events");
else fail("storybank tier is not computed as max over events");
deletePlan("plan-b", { store: storyStore });
if (tierOf(resumeBank.claim.id, { store: storyStore }) === 3) ok("storybank tier recomputes downward after deleting a plan's event");
else fail("storybank tier did not recompute after plan delete");

const planOnlyStore = createStorybankStore();
const planOnly = bankClaim(
  {
    text: "Handled a difficult sponsor diligence push",
    source: SOURCES.SAID_ALOUD,
    tier: TIERS.SAID_ALOUD,
    plan_id: "plan-delete",
    confirmed: true,
  },
  { store: planOnlyStore, timestamp: "2026-07-18T00:04:00.000Z" }
);
attachGrading(
  planOnly.event,
  { delivery: { pace: "steady" }, substance: { status: "met" } },
  { store: planOnlyStore, timestamp: "2026-07-18T00:05:00.000Z" }
);
if (getGrading(planOnly.event, { store: planOnlyStore })?.assessment?.substance?.status === "met") ok("storybank grading attaches to a plan-stamped event");
else fail("storybank grading did not attach to the event");
deletePlan("plan-delete", { store: planOnlyStore });
if (!getClaims({}, { store: planOnlyStore }).length) ok("storybank plan delete cascades zero-event claims");
else fail("storybank plan delete left a zero-event claim behind");
if (!getGrading(planOnly.event, { store: planOnlyStore })) ok("storybank plan delete purges grading attached to its event");
else fail("storybank plan delete left grading behind");

const resumeStore = createStorybankStore();
bankClaim(
  {
    text: "Prepared investment committee materials",
    source: SOURCES.RESUME,
    confirmed: true,
    resumeText: "Prepared investment committee materials.",
  },
  { store: resumeStore, timestamp: "2026-07-18T00:06:00.000Z" }
);
deleteResume({ store: resumeStore });
if (!getClaims({}, { store: resumeStore }).length) ok("storybank resume delete removes null-plan resume events and cascades claims");
else fail("storybank resume delete left resume-lifted claims behind");
if (assertStorybankDeleteCoverage().ok) ok("storybank writers all declare deleters (ADR-0006 debt #4)");
else fail("storybank writer/deleter coverage is incomplete");

// G7 — Q1 tone default closes as NEUTRAL (ADR-0007: tone dials on evidence, not
// arrival). The no-signal case is the intake router's fallback tone; lock it to
// neutral so the closed gate can't re-open into prose.
const intakeSrc = fs.readFileSync("app/api/intake/route.js", "utf8");
if (/const fallback[\s\S]*?tone:\s*"neutral"/.test(intakeSrc)) ok("intake no-signal default tone is neutral (ADR-0007 / G7)");
else fail("intake no-signal default tone is not neutral (ADR-0007 / G7)");

// ---------------------------------------------------------------------------
// Phase 0 — the trust-copy wire. Every check below exists because a clause of
// the shipped copy is only true while the code keeps it; these are the locks
// that fail the build when one drifts.
// ---------------------------------------------------------------------------

// Takes persist per plan and per answer slot (ADR-0002 decision A).
const takeStore = createTakesStore();
saveTakes(
  { planKey: "plan-takes", slot: "task-0", takes: [{ transcript: "first go", metrics: { takeNumber: 1 } }] },
  { store: takeStore }
);
saveTakes(
  {
    planKey: "plan-takes",
    slot: "task-0",
    takes: [
      { transcript: "first go", metrics: { takeNumber: 1 } },
      { transcript: "second go", metrics: { takeNumber: 2 } },
    ],
  },
  { store: takeStore }
);
const storedTakes = getTakes("plan-takes", { slot: "task-0" }, { store: takeStore });
if (storedTakes.length === 2 && storedTakes[0].takeNumber === 1) ok("retained takes replace a slot rather than duplicating it");
else fail(`retained takes did not replace the slot cleanly (got ${storedTakes.length})`);
if (storedTakes.every((take) => !("audio" in take))) ok("a retained take carries no audio field (the no-audio promise)");
else fail("a retained take carries an audio field");
if (deletePlanTakes("plan-takes", { store: takeStore }).removedTakes === 2) ok("deletePlanTakes removes a plan's whole take history");
else fail("deletePlanTakes did not remove the plan's takes");
if (assertTakesDeleteCoverage().ok) ok("takes writers all declare deleters (ADR-0006 checker rule)");
else fail("takes writer/deleter coverage is incomplete");

// A plan delete is real, reaches everything the plan wrote, and reaches NOTHING
// another plan wrote (ADR-0006 + the storybank amendment's survivor rule).
const planA = "lb_progress_aaa";
const planB = "lb_progress_bbb";
const drillA = drillKeyFor(planA);
const planStorage = createPlanDataStorage({
  [`lb_drafts_${planA}`]: JSON.stringify({ 0: "my confirmed answer" }),
  [`lb_review_0_${planA}`]: JSON.stringify({ overall: "survived the push" }),
  [`lb_chat_0_${planA}`]: "[]",
  [planA]: "[0]",
  [`lb_drafts_${planB}`]: JSON.stringify({ 0: "the other plan's answer" }),
  lb_intake_last: JSON.stringify({
    resume: "Built a three-statement model for a 115-unit franchisee",
    diagnostic: { q1: { answer: "cold answer" }, audioStored: false },
  }),
});
const planBank = createStorybankStore();
const planNotes = createDrillNotesStore();
const planTakes = createTakesStore();
const planOpts = { storage: planStorage, storybank: { store: planBank }, notes: { store: planNotes }, takes: { store: planTakes } };
const onlyHere = bankClaim(
  { text: "ran a quality-of-earnings review end to end", confirmed: true, source: SOURCES.SAID_ALOUD, tier: TIERS.SAID_ALOUD, plan_id: drillA },
  { store: planBank, timestamp: "2026-07-18T01:00:00.000Z" }
);
const alsoElsewhere = bankClaim(
  { text: "led the IC memo for a carve-out", confirmed: true, source: SOURCES.SAID_ALOUD, tier: TIERS.SAID_ALOUD, plan_id: drillA },
  { store: planBank, timestamp: "2026-07-18T01:01:00.000Z" }
);
bankClaim(
  { claim_id: alsoElsewhere.claim.id, text: alsoElsewhere.claim.text, source: SOURCES.SAID_ALOUD, tier: TIERS.SAID_ALOUD, plan_id: drillKeyFor(planB) },
  { store: planBank, timestamp: "2026-07-18T01:02:00.000Z" }
);
addNote({ planKey: drillA, taskIndex: 0, text: "the working-capital peg moved 400k" }, { store: planNotes });
saveTakes({ planKey: planA, slot: "task-0", takes: [{ transcript: "take one", metrics: { takeNumber: 1 } }] }, { store: planTakes });

if (claimDiagnosticBaseline(planA, { storage: planStorage }).claimed) ok("the diagnostic baseline is claimed by the plan that opens on it");
else fail("the diagnostic baseline was not claimed by its plan");

const summary = planDataSummary(planA, planOpts);
if (summary.answers === 1 && summary.takes === 1 && summary.notes === 1) ok("plan-delete summary counts the answers, takes and notes it will remove");
else fail(`plan-delete summary miscounted: ${JSON.stringify(summary)}`);
if (summary.claimsDeleted === 1 && summary.claimsSurviving === 1) ok("plan-delete summary separates dying claims from survivors (the survivor rule, with its count)");
else fail(`plan-delete summary got the survivor split wrong: ${JSON.stringify(summary)}`);
if (summary.baseline === true) ok("plan-delete summary names the lost 'before' snapshot (ADR-0006 consequence 3)");
else fail("plan-delete summary does not name the lost before snapshot");

deletePlanData(planA, planOpts);
if (!planStorage.getItem(`lb_drafts_${planA}`) && !planStorage.getItem(`lb_review_0_${planA}`) && !planStorage.getItem(planA))
  ok("plan delete purges every plan-scoped record, the plan-scoped grading included");
else fail("plan delete left a plan-scoped record behind");
if (planStorage.getItem(`lb_drafts_${planB}`)) ok("plan delete leaves another plan's records untouched");
else fail("plan delete reached another plan's records");
if (!getTakes(planA, {}, { store: planTakes }).length && !getNotes(drillA, {}, { store: planNotes }).length)
  ok("plan delete reaches retakes and kept notes (ADR-0002 consequence 4)");
else fail("plan delete left takes or notes behind");
const leftInBank = getClaims({}, { store: planBank });
if (leftInBank.length === 1 && leftInBank[0].id === alsoElsewhere.claim.id)
  ok("plan delete keeps only the claim grounded outside the plan (survivor rule)");
else fail(`plan delete got the survivor rule wrong: ${JSON.stringify(leftInBank.map((c) => c.text))}`);
void onlyHere;
if (!JSON.parse(planStorage.getItem("lb_intake_last")).diagnostic) ok("plan delete purges the diagnostic baseline it claimed");
else fail("plan delete left the diagnostic baseline behind");
if (JSON.parse(planStorage.getItem("lb_intake_last")).resume) ok("plan delete leaves the resume alone — it has its own door (consequence 7)");
else fail("plan delete deleted the resume, which belongs to the resume door");

// The resume door. Deleting every plan must not leave resume text on file.
if (resumeDataSummary(planOpts).present) ok("resume door reports the resume text it holds");
else fail("resume door cannot see the stored resume text");
deleteResumeData(planOpts);
if (!JSON.parse(planStorage.getItem("lb_intake_last")).resume) ok("resume door deletes the resume text (ADR-0006 consequence 7)");
else fail("resume door left the resume text behind");
if (assertPlanDataDeleteCoverage().ok) ok("every plan-data writer declares a deleter (ADR-0006 checker rule)");
else fail("plan-data writer/deleter coverage is incomplete");

// The copy itself. ADR-0002's rule: the takes-plural disclosure and the
// no-audio line must co-occur — one without the other is the drift that makes
// a true sentence read as a false one.
if (/every take, not just the last/.test(TRUST_COPY) && /never keep audio/.test(TRUST_COPY))
  ok("trust copy keeps the takes-plural disclosure and the no-audio line together (ADR-0002)");
else fail("trust copy lost the takes-plural / no-audio pairing");
if (/kept with that answer for this plan/.test(TRUST_COPY)) ok("trust copy states grading is plan-scoped (item 7)");
else fail("trust copy no longer states that grading is plan-scoped");
if (/reuse from one interview to the next/.test(TRUST_COPY) && /has its own separate delete/.test(TRUST_COPY))
  ok("trust copy states the per-user bank and the separate resume delete (items 4, 5)");
else fail("trust copy lost the story-bank or resume-delete clause");

// Clause -> surface. The copy is wired from ONE module on both surfaces, and
// the lines it replaced are gone.
const diagnosticSrc = fs.readFileSync("components/DiagnosticFlow.js", "utf8");
const doorsSrc = fs.readFileSync("components/DataDoors.js", "utf8");
const bankSrc = fs.readFileSync("components/StoryBank.js", "utf8");
if (/TRUST_COPY/.test(diagnosticSrc) && /from "@\/lib\/trustCopy"/.test(diagnosticSrc)) ok("the diagnostic renders the trust copy from lib/trustCopy.js");
else fail("the diagnostic does not render the trust copy from its one source");
if (/TRUST_COPY/.test(doorsSrc) && /from "@\/lib\/trustCopy"/.test(doorsSrc)) ok("the data doors render the trust copy from lib/trustCopy.js");
else fail("the data doors do not render the trust copy from its one source");
if (!/We save your confirmed transcript and coaching signals/.test(diagnosticSrc)) ok("the superseded standing trust line is gone from the diagnostic");
else fail("the superseded standing trust line is still in the diagnostic");
if (!/for this session only/.test(voiceSrc)) ok("the 'this session only' retake note is gone (takes persist now)");
else fail("the retake note still promises session-only takes while takes persist");
if (/retakeHistoryStored: true/.test(diagnosticSrc) && !/retakeHistoryStored: false/.test(diagnosticSrc))
  ok("the diagnostic baseline records that take history IS stored");
else fail("the diagnostic baseline still claims take history is not stored");
if (/takes/.test(diagnosticSrc) && /delivery: finalMetrics \|\| takes\.length/.test(diagnosticSrc))
  ok("the diagnostic persists every take, not just the final metrics");
else fail("the diagnostic does not persist its take history");
if (/scopedPlanKey\(`lb_review_\$\{moduleIndex\}`/.test(planViewSrc) && !/`lb_review_\$\{moduleIndex\}`\s*\|\|\s*"null"/.test(planViewSrc))
  ok("the coach review is stored under a plan-scoped key (grading is 'for this plan')");
else fail("the coach review key is not plan-scoped");
if (/initialTakes/.test(voiceSrc) && /initialTakes=\{restoredTakes\}/.test(planViewSrc))
  ok("restored takes are handed back to the speak loop, so the coach surface can reference them (ADR-0002)");
else fail("retained takes are persisted without a coach surface that can reference them");

// The doors say what ADR-0006 requires them to say, in the register it requires.
const doorsText = doorsSrc.replace(/\s+/g, " ");
if (/before/i.test(doorsText) && /nothing to show you how far you moved/.test(doorsText))
  ok("the plan-delete confirmation names the lost 'before' snapshot as a loss (consequence 3)");
else fail("the plan-delete confirmation does not name the lost before snapshot");
if (/stay\s*\n?\s*\{summary\.claimsSurviving === 1 \? "s" : ""\}/.test(doorsSrc) || /claimsSurviving/.test(doorsSrc))
  ok("the plan-delete confirmation names the surviving-story count (amendment, consequence 1)");
else fail("the plan-delete confirmation does not name surviving stories");
if (/will not come back/.test(doorsText)) ok("the plan-delete confirmation states erase-strength (consequence 6)");
else fail("the plan-delete confirmation does not state that the delete is final");
if (!/\bwhy\b\s*\?/i.test(doorsText)) ok("no door asks the user why they are deleting (consequence 5)");
else fail("a door asks why the user is deleting");
if (/if \(wiped\) return;/.test(planViewSrc) && /activeIndex, wiped\]/.test(planViewSrc))
  ok("the time tracker stops on a delete — no writer outlives it (ADR-0006 consequence 1)");
else fail("a writer can outlive the delete and re-create a deleted record");
if (/Keep for this prep/.test(bankSrc)) ok("the story bank gives the reuse mechanism the copy promises (item 4)");
else fail("the story bank has no reuse path, so 'reuse from one interview to the next' is copy without a mechanism");
if (/Delete this story/.test(bankSrc)) ok("the story bank carries the third door (one story)");
else fail("the story bank has no per-story delete");


// ---------------------------------------------------------------------------
// 2026-11-27 review fixes. Each lock below is the check that WOULD have caught
// the bug: all three survived 106 green checks because the locks tested that a
// surface or a module was present, not that the behaviour reached anyone.
// ---------------------------------------------------------------------------

// 1. The generated plan is plan-scoped data, and its key is not. A delete that
//    leaves `lb_gen_<payload-hash>` behind leaves the whole plan behind, and
//    PlanView's restore gate then offers a deleted prep back — against the
//    door's own "nothing here will offer it to you again".
const genSeqA = [{ topic: "cohort definition" }, { topic: "claims joins" }];
const genSeqB = [{ topic: "something else entirely" }];
const genPlanKeyA = libPlanKey(genSeqA);
const genStorage = createPlanDataStorage({
  [`lb_gen_${"hashA"}`]: JSON.stringify({ plan: { learningSequence: genSeqA }, savedAt: 1 }),
  [`lb_gen_${"hashB"}`]: JSON.stringify({ plan: { learningSequence: genSeqB }, savedAt: 2 }),
  lb_gen_inflight: "1764200000000",
  [`lb_drafts_${genPlanKeyA}`]: JSON.stringify({ 0: "said it out loud" }),
});
const genOpts = {
  storage: genStorage,
  storybank: { store: createStorybankStore() },
  notes: { store: createDrillNotesStore() },
  takes: { store: createTakesStore() },
};
if (genCacheKeysForPlan(genStorage, genPlanKeyA).length === 1)
  ok("the cached generated plan is identified by the plan it holds, not by its key");
else fail("the generation cache cannot be matched to its plan, so a delete cannot reach it");
if (planDataSummary(genPlanKeyA, genOpts).cachedPlans === 1)
  ok("the plan-delete summary names the generated plan among what goes");
else fail("the plan-delete summary does not account for the cached generated plan");
const genResult = deletePlanData(genPlanKeyA, genOpts);
if (!genStorage.getItem("lb_gen_hashA") && genResult.cachedPlans === 1)
  ok("a plan delete purges the cached generated plan (ADR-0006 consequence 1)");
else fail("a plan delete leaves the generated plan in the generation cache — the restore gate will re-offer it");
if (genStorage.getItem("lb_gen_hashB") && genStorage.getItem("lb_gen_inflight"))
  ok("the generation-cache sweep spares another plan's cache and the in-flight marker");
else fail("the generation-cache sweep reached a record that is not this plan's");
// The writer and the deleter must read ONE derivation. Two copies of planKey is
// how the cache escaped in the first place.
if (/from "@\/lib\/planKey"/.test(planViewSrc) && !/function planKey\(seq\)/.test(planViewSrc))
  ok("PlanView derives the plan key from lib/planKey.js, the same module the delete uses");
else fail("PlanView re-implements the plan key, so a delete can derive it differently from the writer");
// Any NEW global localStorage key in PlanView has to be considered here: a
// literal key is by definition not plan-scoped, so it cannot be swept.
const globalKeyWrites = [...planViewSrc.matchAll(/localStorage\.setItem\("([a-z_0-9]+)"/g)].map((m) => m[1]);
const allowedGlobalKeys = ["lb_dig_mode", "lb_gen_inflight"];
const unexpectedGlobals = globalKeyWrites.filter((key) => !allowedGlobalKeys.includes(key));
if (!unexpectedGlobals.length)
  ok("PlanView writes no un-swept global key beyond the declared exemptions (ADR-0006 consequence 1)");
else fail(`PlanView writes global key(s) no delete can reach: ${unexpectedGlobals.join(", ")}`);

// 2. The confirmation may not deny data that the delete removes. Before the
//    fix, a prep with no confirmed answer read "There is nothing stored for
//    this prep yet" while the delete took the working state with it.
const quietStorage = createPlanDataStorage({
  "lb_progress_quiet": "[0]",
  "lb_moments_lb_progress_quiet": "{}",
  "lb_chat_2_lb_progress_quiet": "[]",
  "lb_time_lb_progress_quiet": "{}",
  "lb_drafts_lb_progress_quiet": "{}",
});
const quietOpts = {
  storage: quietStorage,
  storybank: { store: createStorybankStore() },
  notes: { store: createDrillNotesStore() },
  takes: { store: createTakesStore() },
};
const quiet = planDataSummary("lb_progress_quiet", quietOpts);
if (!quiet.answers && !quiet.takes && !quiet.notes && !quiet.claimsDeleted && quiet.records > 0)
  ok("a prep with nothing the user made can still hold records a delete removes (the case that lied)");
else fail("the quiet-prep fixture no longer reproduces the case the confirmation got wrong");
if (quiet.otherRecords.length && quiet.otherRecords.every((label) => /[a-z] [a-z]/.test(label)))
  ok("the confirmation has words for the working state, not a key count (consequence 3)");
else fail("the plan-delete confirmation cannot name the working state it removes");
if (!quiet.unlabeledRecords.length)
  ok("every plan-scoped record prefix has copy for the confirmation");
else fail(`plan-scoped record(s) the confirmation has no words for: ${quiet.unlabeledRecords.join(", ")}`);
// The real guard: the known-prefix list is derived from the writers, so a new
// scopedPlanKey prefix in PlanView fails this until it is given words.
// `scopedPlanKey(`lb_chat_${i}`, seq)` and `scopedPlanKey("lb_time", seq)` both
// land here; the trailing underscore of the interpolated forms is not part of
// the prefix.
const writtenPrefixes = [
  ...new Set(
    [...planViewSrc.matchAll(/scopedPlanKey\(\s*`?"?(lb_[a-z_]+)/g)].map((m) => m[1].replace(/_$/, ""))
  ),
];
const labelledStorage = createPlanDataStorage(
  Object.fromEntries(writtenPrefixes.map((prefix) => [`${prefix}_lb_progress_cover`, "{}"]))
);
const coverage = planRecordLabels(labelledStorage, "lb_progress_cover");
if (!coverage.unlabeled.length)
  ok("every scopedPlanKey prefix PlanView writes is named in the delete confirmation's vocabulary");
else fail(`scopedPlanKey prefix(es) with no confirmation copy: ${coverage.unlabeled.join(", ")}`);
const doorsCopySrc = fs.readFileSync("components/DataDoors.js", "utf8");
if (/No answers, takes, notes or stories yet/.test(doorsCopySrc) && /Also gone:/.test(doorsCopySrc))
  ok("the confirmation keeps a clause for the records the counted line does not cover");
else fail("the confirmation can go silent on records the delete removes");

// 3. Kept material with no question index must REACH a surface. "Keep for this
//    prep" wrote a note that the dig strip, the cheatsheet and the assist
//    context each dropped, while the button said "Kept for this prep".
const planLevelNote = { id: "n1", taskIndex: null, text: "ran a QoE review end to end", source: "story-bank" };
const questionNote = { id: "n2", taskIndex: 1, text: "the peg moved 400k" };
const sheet = buildCheatsheetMarkdown(
  [
    { index: 0, title: "Q1", notes: [], claims: [] },
    { index: 1, title: "Q2", notes: [questionNote], claims: [] },
  ],
  [planLevelNote]
);
if (/## Kept for this prep/.test(sheet) && /ran a QoE review end to end/.test(sheet))
  ok("a story kept for the prep reaches the cheatsheet and its export (story-bank reuse, item 4)");
else fail("a story kept for the prep never reaches the cheatsheet — the reuse button stores nothing anyone sees");
if (/taskIndex === moduleIndex \|\| n\?\.taskIndex == null/.test(planViewSrc))
  ok("the dig strip shows prep-level kept material on every question");
else fail("the dig strip filters out prep-level kept material");
if (/Kept for this prep \(their own material, from any question\)/.test(planViewSrc))
  ok("prep-level kept material is handed to the dig assist context as its own block");
else fail("prep-level kept material never reaches the dig assist context");
if (/planLevelItems/.test(fs.readFileSync("components/Cheatsheet.js", "utf8")))
  ok("the rendered cheatsheet reads prep-level kept material, not only the per-question sections");
else fail("the rendered cheatsheet has no reader for prep-level kept material");


// 4. Take numbering counts the takes restored from storage. `takes.length || 1`
//    was correct while the list always began empty and became off-by-one the
//    moment Phase 0 seeded it — the kind of break that only shows on the second
//    session, which is why the read lives in lib/delivery.js and is called here
//    rather than grepped.
if (nextTakeNumber([]) === 1 && nextTakeNumber([{}, {}]) === 3)
  ok("a take is numbered by its position in this ANSWER, restored takes included (ADR-0002)");
else fail(`take numbering is wrong: fresh=${nextTakeNumber([])}, after two restored=${nextTakeNumber([{}, {}])}`);
const typedAfterRestore = computeMetrics({ text: "typed it out instead", takeNumber: nextTakeNumber([{}, {}]), mode: "typed" });
if (typedAfterRestore.takeNumber === 3 && typedAfterRestore.pacingMeasured === false)
  ok("a typed answer after two restored takes is take three, and still claims no pacing (ADR-0005)");
else fail("typed metrics after restored takes carry the wrong take number or a pacing claim");
// Code only: the comment above the fix quotes the old expression on purpose.
const voiceCode = voiceSrc
  .split("\n")
  .filter((line) => !line.trim().startsWith("//"))
  .join("\n");
if (!/takes\.length \|\| 1/.test(voiceCode) && !/takes\.length \+ 1/.test(voiceCode))
  ok("VoiceInput numbers every take through the one derivation, voice and typed alike");
else fail("VoiceInput still numbers takes inline, so the voice and typed paths can disagree");
// The history the coach is shown must come from the stored takes, in order.
const twoTakes = [
  { metrics: computeMetrics({ text: "first rough go", startedAt: 0, endedAt: 30000, takeNumber: 1, longPauseCount: 2, freezeCount: 0, mode: "voice" }) },
  { metrics: computeMetrics({ text: "tighter second go", startedAt: 0, endedAt: 20000, takeNumber: 2, longPauseCount: 0, freezeCount: 0, mode: "voice" }) },
];
const coachView = formatDeliveryMetrics(twoTakes[1].metrics, twoTakes);
if (/take=1/.test(coachView) && /take=2/.test(coachView) && !/take=3/.test(coachView))
  ok("the coach is shown each restored take once, by its own number");
else fail("the delivery history the coach sees repeats or renumbers takes");

// 5. The delete confirmation re-reads its counts. The story bank sits directly
//    above the doors and can change them while a confirmation is open; a stale
//    sentence is one the user agreed to and was not true.
const doorsFreshSrc = fs.readFileSync("components/DataDoors.js", "utf8");
if (/revision/.test(doorsFreshSrc) && /useEffect\(\(\) => \{\s*if \(open === "plan"\) setSummary/.test(doorsFreshSrc))
  ok("an open delete confirmation re-reads its counts when the records change");
else fail("the delete confirmation can show counts that stopped being true while it was open");
if (/revision=\{bankTick\}/.test(planViewSrc))
  ok("the workspace tells the doors when the story bank changed");
else fail("the story bank can change the records without the doors hearing about it");


process.exit(failures ? 1 : 0);
