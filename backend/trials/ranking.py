"""Scores a trial out of 100 and says why, so the order can always be explained.

Condition match counts for up to 50 points, distance 35 and preferred phase 15.
"""

import re

from .models import SearchRequest, Trial


def _words(text: str) -> str:
    return " " + " ".join(re.findall(r"[a-z0-9]+", text.lower())) + " "


def _mentions(text: str, phrases: list[str]) -> bool:
    return any(_words(phrase) in _words(text) for phrase in phrases)


def score(trial: Trial, request: SearchRequest, miles: float) -> tuple[int, list[str]]:
    reasons = []
    if any(_mentions(condition, request.conditions) for condition in trial.conditions):
        points = 50
        reasons.append("Studies your condition")
    elif _mentions(trial.title, request.conditions) or any(_mentions(k, request.conditions) for k in trial.keywords):
        points = 35
        reasons.append("Names your condition in its title or keywords")
    else:
        points = 10
        reasons.append("Listed by the registry as related to your condition")

    points += round(35 * max(0.0, 1 - miles / request.travel_miles))
    reasons.append("Less than a mile away" if miles < 1 else f"About {miles:.0f} miles away")

    if set(trial.phases) & set(request.preferred_phases):
        points += 15
        reasons.append("In a phase you prefer")
    return points, reasons
