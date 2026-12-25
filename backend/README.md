# ClinicalScout backend

The API behind the website. It has the trial search and the two agents.

Run these from the project folder, in PowerShell. Python 3.11 or newer is needed.

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python -m pip install -r backend\requirements-dev.txt
backend\.venv\Scripts\python -m pytest backend
backend\.venv\Scripts\python -m backend.scripts.live_check --record
backend\.venv\Scripts\python -m backend.scripts.agents_check
backend\.venv\Scripts\python -m uvicorn backend.main:app --port 8000
```

The agents need your own free Groq key in a `.env` file in the project folder. See `backend/.env.example`.

- **Tests** use hand-written replies, and need no network and no key.
- **The live check** searches ClinicalTrials.gov for an invented patient, checks that the API behaves as the code expects, and saves the reply for the tests, without staff contact details.
- **The agents check** runs both agents once on an invented patient. It uses about 6,000 tokens of the daily allowance.
- **The API** can be tried at http://localhost:8000/docs.

`POST /api/trials/search` reads up to 300 recruiting US trials near the patient, removes those that fail an exact rule (status, study type, age, sex, distance), and returns the best 20 with a score and reasons. If ClinicalTrials.gov cannot be searched it answers 503 `search_unavailable`, never an empty list.

The agents add three more endpoints:

| Endpoint | What it does |
| --- | --- |
| `POST /api/profile` | Agent 1 turns a description into facts, and says which came from the patient's own words |
| `POST /api/shortlist` | Agent 1 searches, changing only its search words, up to three times |
| `POST /api/trials/{nct_id}/check` | Agent 2 gives every requirement a verdict; code adds the quotes and works out the overall result |

These endpoints have no sign-in yet, so run them only on your own computer.

ZIP code coordinates come from the `zipcodes` package, which uses [GeoNames](https://www.geonames.org/) data (CC BY 4.0).
