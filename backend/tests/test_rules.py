import pytest

from backend.trials.errors import UnknownLocation
from backend.trials.filters import age_fits, nearest_open_site
from backend.trials.client import parse_study
from backend.trials.places import locate, miles_between
from backend.tests.fake_registry import MILWAUKEE, site, study

HOME = (41.88, -87.63)


@pytest.mark.parametrize(
    "age, minimum, maximum, expected",
    [
        (18, "18 Years", None, True),
        (17, "18 Years", None, False),
        (70, None, "70 Years", True),
        (71, None, "70 Years", False),
        (58, None, None, True),
        (0, "6 Months", "5 Years", True),  # may already be six months old
        (1, None, "11 Months", False),
        (1, None, "18 Months", True),  # may be under 19 months
        (58, "18 Years", "about seventy", None),  # unreadable limit
        (17, "18 Years", "about seventy", False),
    ],
)
def test_age_limits(age, minimum, maximum, expected):
    assert age_fits(age, minimum, maximum) is expected


def test_locates_zip_and_city():
    for text in ("60601", "60601-1234", "Chicago, IL", "chicago, illinois"):
        assert miles_between(locate(text), HOME) < 10


@pytest.mark.parametrize("text", ["Nowhereville, IL", "Chicago", "00000", ", IL"])
def test_rejects_unknown_places(text):
    with pytest.raises(UnknownLocation):
        locate(text)


def test_distance_is_in_miles():
    assert miles_between((40.7128, -74.0060), (34.0522, -118.2437)) == pytest.approx(2446, abs=10)


def test_nearest_site_must_be_open_and_in_the_us():
    trial = parse_study(study(sites=[
        site(status="COMPLETED"), site(country="Canada"), site(MILWAUKEE, city="Milwaukee"),
    ]))
    nearest, miles = nearest_open_site(trial, HOME)
    assert nearest.city == "Milwaukee"
    assert miles == pytest.approx(81, abs=3)


def test_site_without_a_status_follows_the_trial():
    assert nearest_open_site(parse_study(study(sites=[site(status=None)])), HOME)
