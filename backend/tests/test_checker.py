import pytest

from backend.agents.checker import check_trial, number_lines
from backend.agents.profile import Conflict, Fact, FactName, Profile
from backend.tests.fake_model import model, said
from backend.tests.fake_registry import study
from backend.trials.client import parse_study

CRITERIA = """Inclusion Criteria:

* Stage IV colon cancer
* ECOG performance status 0-1
* Creatinine clearance \\>= 50 mL/min

Exclusion Criteria:

1. Known active hepatitis B infection
"""
PATIENT = Profile(
    age=58,
    facts=[
        Fact(name=FactName.stage, value="Stage 4"),
        Fact(name=FactName.ecog_status, value="1", source="inferred"),
    ],
)


def answer(line, fact, verdict, settles=None):
    return {"line": line, "plain": f"Requirement {line}", "fact": fact, "why": "Because.", "verdict": verdict, "settles": settles}


GOOD = [
    answer(1, "stage", "met"),
    answer(2, "ecog_status", "met"),
    answer(3, "kidney_function", "unknown", "A recent creatinine result"),
    answer(4, "infections", "unknown", "A hepatitis B test result"),
]


def reply(requirements, **extra):
    return said({"requirements": requirements, "about": "This trial tests a tablet.", "questions": ["Q?", "Q?"], "records": [], **extra})


def check(requirements, criteria=CRITERIA, patient=PATIENT):
    client, groq, _ = model(reply(requirements))
    return check_trial(parse_study(study(eligibilityCriteria=criteria)), patient, client), groq


def by_quote(result):
    return {item.quote: item for item in result.requirements}


def test_lines_drop_headings_and_keep_their_section():
    lines = number_lines(CRITERIA)
    assert [(line.number, line.kind) for line in lines] == [
        (1, "must_have"), (2, "must_have"), (3, "must_have"), (4, "must_not_have"),
    ]
    assert lines[2].text == "Creatinine clearance >= 50 mL/min"


@pytest.mark.parametrize("line", ["* Meets inclusion criteria of the parent study", "* No exclusion"])
def test_a_criterion_that_mentions_criteria_is_not_a_heading(line):
    assert len(number_lines(line)) == 1


def test_non_inclusion_heading_means_exclusion():
    assert number_lines("Non-inclusion criteria:\n* Pregnant")[0].kind == "must_not_have"


def test_quotes_and_patient_words_come_from_code():
    result, groq = check(GOOD)
    item = by_quote(result)["Stage IV colon cancer"]
    assert (item.verdict, item.patient_fact, item.inferred) == ("met", "Stage 4", False)
    assert by_quote(result)["ECOG performance status 0-1"].inferred
    assert groq.asked[0]["model"] == "openai/gpt-oss-120b"
    assert "1. Stage IV colon cancer" in groq.asked[0]["messages"][1]["content"]


def test_result_is_worked_out_from_the_verdicts():
    result, _ = check(GOOD)
    assert result.fit == "likely" and result.counts == {"met": 2, "unknown": 2, "not_met": 0}
    assert result.summary == "This trial tests a tablet. Nothing rules you out so far, but 2 requirements are still unknown."
    assert [item.verdict for item in result.requirements] == ["unknown", "unknown", "met", "met"]
    assert result.questions == ["Q?"]


def test_one_failed_requirement_means_not_a_fit():
    result, _ = check([answer(1, "stage", "not_met"), *GOOD[1:]])
    assert result.fit == "not_a_fit" and result.requirements[0].verdict == "not_met"


def test_an_unknown_core_fact_is_only_a_possible_fit():
    result, _ = check([answer(1, "prior_treatments", "unknown"), *GOOD[1:]])
    assert result.fit == "possible"


def test_a_verdict_with_no_fact_behind_it_becomes_unknown():
    result, _ = check([*GOOD[:3], answer(4, "infections", "met")])
    item = by_quote(result)["Known active hepatitis B infection"]
    assert item.verdict == "unknown" and item.patient_fact is None


def test_a_conflicting_fact_decides_nothing():
    unsettled = PATIENT.model_copy(update={"conflicts": [Conflict(name=FactName.stage, first="4", second="2")]})
    result, _ = check(GOOD, patient=unsettled)
    assert by_quote(result)["Stage IV colon cancer"].verdict == "unknown"
    assert result.fit == "possible"


def test_a_skipped_or_invented_line_never_disappears_or_appears():
    result, _ = check([*GOOD[:3], answer(99, "stage", "not_met")])
    assert len(result.requirements) == 4
    assert by_quote(result)["Known active hepatitis B infection"].verdict == "unknown"
    assert result.fit == "possible"


def test_one_line_can_hold_two_requirements():
    result, _ = check([GOOD[0], *GOOD])
    assert len(result.requirements) == 5


def test_long_criteria_are_checked_in_parts():
    criteria = "\n".join(f"* Rule {n}" for n in range(1, 61))
    client, groq, _ = model(
        reply([answer(n, "stage", "met") for n in range(1, 41)]),
        reply([answer(n, "stage", "met") for n in range(41, 61)]),
    )
    result = check_trial(parse_study(study(eligibilityCriteria=criteria)), PATIENT, client)
    assert len(groq.asked) == 2 and result.counts["met"] == 60


def test_no_criteria_is_not_a_likely_fit():
    client, groq, _ = model()
    result = check_trial(parse_study(study(eligibilityCriteria="")), PATIENT, client)
    assert result.fit == "possible" and groq.asked == []
    assert result.summary == "This trial lists no criteria to check."
