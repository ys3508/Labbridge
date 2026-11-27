// The delivery read (ADR-0005), pure — so the zero-API checker can call it.
//
// It lived inside components/VoiceInput.js, where node cannot reach it, which
// is why nothing caught take numbering going wrong when Phase 0 started seeding
// the take list from storage: `takes.length || 1` had been correct for a list
// that always began empty, and silently became off-by-one for a restored one.
//
// Transcript-derived only. No audio field exists here and none may be added.

const FILLERS = /\b(um+|uh+|erm+|like|you know|i mean|sort of|kind of)\b/gi;
const FALSE_STARTS = /\b(sorry|let me start|let me restart|wait|actually)\b/gi;

function words(text) {
  const latin = String(text || "").toLowerCase().match(/[a-z0-9]+(?:['-][a-z0-9]+)?/gi) || [];
  const cjk = String(text || "").match(/[㐀-鿿]/g) || [];
  return latin.length + Math.ceil(cjk.length / 2);
}

function countMatches(text, pattern) {
  return (String(text || "").match(pattern) || []).length;
}

// Which attempt this is at THIS answer — counting the takes restored from an
// earlier session, because that is what the user means by "take three". The
// one derivation, so the voice path and the typed path cannot disagree.
export function nextTakeNumber(takes = []) {
  return (Array.isArray(takes) ? takes.length : 0) + 1;
}

export function computeMetrics({ text, startedAt, endedAt, takeNumber, longPauseCount, freezeCount, mode }) {
  const wordCount = words(text);
  if (mode === "typed") {
    // Typed answers carry NO pacing-derived keys — absent, not null. The clock
    // never ran, so nothing downstream may render or reason about it.
    return {
      mode,
      takeNumber,
      wordCount,
      fillerCount: countMatches(text, FILLERS),
      falseStartCount: countMatches(text, FALSE_STARTS),
      pacingMeasured: false,
    };
  }
  const durationSec = Math.max(1, Math.round((endedAt - startedAt) / 1000));
  return {
    mode,
    takeNumber,
    durationSec,
    wordCount,
    wordsPerMinute: Math.round((wordCount / durationSec) * 60),
    fillerCount: countMatches(text, FILLERS),
    longPauseCount,
    freezeCount,
    falseStartCount: countMatches(text, FALSE_STARTS),
    pacingMeasured: true,
  };
}

export function metricsLine(metrics) {
  if (!metrics) return "";
  if (metrics.mode === "typed") {
    return [
      "input=typed",
      "pacing=not_measured",
      `words=${metrics.wordCount}`,
      `fillers=${metrics.fillerCount}`,
      `false_starts=${metrics.falseStartCount}`,
    ].join("; ");
  }
  return [
    `input=${metrics.mode}`,
    `take=${metrics.takeNumber}`,
    `duration=${metrics.durationSec}s`,
    `words=${metrics.wordCount}`,
    `wpm=${metrics.wordsPerMinute}`,
    `fillers=${metrics.fillerCount}`,
    `long_pauses=${metrics.longPauseCount}`,
    `freezes_10s_plus=${metrics.freezeCount || 0}`,
    `false_starts=${metrics.falseStartCount}`,
  ].join("; ");
}

export function formatDeliveryMetrics(metrics, takes = [], { includeHistory = true } = {}) {
  const current = metricsLine(metrics);
  const history = includeHistory
    ? takes
        .slice(-3)
        .map((take) => metricsLine(take.metrics))
        .filter(Boolean)
    : [];
  return [
    current && `Current answer: ${current}`,
    history.length && `Earlier takes kept as coaching signal:\n${history.join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n");
}
