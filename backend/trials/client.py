"""Reads trials from the ClinicalTrials.gov REST API, version 2. No key is needed."""

import time
from typing import Any

import requests

from .errors import SearchUnavailable, UnknownTrial
from .models import SearchRequest, Site, Trial

API_URL = "https://clinicaltrials.gov/api/v2/studies"
PAGE_SIZE = 100
MAX_PAGES = 3
TIMEOUT_SECONDS = 15
CACHE_SECONDS = 600
MAX_CACHED = 100
RETRY_STATUSES = {429, 500, 502, 503, 504}


def phrase_query(phrases: list[str]) -> str:
    """Quotes each phrase, so words in it cannot act as search operators."""
    return " OR ".join('"' + phrase.replace("\\", " ").replace('"', " ") + '"' for phrase in phrases)


def build_params(request: SearchRequest, near: tuple[float, float] | None) -> dict[str, str]:
    params = {
        "query.cond": phrase_query(request.conditions),
        "filter.overallStatus": "RECRUITING",
        "filter.advanced": "AREA[StudyType]INTERVENTIONAL",
        "sort": "@relevance",
        "countTotal": "true",
        "pageSize": str(PAGE_SIZE),
    }
    if request.terms:
        params["query.term"] = phrase_query(request.terms)
    if near:
        params["filter.geo"] = f"distance({near[0]:.4f},{near[1]:.4f},{request.travel_miles}mi)"
    return params


def parse_study(study: dict[str, Any]) -> Trial:
    protocol = study["protocolSection"]
    identification = protocol["identificationModule"]
    eligibility = protocol.get("eligibilityModule", {})
    design = protocol.get("designModule", {})
    conditions = protocol.get("conditionsModule", {})
    sites = []
    for location in protocol.get("contactsLocationsModule", {}).get("locations", []):
        point = location.get("geoPoint") or {}
        sites.append(
            Site(
                facility=location.get("facility"),
                city=location.get("city"),
                state=location.get("state"),
                country=location.get("country"),
                status=location.get("status"),
                lat=point.get("lat"),
                lon=point.get("lon"),
            )
        )
    return Trial(
        nct_id=identification["nctId"],
        title=identification.get("briefTitle") or identification["nctId"],
        status=protocol["statusModule"]["overallStatus"],
        study_type=design.get("studyType"),
        phases=design.get("phases", []),
        conditions=conditions.get("conditions", []),
        keywords=conditions.get("keywords", []),
        summary=protocol.get("descriptionModule", {}).get("briefSummary", ""),
        criteria=eligibility.get("eligibilityCriteria", ""),
        sex=eligibility.get("sex", "ALL"),
        minimum_age=eligibility.get("minimumAge"),
        maximum_age=eligibility.get("maximumAge"),
        sites=sites,
    )


class RegistryClient:
    def __init__(self, session: requests.Session | None = None, retry_wait: float = 1.0):
        self._session = session or requests.Session()
        self._retry_wait = retry_wait
        self._cache: dict[tuple, tuple[float, dict]] = {}

    def search(self, request: SearchRequest, near: tuple[float, float]) -> tuple[list[Trial], int]:
        """Returns the trials read, most relevant first, and how many the registry matched."""
        params = build_params(request, near)
        trials: list[Trial] = []
        total = None
        for _ in range(MAX_PAGES):
            page = self._get(params)
            try:
                trials += [parse_study(study) for study in page["studies"]]
            except (KeyError, TypeError, AttributeError, ValueError) as error:
                raise SearchUnavailable("ClinicalTrials.gov sent a reply in an unexpected format") from error
            total = page.get("totalCount", total)
            if not page.get("nextPageToken"):
                break
            params = {**params, "pageToken": page["nextPageToken"]}
        return trials, total if total is not None else len(trials)

    def count_at_any_distance(self, request: SearchRequest) -> int | None:
        return self._get({**build_params(request, near=None), "pageSize": "1", "fields": "NCTId"}).get("totalCount")

    def trial(self, nct_id: str) -> Trial:
        try:
            return parse_study(self._get({}, f"/{nct_id}"))
        except (KeyError, TypeError, AttributeError, ValueError) as error:
            raise SearchUnavailable("ClinicalTrials.gov sent a reply in an unexpected format") from error

    def _get(self, params: dict[str, str], path: str = "") -> dict:
        key = (path, *sorted(params.items()))
        cached = self._cache.get(key)
        if cached and time.monotonic() - cached[0] < CACHE_SECONDS:
            return cached[1]
        page = self._fetch(params, path)
        if len(self._cache) >= MAX_CACHED:
            self._cache.pop(next(iter(self._cache)), None)
        self._cache[key] = (time.monotonic(), page)
        return page

    def _fetch(self, params: dict[str, str], path: str) -> dict:
        """One automatic retry, only for failures that may pass."""
        for attempt in range(2):
            try:
                response = self._session.get(API_URL + path, params=params, timeout=TIMEOUT_SECONDS)
            except requests.RequestException as error:
                problem, cause = "ClinicalTrials.gov could not be reached", error
            else:
                if response.status_code == 200:
                    try:
                        page = response.json()
                    except ValueError as error:
                        raise SearchUnavailable("ClinicalTrials.gov did not send JSON") from error
                    if not isinstance(page, dict):
                        raise SearchUnavailable("ClinicalTrials.gov sent a reply in an unexpected format")
                    return page
                if response.status_code == 404 and path:
                    raise UnknownTrial("ClinicalTrials.gov has no trial with that ID")
                problem, cause = f"ClinicalTrials.gov answered with status {response.status_code}", None
                if response.status_code not in RETRY_STATUSES:
                    break
            if attempt == 0:
                time.sleep(self._retry_wait)
        raise SearchUnavailable(problem) from cause
