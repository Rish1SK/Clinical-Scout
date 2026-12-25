export const VERDICT_ORDER = ["not_met", "unknown", "met"];

export const VERDICT_LABELS = {
  met: "Met",
  not_met: "Not met",
  unknown: "Unknown",
};

export function countVerdicts(trial) {
  const counts = { met: 0, not_met: 0, unknown: 0 };
  trial.requirements.forEach((r) => {
    counts[r.verdict] += 1;
  });
  return counts;
}

const FITS = { likely: "Likely fit", possible: "Possible fit", not_a_fit: "Not a fit" };

// A live trial brings the result the backend worked out from its verdicts.
// The sample case has none, so any unknown makes it a possible fit.
export function overallResult(trial) {
  if (trial.fit) return FITS[trial.fit];
  const counts = countVerdicts(trial);
  if (counts.not_met > 0) return "Not a fit";
  if (counts.unknown > 0) return "Possible fit";
  return "Likely fit";
}

export function describeCounts(trial) {
  const counts = countVerdicts(trial);
  return `${counts.met} met, ${counts.unknown} unknown, ${counts.not_met} not met`;
}
