import { normalizeComparableText, stableFingerprint } from "./textFingerprint.js";

// Retained-take data-layer API (Phase 0 — trust-copy item 2)
//
// Until Phase 0 the drill's takes lived in React state and died with the tab,
// because the shipped copy promised "for this session only". ADR-0002 decided
// the opposite (A — store earlier takes AND say them back as coaching), so the
// copy and the storage flip together: this module is the storage half.
//
// Seam:
// - saveTakes({ planKey, slot, takes }, options): replace a slot's take history.
// - getTakes(planKey, { slot? }, options): read takes in capture order.
// - deleteSlotTakes(planKey, slot, options) / deletePlanTakes(planKey, options).
//
// ADR-0002 checker rule — "no take is persisted without a coach-surface path
// that can reference it": the writer is SpeakPanel, and every take it writes is
// read back by formatDeliveryMetrics into the coach call and into the visible
// "N takes kept as coaching signal" line. Do not add a writer whose takes no
// surface can speak back.
//
// Transcripts only. No audio field exists here, and none may be added.
// The caller owns planKey derivation (same contract as drillNotes).

export const TAKES_STORAGE_KEY = "lb_takes_v1";

export const TAKE_WRITER_DELETERS = [
  { writer: "saveTakes", deleter: "deleteSlotTakes/deletePlanTakes" },
];

function emptyState() {
  return { takes: [] };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function memoryStorage(initial) {
  let state = clone(initial || emptyState());
  return {
    read: () => clone(state),
    write: (next) => {
      state = clone(next);
      return clone(state);
    },
    clear: () => {
      state = emptyState();
    },
  };
}

function browserStorage(storageKey = TAKES_STORAGE_KEY) {
  if (typeof localStorage === "undefined") return null;
  return {
    read: () => {
      try {
        return JSON.parse(localStorage.getItem(storageKey) || "null") || emptyState();
      } catch {
        return emptyState();
      }
    },
    write: (next) => {
      localStorage.setItem(storageKey, JSON.stringify(next));
      return clone(next);
    },
    clear: () => localStorage.removeItem(storageKey),
  };
}

let defaultMemoryStore = null;

export function createTakesStore(initial) {
  return memoryStorage(initial);
}

function storeFor(options = {}) {
  if (options.store) return options.store;
  const browser = browserStorage(options.storageKey);
  if (browser) return browser;
  if (!defaultMemoryStore) defaultMemoryStore = memoryStorage();
  return defaultMemoryStore;
}

function readState(options) {
  const store = storeFor(options);
  const state = { ...emptyState(), ...(store.read() || {}) };
  state.takes = Array.isArray(state.takes) ? state.takes : [];
  return { store, state };
}

function writeState(store, state) {
  return store.write({ takes: state.takes || [] });
}

function now(options) {
  return options?.timestamp || new Date().toISOString();
}

function requirePlanKey(planKey) {
  const value = normalizeComparableText(planKey || "");
  if (!value) throw new Error("Retained takes require a caller-provided planKey.");
  return value;
}

function requireSlot(slot) {
  const value = normalizeComparableText(slot == null ? "" : String(slot));
  if (!value) throw new Error("Retained takes require a slot (which answer the takes belong to).");
  return value;
}

// One stored take. `transcript` is the confirmed words; `metrics` is the
// delivery read (pace, long pauses, freezes, restarts) computed at stop time.
// Audio is never a field.
function normalizeTake(input, index, planKey, slot, options) {
  const transcript = String(input?.transcript || "").trim();
  const take = {
    planKey,
    slot,
    takeNumber: Number.isFinite(Number(input?.metrics?.takeNumber))
      ? Number(input.metrics.takeNumber)
      : index + 1,
    transcript,
    metrics: input?.metrics ? clone(input.metrics) : null,
    createdAt: input?.createdAt || now(options),
  };
  take.id =
    input?.id ||
    `take_${stableFingerprint({
      planKey,
      slot,
      takeNumber: take.takeNumber,
      transcript,
      createdAt: take.createdAt,
    })}`;
  return take;
}

// Replace-on-write, not append: VoiceInput owns the in-session take list and
// re-emits the WHOLE array after every stop. Appending would duplicate every
// earlier take on each new one.
export function saveTakes(input = {}, options = {}) {
  const { store, state } = readState(options);
  const planKey = requirePlanKey(input.planKey);
  const slot = requireSlot(input.slot);
  const incoming = Array.isArray(input.takes) ? input.takes : [];
  const kept = incoming
    .map((take, index) => normalizeTake(take, index, planKey, slot, options))
    .filter((take) => take.transcript);

  state.takes = [
    ...state.takes.filter((take) => !(take.planKey === planKey && take.slot === slot)),
    ...kept,
  ];
  writeState(store, state);
  return kept.map(clone);
}

export function getTakes(planKey, filters = {}, options = {}) {
  const key = requirePlanKey(planKey);
  const { state } = readState(options);
  const hasSlotFilter = filters && Object.prototype.hasOwnProperty.call(filters, "slot");
  const slot = hasSlotFilter ? requireSlot(filters.slot) : null;
  return state.takes
    .filter((take) => take.planKey === key)
    .filter((take) => !hasSlotFilter || take.slot === slot)
    .sort((a, b) => (a.takeNumber || 0) - (b.takeNumber || 0))
    .map(clone);
}

export function countTakes(planKey, options = {}) {
  return getTakes(planKey, {}, options).length;
}

export function deleteSlotTakes(planKey, slot, options = {}) {
  const key = requirePlanKey(planKey);
  const value = requireSlot(slot);
  const { store, state } = readState(options);
  const before = state.takes.length;
  state.takes = state.takes.filter((take) => !(take.planKey === key && take.slot === value));
  writeState(store, state);
  return { removedTakes: before - state.takes.length };
}

export function deletePlanTakes(planKey, options = {}) {
  const key = requirePlanKey(planKey);
  const { store, state } = readState(options);
  const before = state.takes.length;
  state.takes = state.takes.filter((take) => take.planKey !== key);
  writeState(store, state);
  return { removedTakes: before - state.takes.length };
}

export function takesState(options = {}) {
  return clone(readState(options).state);
}

export function assertTakesDeleteCoverage() {
  const missing = TAKE_WRITER_DELETERS.filter((entry) => !entry.deleter);
  return { ok: missing.length === 0, missing };
}
