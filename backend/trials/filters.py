"""The exact rules. A missing fact never removes a trial; it is reported as unchecked."""

import re

from .models import SearchRequest, Site, Trial
from .places import miles_between

UNITED_STATES = "United States"
YEARS_PER_UNIT = {"year": 1.0, "month": 1 / 12, "week": 7 / 365.25, "day": 1 / 365.25, "hour": 1 / 8766, "minute": 1 / 525960}


def parse_age(text: str) -> tuple[float, float] | None:
    """Reads "18 Years" as (18.0, 1.0): the age in years, and the size of its unit."""
    match = re.fullmatch(r"(\d+)\s+(year|month|week|day|hour|minute)s?", text.strip().lower())
    if not match:
        return None
    unit = YEARS_PER_UNIT[match[2]]
    return int(match[1]) * unit, unit


def age_fits(age: int, minimum: str | None, maximum: str | None) -> bool | None:
    """None means the trial's limit could not be read.

    A patient aged 70 may be anything up to their 71st birthday, and a limit of
    "70 Years" includes that whole year, so the two ranges only have to overlap.
    """
    low = parse_age(minimum) if minimum else (0.0, 1.0)
    high = parse_age(maximum) if maximum else (200.0, 1.0)
    if low and age + 1 <= low[0]:
        return False
    if high and age >= high[0] + high[1]:
        return False
    return True if low and high else None


def nearest_open_site(trial: Trial, home: tuple[float, float]) -> tuple[Site, float] | None:
    """The closest US site that is recruiting. A site with no status follows the trial's own."""
    distances = [
        (site, miles_between(home, (site.lat, site.lon)))
        for site in trial.sites
        if site.country == UNITED_STATES
        and site.status in (None, "RECRUITING")
        and site.lat is not None
        and site.lon is not None
    ]
    return min(distances, key=lambda pair: pair[1], default=None)


def check(trial: Trial, request: SearchRequest, home: tuple[float, float]) -> tuple[str | None, list[str], tuple[Site, float] | None]:
    """Returns the rule that removes the trial (or None), the unchecked rules, and the nearest site."""
    unchecked = []
    if trial.status != "RECRUITING":
        return "status", unchecked, None
    if trial.study_type != "INTERVENTIONAL":
        return "study_type", unchecked, None

    if request.age is None:
        fits = None if trial.minimum_age or trial.maximum_age else True
    else:
        fits = age_fits(request.age, trial.minimum_age, trial.maximum_age)
    if fits is False:
        return "age", unchecked, None
    if fits is None:
        unchecked.append("age")

    if trial.sex != "ALL":
        if request.sex is None:
            unchecked.append("sex")
        elif trial.sex != request.sex:
            return "sex", unchecked, None

    nearest = nearest_open_site(trial, home)
    if nearest is None:
        return "no_open_us_site", unchecked, None
    if nearest[1] > request.travel_miles:
        return "distance", unchecked, nearest
    return None, unchecked, nearest
