import pytest
import requests
from fastapi.testclient import TestClient

from backend.main import app, get_client
from backend.tests.fake_registry import MILWAUKEE, FakeSession, page, site, study
from backend.trials.client import RegistryClient

PATIENT = {"conditions": ["colon cancer"], "age": 58, "sex": "FEMALE", "location": "Chicago, IL"}


@pytest.fixture
def ask():
    def run(*replies, **changes):
        session = FakeSession(*replies)
        app.dependency_overrides[get_client] = lambda: RegistryClient(session, retry_wait=0)
        return TestClient(app).post("/api/trials/search", json={**PATIENT, **changes}), session

    yield run
    app.dependency_overrides.clear()


def ids(response):
    return [item["trial"]["nct_id"] for item in response.json()["trials"]]


def test_asks_for_recruiting_trials_nearby(ask):
    _, session = ask(page(study()), terms=["KRAS G12C"])
    asked = session.asked[0]
    assert asked["query.cond"] == '"colon cancer"'
    assert asked["query.term"] == '"KRAS G12C"'
    assert asked["filter.overallStatus"] == "RECRUITING"
    assert asked["filter.geo"].startswith("distance(41.") and asked["filter.geo"].endswith(",50mi)")


def test_quotes_in_a_condition_cannot_change_the_query(ask):
    _, session = ask(page(study()), conditions=['x" OR AREA[Phase]PHASE1 OR "y'])
    assert session.asked[0]["query.cond"].count('"') == 2


def test_each_rule_removes_its_trial_and_is_counted(ask):
    response, _ = ask(page(
        study("NCT1"),
        study("NCT2", status="COMPLETED"),
        study("NCT3", study_type="OBSERVATIONAL"),
        study("NCT4", maximumAge="50 Years"),
        study("NCT5", sex="MALE"),
        study("NCT6", sites=[site(MILWAUKEE)]),
        study("NCT7", sites=[site(country="France")]),
    ))
    assert ids(response) == ["NCT1"]
    assert response.json()["removed_by"] == {
        "status": 1, "study_type": 1, "age": 1, "sex": 1, "distance": 1, "no_open_us_site": 1,
    }


def test_a_missing_fact_keeps_the_trial_and_says_so(ask):
    response, _ = ask(page(study(sex="MALE", minimumAge="18 Years")), age=None, sex=None)
    assert response.json()["trials"][0]["unchecked"] == ["age", "sex"]


def test_ranks_by_condition_then_distance_then_phase(ask):
    response, _ = ask(
        page(
            study("NCT_RELATED", conditions=["Solid Tumor"]),
            study("NCT_FAR", sites=[site(MILWAUKEE)]),
            study("NCT_NEAR"),
            study("NCT_PHASE", phases=["PHASE3"]),
        ),
        travel_miles=100, preferred_phases=["PHASE3"],
    )
    assert ids(response) == ["NCT_PHASE", "NCT_NEAR", "NCT_FAR", "NCT_RELATED"]
    assert "In a phase you prefer" in response.json()["trials"][0]["reasons"]


def test_part_of_a_word_is_not_a_condition_match(ask):
    response, _ = ask(page(study(conditions=["Scallop Allergy"])), conditions=["ALL"])
    assert response.json()["trials"][0]["reasons"][0] == "Listed by the registry as related to your condition"


def test_shortlist_stops_at_twenty_but_counts_all(ask):
    response, _ = ask(page(*[study(f"NCT{n}") for n in range(30)]))
    assert len(ids(response)) == 20 and response.json()["passed_filters"] == 30


def test_reads_at_most_three_pages(ask):
    pages = [page(study(f"NCT{n}"), total=900, next_token=f"t{n}") for n in range(3)]
    response, session = ask(*pages)
    assert [asked.get("pageToken") for asked in session.asked] == [None, "t0", "t1"]
    assert response.json()["read"] == 3 and response.json()["found_by_registry"] == 900


def test_nothing_nearby_reports_matches_further_away(ask):
    response, session = ask(page(), page(study(), total=12))
    assert response.status_code == 200
    assert response.json()["trials"] == [] and response.json()["found_at_any_distance"] == 12
    assert "filter.geo" not in session.asked[1]


def test_nothing_nearby_still_answers_if_the_hint_fails(ask):
    response, _ = ask(page(), (500, {}), (500, {}))
    assert response.status_code == 200 and response.json()["found_at_any_distance"] is None


@pytest.mark.parametrize(
    "replies, calls",
    [
        ([requests.ConnectionError(), requests.ConnectionError()], 2),
        ([requests.Timeout(), requests.Timeout()], 2),
        ([(503, {}), (503, {})], 2),
        ([(403, {})], 1),
        ([(400, {})], 1),
        ([b"<html>"], 1),
        ([[]], 1),
        ([{"studies": [{"protocolSection": {}}]}], 1),
        ([{"unexpected": True}], 1),
    ],
)
def test_a_failed_search_never_looks_like_no_trials(ask, replies, calls):
    replies = [(200, r) if isinstance(r, bytes) else r for r in replies]
    response, session = ask(*replies)
    assert response.status_code == 503
    assert response.json()["code"] == "search_unavailable"
    assert len(session.asked) == calls


def test_recovers_after_one_retry(ask):
    response, _ = ask((503, {}), page(study("NCT1")))
    assert ids(response) == ["NCT1"]


def test_same_search_is_read_once():
    session = FakeSession(page(study()))
    client = RegistryClient(session)
    app.dependency_overrides[get_client] = lambda: client
    try:
        first, second = (TestClient(app).post("/api/trials/search", json=PATIENT) for _ in range(2))
    finally:
        app.dependency_overrides.clear()
    assert first.json() == second.json() and len(session.asked) == 1


def test_unknown_place_is_explained(ask):
    response, session = ask(location="Atlantis, ZZ")
    assert response.status_code == 422 and response.json()["code"] == "unknown_location"
    assert session.asked == []


def test_blank_condition_is_refused(ask):
    assert ask(conditions=["  "])[0].status_code == 422
