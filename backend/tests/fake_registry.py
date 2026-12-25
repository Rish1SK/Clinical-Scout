"""Stands in for ClinicalTrials.gov in tests, so they need no network.

The replies are written by hand in the shape the version 2 API uses. The live check
script can add a real recorded reply, which test_recorded.py then uses as well.
"""

import json

import requests

CHICAGO = {"lat": 41.88, "lon": -87.63}
MILWAUKEE = {"lat": 43.04, "lon": -87.91}  # about 80 miles from Chicago


def site(point=CHICAGO, status="RECRUITING", country="United States", city="Chicago"):
    place = {"facility": f"{city} Hospital", "city": city, "country": country, "geoPoint": point}
    return {**place, "status": status} if status else place


def study(nct_id="NCT00000001", *, title="A study", status="RECRUITING", study_type="INTERVENTIONAL",
          conditions=("Colon Cancer",), keywords=(), phases=("PHASE2",), sites=None, **eligibility):
    return {
        "protocolSection": {
            "identificationModule": {"nctId": nct_id, "briefTitle": title},
            "statusModule": {"overallStatus": status},
            "designModule": {"studyType": study_type, "phases": list(phases)},
            "conditionsModule": {"conditions": list(conditions), "keywords": list(keywords)},
            "descriptionModule": {"briefSummary": "A summary."},
            "eligibilityModule": {"eligibilityCriteria": "Inclusion Criteria:\n\n* Adults", "sex": "ALL", **eligibility},
            "contactsLocationsModule": {"locations": [site()] if sites is None else sites},
        }
    }


class FakeSession:
    """Gives out the replies in order and remembers what was asked."""

    def __init__(self, *replies):
        self.replies = list(replies)
        self.asked = []

    def get(self, url, params, timeout):
        self.asked.append(params)
        return self._next()

    def _next(self):
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        status, body = reply if isinstance(reply, tuple) else (200, reply)
        response = requests.Response()
        response.status_code = status
        response._content = body if isinstance(body, bytes) else json.dumps(body).encode()
        return response


def page(*studies, total=None, next_token=None):
    body = {"studies": list(studies), "totalCount": len(studies) if total is None else total}
    return {**body, "nextPageToken": next_token} if next_token else body
