# ClinicalScout

ClinicalScout turns a patient's own description into a short, evidence-backed list of recruiting clinical trials to discuss with their doctor.

It is a portfolio demo. Use invented patients only. It does not give medical advice.

## The problem

Seriously ill patients who look for a trial face three problems at once:

- **Too much to read.** Public registries return long lists written for researchers.
- **Dead ends.** It is hard to tell which trials are still recruiting.
- **Real life.** A trial may fit medically and still be too far away.

## How it works

1. The patient describes their situation in plain language.
2. **Agent 1** turns it into a list of facts, which the patient checks and corrects.
3. The app searches [ClinicalTrials.gov](https://clinicaltrials.gov) live. Code, not a model, removes trials that fail on status, age, sex or distance, and ranks the rest.
4. **Agent 2** reads each trial's requirements and marks every one as met, not met or unknown.
5. Code adds the trial's exact words as proof and works out the overall result from those verdicts.

The best five trials are checked automatically. The others are checked on request, because the free model plan allows about two checks a minute.

## Tech stack

| Part | Technology |
| --- | --- |
| Website | React 19, built with Vite |
| API | FastAPI, Python 3.11 or newer |
| Models | GPT-OSS 20B and 120B on Groq's free plan |
| Trial data | ClinicalTrials.gov API, version 2 |

## Run it

You need Python 3.11 or newer, Node.js 22.12 or newer (22, 24 or 26), and a free [Groq key](https://console.groq.com/keys).

Copy `backend/.env.example` to a file named `.env` in this folder and add your key. Git ignores `.env`.

In PowerShell, from this folder, start the API:

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python -m pip install -r backend\requirements-dev.txt
backend\.venv\Scripts\python -m uvicorn backend.main:app --port 8000
```

In a second window, start the website. It opens at http://localhost:3000.

```powershell
cd clinicalscout-frontend
npm install
npm start
```

**Open the sample case** needs no key and no API.

The API has no sign-in yet, so run it only on your own computer.

## Check it

```powershell
backend\.venv\Scripts\python -m pytest backend
cd clinicalscout-frontend
npm test
```

These tests use no network and no key. To try the real services, open **Actions > Live check > Run workflow** on GitHub. It reads the key from a repository secret named `GROQ_API_KEY`. The same checks can be run locally, as described in [backend/README.md](backend/README.md).

## Folders

```
backend/                  API, trial search, agents and their tests
clinicalscout-frontend/   Website and its tests
.github/workflows/        The live check
```

## Planned

A question loop that settles unknowns, second looks at close calls, saved cases with sign-in, follow-up chat on real cases, a doctor's summary, PDF and Markdown exports, a research log, and alerts for new trials.

## Team

ClinicalScout began as a project in IBM SkillsBuild, Spring 2026, by Jagadeshwar Muthukumaran and Rishi Senthil Kumar. It no longer uses any IBM service.
