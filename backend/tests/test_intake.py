from backend.agents.intake import find_trials, read_description
from backend.agents.profile import FactName, Profile
from backend.tests.fake_model import model, said
from backend.tests.fake_registry import FakeSession, page, study
from backend.trials.client import RegistryClient

TEXT = "I am 58 and live in Chicago, IL. I have stage 4 colon cancer. My ECOG is 1."
READ = {
    "age": 58, "sex": None, "location": "Chicago, IL", "travel_miles": None, "preferred_phases": [],
    "facts": [
        {"name": "condition", "value": "Colon cancer", "said": "colon cancer"},
        {"name": "stage", "value": "Stage 4", "said": "Stage 4"},
        {"name": "biomarkers", "value": "KRAS mutation", "said": "KRAS positive"},
    ],
    "conflicts": [], "conditions": ["colon cancer", " ", "colon cancer"], "terms": [],
}
PATIENT = Profile(age=58, sex="FEMALE", location="Chicago, IL", conditions=["colon cancer"])


def trials(count, total=None):
    return page(*[study(f"NCT{n}") for n in range(count)], total=total)


def shortlist(model_replies, pages):
    client, groq, _ = model(*[said(r) for r in model_replies])
    registry = FakeSession(*pages)
    return find_trials(PATIENT, client, RegistryClient(registry, retry_wait=0)), groq, registry


def words(*conditions, terms=(), give_up=False):
    return {"give_up": give_up, "conditions": list(conditions), "terms": list(terms)}


def test_reads_a_description():
    client, groq, _ = model(said(READ))
    profile = read_description(TEXT, client)
    assert profile.age == 58 and profile.travel_miles == 50
    assert profile.conditions == ["colon cancer"]
    assert profile.missing() == ["sex", "prior_treatments"]
    assert groq.asked[0]["model"] == "openai/gpt-oss-20b"


def test_a_fact_the_patient_did_not_say_is_marked_inferred():
    client, _, _ = model(said(READ))
    sources = {fact.name: fact.source for fact in read_description(TEXT, client).facts}
    assert sources == {FactName.condition: "stated", FactName.stage: "stated", FactName.biomarkers: "inferred"}


def test_conflicting_facts_are_kept_but_not_used():
    conflict = {"name": "stage", "first": "Stage 4", "second": "Stage 2"}
    client, _, _ = model(said({**READ, "conflicts": [conflict]}))
    profile = read_description(TEXT, client)
    assert len(profile.conflicts) == 1 and FactName.stage not in profile.values()


def test_out_of_range_values_are_dropped():
    client, _, _ = model(said({**READ, "age": 580, "travel_miles": 0}))
    profile = read_description(TEXT, client)
    assert profile.age is None and profile.travel_miles == 50


def test_a_useful_first_search_needs_no_model_call():
    found, groq, _ = shortlist([], [trials(8)])
    assert len(found.tried) == 1 and groq.asked == []


def test_too_few_trials_tries_other_words_and_keeps_the_better_result():
    found, _, registry = shortlist([words("colorectal cancer")], [trials(1), trials(9)])
    assert found.result.passed_filters == 9
    assert [t.passed_filters for t in found.tried] == [1, 9]
    assert registry.asked[1]["query.cond"] == '"colorectal cancer"'
    assert registry.asked[1]["filter.geo"] == registry.asked[0]["filter.geo"]


def test_too_many_trials_narrows_but_not_to_nothing():
    found, groq, _ = shortlist(
        [words("colon cancer", terms=["BRAF"]), words("colon cancer", terms=["KRAS"])],
        [trials(9, total=900), trials(1), trials(7)],
    )
    assert "too many" in groq.asked[0]["messages"][1]["content"]
    assert found.result.passed_filters == 7


def test_stops_after_three_searches():
    found, groq, _ = shortlist([words("b"), words("c")], [trials(1), trials(2), trials(1)])
    assert len(found.tried) == 3 and len(groq.asked) == 2
    assert found.result.passed_filters == 2


def test_stops_when_out_of_ideas_or_repeating():
    for reply in (words("x", give_up=True), words("colon cancer"), words(" ")):
        found, _, _ = shortlist([reply], [trials(1)])
        assert len(found.tried) == 1


def test_a_later_failure_keeps_the_first_result():
    client, _, _ = model((401, {}))
    found = find_trials(PATIENT, client, RegistryClient(FakeSession(trials(2))))
    assert found.result.passed_filters == 2
    client, _, _ = model(said(words("b")))
    found = find_trials(PATIENT, client, RegistryClient(FakeSession(trials(2), (403, {}))))
    assert found.result.passed_filters == 2 and len(found.tried) == 1
