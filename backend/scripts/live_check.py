"""Searches the real ClinicalTrials.gov once and says whether the API behaves as the code expects.

    python -m backend.scripts.live_check            checks only
    python -m backend.scripts.live_check --record   also saves the reply as a test fixture

It uses an invented patient and sends no personal details.
"""

import json
import sys
from pathlib import Path

from ..trials.client import RegistryClient, build_params
from ..trials.errors import SearchUnavailable
from ..trials.filters import check
from ..trials.models import SearchRequest
from ..trials.places import locate
from ..trials.search import search_trials

FIXTURE = Path(__file__).parent.parent / "tests" / "fixtures" / "recorded_search.json"
PATIENT = SearchRequest(conditions=["colon cancer", "colorectal cancer"], age=58, sex="FEMALE", location="Chicago, IL")
KEEP_STUDIES = 15


def without_contacts(study: dict) -> dict:
    """Drops the names, phone numbers and emails of trial staff, which the tests do not need."""
    protocol = {k: v for k, v in study["protocolSection"].items() if k != "sponsorCollaboratorsModule"}
    places = protocol.get("contactsLocationsModule", {}).get("locations", [])
    protocol["contactsLocationsModule"] = {
        "locations": [{k: v for k, v in place.items() if k != "contacts"} for place in places]
    }
    return {"protocolSection": protocol}


def main() -> int:
    client = RegistryClient()
    home = locate(PATIENT.location)
    failures = 0

    def report(ok: bool, text: str) -> None:
        nonlocal failures
        failures += not ok
        print(("PASS  " if ok else "FAIL  ") + text)

    try:
        trials, total = client.search(PATIENT, home)
        anywhere = client.count_at_any_distance(PATIENT)
        result = search_trials(PATIENT, client)
    except SearchUnavailable as error:
        report(False, f"The registry can be searched: {error}")
        return 1

    outcomes = [check(trial, PATIENT, home)[0] for trial in trials]
    with_points = sum(any(site.lat is not None for site in trial.sites) for trial in trials)
    report(bool(trials), f"The registry answered: {total} trials near Chicago, {len(trials)} read")
    report(all(t.status == "RECRUITING" for t in trials), "Every trial read is recruiting")
    report(all(t.study_type == "INTERVENTIONAL" for t in trials), "Every trial read is interventional")
    report(with_points == len(trials), f"{with_points} of {len(trials)} trials have site coordinates")
    report(anywhere is not None and total < anywhere, f"The distance filter narrows the search: {total} of {anywhere}")
    far = outcomes.count("distance") + outcomes.count("no_open_us_site")
    print(f"INFO  {far} trials have no recruiting US site within {PATIENT.travel_miles} miles, by our own distances")
    report(bool(result.trials), f"{result.passed_filters} trials passed the exact filters; removed: {result.removed_by}")
    for item in result.trials[:5]:
        print(f"      {item.score:>3}  {item.distance_miles:>5} mi  {item.trial.nct_id}  {item.trial.title[:70]}")

    if "--record" in sys.argv and not failures:
        page = client._get(build_params(PATIENT, home))
        studies = [without_contacts(study) for study in page["studies"][:KEEP_STUDIES]]
        FIXTURE.parent.mkdir(exist_ok=True)
        FIXTURE.write_text(json.dumps({"totalCount": total, "studies": studies}, indent=1), encoding="utf-8")
        print(f"Saved {len(studies)} trials to {FIXTURE}")
    print("All checks passed." if not failures else f"{failures} checks failed.")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
