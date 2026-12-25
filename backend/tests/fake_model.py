"""Stands in for Groq in tests, so they need no key and use no allowance."""

import json

from backend.agents.model import ModelClient
from backend.tests.fake_registry import FakeSession


def said(reply, finish="stop"):
    """A Groq answer whose text is the given reply."""
    text = reply if isinstance(reply, str) else json.dumps(reply)
    return {"choices": [{"message": {"role": "assistant", "content": text}, "finish_reason": finish}]}


def limited(seconds):
    return 429, {"error": {"code": "rate_limit_exceeded"}}, {"retry-after": str(seconds)}


class FakeGroq(FakeSession):
    def post(self, url, json, headers, timeout):
        self.asked.append(json)
        extra = {}
        if isinstance(self.replies[0], tuple) and len(self.replies[0]) == 3:
            *reply, extra = self.replies[0]
            self.replies[0] = tuple(reply)
        response = self._next()
        response.headers.update(extra)
        return response


def model(*replies):
    """Returns a client that gives these replies in order, and what it was asked and how long it slept."""
    groq, slept = FakeGroq(*replies), []
    return ModelClient(groq, api_key="test-key", sleep=slept.append), groq, slept
