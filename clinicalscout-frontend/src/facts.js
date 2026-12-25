// The fact names Agent 1 may use, in the order the profile screen shows them.
export const FACT_LABELS = {
  condition: "Condition",
  stage: "Stage",
  spread: "Where it has spread",
  biomarkers: "Biomarkers",
  prior_treatments: "Earlier treatment",
  last_treatment_date: "Last treatment date",
  measurable_disease: "Measurable on a scan",
  ecog_status: "ECOG status",
  kidney_function: "Kidney function",
  liver_function: "Liver function",
  blood_counts: "Blood counts",
  heart_health: "Heart health",
  infections: "Infections",
  other_conditions: "Other conditions",
  current_medicines: "Current medicines",
  allergies: "Allergies",
  pregnancy_or_contraception: "Pregnancy or contraception",
  other: "Other",
};

const LABELS = { ...FACT_LABELS, age: "Age", sex: "Sex" };
export const factLabel = (name) => LABELS[name] ?? name;
