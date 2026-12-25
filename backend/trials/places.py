"""Turns a US ZIP code or "City, ST" into coordinates, without any network call."""

import math
import re
from statistics import fmean

import zipcodes

from .errors import UnknownLocation

EARTH_RADIUS_MILES = 3958.8

STATES = {
    "alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR", "california": "CA",
    "colorado": "CO", "connecticut": "CT", "delaware": "DE", "district of columbia": "DC",
    "florida": "FL", "georgia": "GA", "hawaii": "HI", "idaho": "ID", "illinois": "IL",
    "indiana": "IN", "iowa": "IA", "kansas": "KS", "kentucky": "KY", "louisiana": "LA",
    "maine": "ME", "maryland": "MD", "massachusetts": "MA", "michigan": "MI", "minnesota": "MN",
    "mississippi": "MS", "missouri": "MO", "montana": "MT", "nebraska": "NE", "nevada": "NV",
    "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
    "north carolina": "NC", "north dakota": "ND", "ohio": "OH", "oklahoma": "OK", "oregon": "OR",
    "pennsylvania": "PA", "puerto rico": "PR", "rhode island": "RI", "south carolina": "SC",
    "south dakota": "SD", "tennessee": "TN", "texas": "TX", "utah": "UT", "vermont": "VT",
    "virginia": "VA", "washington": "WA", "west virginia": "WV", "wisconsin": "WI", "wyoming": "WY",
}


def locate(location: str) -> tuple[float, float]:
    text = location.strip()
    if re.fullmatch(r"\d{5}(-\d{4})?", text):
        matches = zipcodes.matching(text)
    else:
        city, _, state = (part.strip() for part in text.partition(","))
        state = STATES.get(state.lower(), state.upper())
        matches = zipcodes.filter_by(city=city.title(), state=state) if city and state else []
    points = [(float(m["lat"]), float(m["long"])) for m in matches if m["lat"] and m["long"]]
    points = [p for p in points if p != (0.0, 0.0)]
    if not points:
        raise UnknownLocation(f"Could not find {text!r}. Use a US ZIP code, or a city and state such as Chicago, IL.")
    return fmean(p[0] for p in points), fmean(p[1] for p in points)


def miles_between(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * EARTH_RADIUS_MILES * math.asin(math.sqrt(h))
