"""Runs the search on a real reply, once "python -m backend.scripts.live_check --record" has saved one."""

import json
from pathlib import Path

import pytest

from backend.tests.fake_registry import FakeSession
from backend.trials.client import RegistryClient
from backend.trials.models import SearchRequest
from backend.trials.search import search_trials

RECORDED = Path(__file__).parent / "fixtures" / "recorded_search.json"


@pytest.mark.skipif(not RECORDED.exists(), reason="no reply recorded yet")
def test_search_reads_a_real_reply():
    reply = json.loads(RECORDED.read_text(encoding="utf-8"))
    request = SearchRequest(conditions=["colorectal cancer"], age=58, sex="FEMALE", location="Chicago, IL", travel_miles=3000)
    result = search_trials(request, RegistryClient(FakeSession(reply)))
    assert result.read == len(reply["studies"])
    assert result.trials
    assert all(item.trial.criteria for item in result.trials)
