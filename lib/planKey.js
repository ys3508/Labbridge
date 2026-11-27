// The plan identity, in one place.
//
// It used to live privately in PlanView, which is how the generation cache got
// to outlive a "real" delete: lib/planData.js argued that sweeping keys by the
// `_<planKey>` suffix covers everything "because PlanView derives all of them
// through scopedPlanKey", and nothing could check that claim from outside the
// component. `lb_gen_<payload-hash>` does not go through scopedPlanKey, so the
// generated plan — the artifact the whole prep is built on — survived, and the
// restore gate offered it back (ADR-0006 consequence 1: silent survivors are
// the failure mode).
//
// So the writer and the deleter now read the SAME derivation from here. Do not
// re-implement either function anywhere else.

export function planKey(seq) {
  const s = (seq || []).map((x) => x.topic).join("|");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return "lb_progress_" + (h >>> 0).toString(36);
}

export function scopedPlanKey(prefix, seq) {
  return `${prefix}_${planKey(seq)}`;
}

// The generation cache (`lb_gen_<hash of the request payload>`) is the one
// plan-scoped record whose key is NOT derived from the plan: it is written
// before a plan exists, to avoid re-billing an Opus call. It is identified by
// the plan it holds instead — see genCacheKeysForPlan in lib/planData.js.
export const GEN_CACHE_PREFIX = "lb_gen_";

// `lb_gen_inflight` shares that prefix and is not a cached plan: it is a
// timestamp marking a generation in progress, with nothing of the user's in it.
export const GEN_INFLIGHT_KEY = "lb_gen_inflight";
