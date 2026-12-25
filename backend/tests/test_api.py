import pytest
from fastapi.testclient import TestClient

from backend.main import app, get_client, get_model
from backend.tests.fake_model import limited, model, said
from backend.tests.fake_registry import FakeSession, page, study
from backend.tests.test_checker import GOOD, CRITERIA, reply
from backend.tests.test_intake import READ, TEXT
from backend.trials.client import RegistryClient

PATIENT = {"age": 58, "location": "Chicago, IL", "conditions": ["colon cancer"], "facts": [{"name": "stage", "value": "Stage 4"}]}


@pytest.fixture
def post():
    def run(path, body, model_replies=(), registry_replies=()):
        client, _, _ = model(*model_replies)
        app.dependency_overrides[get_model] = lambda: client
        app.dependency_overrides[get_client] = lambda: RegistryClient(FakeSession(*registry_replies), retry_wait=0)
        return TestClient(app).post(f"/api{path}", json=body)

    yield run
    app.dependency_overrides.clear()


def test_a_description_goes_all_the_way_to_a_check(post):
    read = post("/profile", {"text": TEXT}, [said(READ)]).json()
    assert read["missing"] == ["sex", "prior_treatments"]
    found = post("/shortlist", read["profile"], [], [page(*[study(f"NCT0000000{n}") for n in range(6)])]).json()
    assert len(found["result"]["trials"]) == 6
    nct_id = found["result"]["trials"][0]["trial"]["nct_id"]
    checked = post(f"/trials/{nct_id}/check", read["profile"], [reply(GOOD)], [study(nct_id, eligibilityCriteria=CRITERIA)])
    assert checked.status_code == 200 and checked.json()["requirements"]


@pytest.mark.parametrize(
    "path, body, model_replies, registry_replies, status, code",
    [
        ("/profile", {"text": TEXT}, [limited(9999)], [], 503, "allowance_used"),
        ("/profile", {"text": TEXT}, [(401, {})], [], 503, "model_unavailable"),
        ("/shortlist", {**PATIENT, "location": None}, [], [], 422, "profile_incomplete"),
        ("/shortlist", {**PATIENT, "conditions": ["x" * 101]}, [], [], 422, "profile_incomplete"),
        ("/shortlist", PATIENT, [], [(403, {})], 503, "search_unavailable"),
        ("/trials/NCT00000001/check", PATIENT, [], [(404, {})], 404, "unknown_trial"),
    ],
)
def test_each_failure_has_its_own_code(post, path, body, model_replies, registry_replies, status, code):
    response = post(path, body, model_replies, registry_replies)
    assert (response.status_code, response.json()["code"]) == (status, code)


def test_a_trial_id_cannot_reach_another_address(post):
    assert post("/trials/NCT1%2F..%2Fx/check", PATIENT).status_code in (404, 422)
