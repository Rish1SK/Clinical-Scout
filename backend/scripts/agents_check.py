"""Runs both agents once on an invented patient, using your Groq key and the live registry.

    python -m backend.scripts.agents_check

It uses about 6,000 tokens of the free daily allowance and prints what each agent produced.
"""

import sys

from ..agents.checker import check_trial
from ..agents.errors import ModelUnavailable
from ..agents.intake import find_trials, read_description
from ..agents.model import ModelClient
from ..trials.client import RegistryClient
from ..trials.errors import SearchUnavailable

DESCRIPTION = (
    "I am a 58 year old woman in Chicago, IL with stage 4 colon cancer that has spread to my liver. "
    "I have had two chemotherapy treatments, FOLFOX and then FOLFIRI, and the last one ended in November. "
    "My ECOG status is 1. A brain scan in the spring was clear. I can travel up to 50 miles."
)


def main() -> int:
    model, registry = ModelClient(), RegistryClient()
    try:
        profile = read_description(DESCRIPTION, model)
        print("AGENT 1: profile")
        print(f"  age {profile.age}, sex {profile.sex}, {profile.location}, up to {profile.travel_miles} miles")
        for fact in profile.facts:
            print(f"  {fact.name.value}: {fact.value} ({fact.source})")
        print(f"  still missing: {', '.join(profile.missing()) or 'nothing'}")

        found = find_trials(profile, model, registry)
        print("\nAGENT 1: searches")
        for search in found.tried:
            print(f"  {search.conditions} {search.terms}: {search.found_by_registry} found, {search.passed_filters} suit the limits")
        if not found.result.trials:
            print("  Nothing to check.")
            return 1

        top = found.result.trials[0]
        result = check_trial(top.trial, profile, model)
    except (ModelUnavailable, SearchUnavailable) as error:
        print(f"FAIL  {error}")
        return 1

    print(f"\nAGENT 2: {result.nct_id}, {top.trial.title}")
    print(f"  Result: {result.fit}, {result.counts}")
    print(f"  {result.summary}")
    for item in result.requirements:
        print(f"\n  [{item.verdict}] {item.plain}\n    Trial: {item.quote}\n    You: {item.patient_fact or '-'}\n    Why: {item.why}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
