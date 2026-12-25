import pytest
import requests
from pydantic import BaseModel, Field

from backend.agents.checker import CheckReply
from backend.agents.errors import AllowanceUsed, ModelUnavailable
from backend.agents.intake import AdjustReply, IntakeReply
from backend.agents.model import ModelClient, strict_schema
from backend.tests.fake_model import limited, model, said


class Answer(BaseModel):
    number: int = Field(ge=1)


def ask(client):
    return client.ask("a-model", "Rules", "Question", Answer, max_tokens=100)


@pytest.mark.parametrize("reply", [IntakeReply, AdjustReply, CheckReply])
def test_schemas_meet_the_strict_rules(reply):
    allowed = {"type", "properties", "required", "additionalProperties", "items", "enum", "anyOf", "$ref", "$defs", "description"}

    def walk(node):
        assert set(node) <= allowed
        if node.get("type") == "object":
            assert node["additionalProperties"] is False
            assert node["required"] == list(node["properties"])
        children = [*node.get("properties", {}).values(), *node.get("$defs", {}).values(), *node.get("anyOf", [])]
        for child in children + ([node["items"]] if "items" in node else []):
            walk(child)

    walk(strict_schema(reply))


def test_sends_strict_structured_request():
    client, groq, _ = model(said({"number": 1}))
    assert ask(client).number == 1
    sent = groq.asked[0]
    assert sent["response_format"]["json_schema"]["strict"] is True
    assert sent["messages"][0] == {"role": "system", "content": "Rules"}


@pytest.mark.parametrize(
    "bad",
    [
        said("not json"),
        said({"number": 0}),
        said({"number": 1}, finish="length"),
        {"choices": []},
        (400, {"error": {"code": "json_validate_failed"}}),
    ],
)
def test_one_retry_for_an_unusable_reply(bad):
    client, _, _ = model(bad, said({"number": 1}))
    assert ask(client).number == 1
    client, groq, _ = model(bad, bad)
    with pytest.raises(ModelUnavailable):
        ask(client)
    assert len(groq.asked) == 2


def test_waits_out_a_minute_limit():
    client, _, slept = model(limited(12), said({"number": 1}))
    assert ask(client).number == 1 and slept == [12]


def test_daily_limit_stops_at_once():
    client, _, slept = model(limited(4000))
    with pytest.raises(AllowanceUsed):
        ask(client)
    assert slept == []


def test_minute_limit_does_not_wait_forever():
    client, _, slept = model(*[limited(5)] * 4)
    with pytest.raises(AllowanceUsed):
        ask(client)
    assert len(slept) == 3


@pytest.mark.parametrize(
    "replies",
    [[requests.ConnectionError()] * 2, [(503, {})] * 2, [(401, {})], [(400, {"error": {"code": "other"}})], [(413, {})]],
)
def test_failures_are_reported(replies):
    client, groq, _ = model(*replies)
    with pytest.raises(ModelUnavailable):
        ask(client)
    assert groq.replies == []


def test_a_missing_key_is_explained(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    with pytest.raises(ModelUnavailable, match="GROQ_API_KEY is missing"):
        ask(ModelClient())
