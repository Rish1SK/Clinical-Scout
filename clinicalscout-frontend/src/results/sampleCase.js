// Invented sample data. The patient and trials are not real, and nothing here is medical advice.
// It has the same shape as a live case. See toCard and withCheck in liveCase.js.

export const samplePatient =
  "Sample patient: Age 58, stage 4 colon cancer that has spread to the liver, two earlier chemotherapy treatments, ECOG status 1. Chicago, up to 50 miles.";

export const sampleTrials = [
  {
    id: "sample-1",
    label: "Sample trial 1",
    title: "A targeted tablet for colon cancer that has spread",
    phase: "Phase 2",
    distance: "6 miles away",
    summary: "This trial tests a new tablet for people whose colon cancer kept growing after chemotherapy. Nothing rules you out so far, but two test results are missing.",
    requirements: [
      {
        verdict: "unknown",
        type: "Must have",
        requirement: "Your kidneys work well enough",
        quote: "Creatinine clearance of at least 50 mL/min",
        explanation: "The trial needs a recent kidney test. Your description does not mention one, so this cannot be decided yet.",
        patientFact: "None found",
        settles: "A blood creatinine result from the last 28 days."
      },
      {
        verdict: "unknown",
        type: "Must not have",
        requirement: "You have no active hepatitis B",
        quote: "Known active hepatitis B infection",
        explanation: "You did not say whether you have been tested. Many people are tested before chemotherapy, so a result may already be in your records.",
        patientFact: "None found",
        settles: "A past hepatitis B test result."
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You are 18 or older",
        quote: "Age 18 years or older at the time of consent",
        explanation: "You are 58, which is above the minimum age.",
        patientFact: "Age 58"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "Your colon cancer has spread",
        quote: "Metastatic adenocarcinoma of the colon or rectum",
        explanation: "Your cancer is stage 4 and has spread to the liver. That is what \"metastatic\" means here.",
        patientFact: "Stage 4, spread to the liver"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You can do light daily activities",
        quote: "ECOG performance status 0-1",
        explanation: "ECOG is a 0 to 5 scale of how active you can be. A score of 1 means you can do light work but not heavy activity.",
        patientFact: "ECOG status 1"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You have already had chemotherapy",
        quote: "Progression after at least one prior line of systemic therapy",
        explanation: "You have had two earlier treatments. The trial asks for at least one.",
        patientFact: "Two earlier chemotherapy treatments"
      },
      {
        verdict: "met",
        type: "Must not have",
        requirement: "You have no cancer in the brain",
        quote: "Untreated brain metastases",
        explanation: "You said the scan of your brain in the spring was clear.",
        patientFact: "Clear brain scan"
      }
    ],
    questions: [
      "Do I have a kidney test from the last 28 days, and what was the result?",
      "Was I tested for hepatitis B before chemotherapy?"
    ],
    records: [
      "Latest blood test results",
      "Pathology report",
      "Dates and names of both chemotherapy treatments"
    ]
  },
  {
    id: "sample-2",
    label: "Sample trial 2",
    title: "An immune therapy pair for colon cancer",
    phase: "Phase 1/2",
    distance: "11 miles away",
    summary: "This trial tests two immune therapies given together. One requirement is not met: it only accepts people who have had a single earlier treatment.",
    requirements: [
      {
        verdict: "not_met",
        type: "Must have",
        requirement: "You have had no more than one earlier treatment",
        quote: "No more than one prior line of therapy for metastatic disease",
        explanation: "You have had two chemotherapy treatments since the cancer spread, which is one more than the trial allows.",
        patientFact: "Two earlier chemotherapy treatments"
      },
      {
        verdict: "unknown",
        type: "Must not have",
        requirement: "You do not take steroid tablets",
        quote: "Systemic corticosteroids above 10 mg prednisone daily",
        explanation: "Your description does not list your current medicines.",
        patientFact: "None found",
        settles: "A current list of your medicines and doses."
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You are 18 or older",
        quote: "Adults aged 18 years and over",
        explanation: "You are 58, which is above the minimum age.",
        patientFact: "Age 58"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You can do light daily activities",
        quote: "ECOG 0 or 1",
        explanation: "Your score of 1 is within the range.",
        patientFact: "ECOG status 1"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "A scan can measure your cancer",
        quote: "Measurable disease per RECIST 1.1",
        explanation: "Your liver scan listed a spot measured at 2.4 cm.",
        patientFact: "Liver spot of 2.4 cm"
      }
    ],
    questions: [
      "Does the trial team count both of my chemotherapy treatments as separate lines?"
    ],
    records: [
      "Treatment summary",
      "Medicine list"
    ]
  },
  {
    id: "sample-3",
    label: "Sample trial 3",
    title: "Focused radiation for cancer in the liver",
    phase: "Phase 2",
    distance: "24 miles away",
    summary: "This trial tests precise radiation aimed at colon cancer in the liver. Every requirement we could read matches what you told us.",
    requirements: [
      {
        verdict: "met",
        type: "Must have",
        requirement: "You are 18 or older",
        quote: "Age 18 or above",
        explanation: "You are 58, which is above the minimum age.",
        patientFact: "Age 58"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "Your colon cancer has reached the liver",
        quote: "Histologically confirmed colorectal cancer with liver metastases",
        explanation: "You described colon cancer that was confirmed by biopsy and has spread to the liver.",
        patientFact: "Biopsy, spread to the liver"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You have three or fewer spots in the liver",
        quote: "One to three liver lesions",
        explanation: "Your last scan listed two spots.",
        patientFact: "Two liver spots"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You can look after yourself",
        quote: "ECOG performance status 0-2",
        explanation: "Your score of 1 is within the range.",
        patientFact: "ECOG status 1"
      },
      {
        verdict: "met",
        type: "Must not have",
        requirement: "You have not had radiation to the liver",
        quote: "Prior radiotherapy to the liver",
        explanation: "You said you have never had radiation.",
        patientFact: "No earlier radiation"
      }
    ],
    questions: [
      "Would radiation to the liver change when I could start other treatment?"
    ],
    records: [
      "Latest liver scan and its report",
      "Biopsy report"
    ]
  },
  {
    id: "sample-4",
    label: "Sample trial 4",
    title: "A blood test to guide the next treatment",
    phase: "Not a drug trial",
    distance: "31 miles away",
    summary: "This study uses a blood test to help pick the next treatment. You look eligible, apart from one question about time since your last chemotherapy.",
    requirements: [
      {
        verdict: "unknown",
        type: "Must have",
        requirement: "Your last chemotherapy was at least 3 weeks ago",
        quote: "At least 21 days since last cytotoxic therapy",
        explanation: "You gave the month of your last treatment but not the day.",
        patientFact: "Last treatment in November",
        settles: "The exact date of your last chemotherapy."
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You are 18 or older",
        quote: "Adults 18 years or older",
        explanation: "You are 58, which is above the minimum age.",
        patientFact: "Age 58"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "Your cancer has spread",
        quote: "Stage IV colorectal cancer",
        explanation: "Stage 4 and stage IV mean the same thing.",
        patientFact: "Stage 4"
      }
    ],
    questions: [
      "What was the exact date of my last chemotherapy?"
    ],
    records: [
      "Treatment summary"
    ]
  },
  {
    id: "sample-5",
    label: "Sample trial 5",
    title: "A cell therapy made from your own immune cells",
    phase: "Phase 1",
    distance: "38 miles away",
    summary: "This early trial turns your own immune cells into a treatment. It asks for a tumor marker that your report says you do not have.",
    requirements: [
      {
        verdict: "not_met",
        type: "Must have",
        requirement: "Your tumor has the marker the treatment looks for",
        quote: "MSI-high or mismatch repair deficient tumor",
        explanation: "Your report says the tumor is microsatellite stable, which is the opposite of what the trial needs.",
        patientFact: "Tumor is microsatellite stable"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You are between 18 and 70",
        quote: "Age 18 to 70 years",
        explanation: "You are 58, which is inside the range.",
        patientFact: "Age 58"
      },
      {
        verdict: "met",
        type: "Must have",
        requirement: "You can do light daily activities",
        quote: "ECOG 0-1",
        explanation: "Your score of 1 is within the range.",
        patientFact: "ECOG status 1"
      }
    ],
    questions: [
      "Is my tumor marker result final, or was it only a first test?"
    ],
    records: [
      "Tumor marker report"
    ]
  }
];

export const sampleAnswers = [
  {
    question: "What is still unknown for trial 1?",
    answer: "Two things are missing for sample trial 1:\n\n1. A kidney test from the last 28 days.\n2. A hepatitis B test result, which may already be in your records.\n\nIf both come back in range, the trial would move from \"Possible fit\" to \"Likely fit\"."
  },
  {
    question: "Which trial is closest to me?",
    answer: "Sample trial 1 is the closest, about 6 miles away. Sample trial 2 is 11 miles away, but one of its requirements is not met.\n\nSample trial 3 is 24 miles away and matches everything you have told us so far."
  },
  {
    question: "What does ECOG status 1 mean?",
    answer: "ECOG is a scale doctors use for how active you can be, from 0 (fully active) upward.\n\nA 1 means heavy activity is hard, but you can walk and do light work. All five trials either accept a 1 or do not list a limit in the requirements shown."
  }
];
