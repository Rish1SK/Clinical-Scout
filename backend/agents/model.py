"""The one place that talks to a language model. Changing provider means changing this file."""

import os
import time
from pathlib import Path
from typing import Any, TypeVar

import requests
from dotenv import load_dotenv
from pydantic import BaseModel, ValidationError

from .errors import AllowanceUsed, ModelUnavailable

load_dotenv(Path(__file__).parents[2] / ".env")

API_URL = "https://api.groq.com/openai/v1/chat/completions"
AGENT_1_MODEL = "openai/gpt-oss-20b"
AGENT_2_MODEL = "openai/gpt-oss-120b"
TIMEOUT_SECONDS = 60
LONGEST_WAIT_SECONDS = 65  # A per-minute limit clears within this; a daily one does not.
MAX_WAITS = 3
RETRY_STATUSES = {500, 502, 503, 504}

Reply = TypeVar("Reply", bound=BaseModel)


def strict_schema(reply: type[BaseModel]) -> dict[str, Any]:
    """The reply's JSON schema in the form Groq's strict mode accepts.

    Every field must be required and every object closed. Length and range limits are
    left out, because Groq does not list them as supported; pydantic still checks them.
    """

    def tidy(node: Any) -> Any:
        if isinstance(node, list):
            return [tidy(item) for item in node]
        if not isinstance(node, dict):
            return node
        kept = {}
        for key, value in node.items():
            if key in ("properties", "$defs"):
                kept[key] = {name: tidy(child) for name, child in value.items()}
            elif key in ("type", "items", "enum", "anyOf", "$ref", "description"):
                kept[key] = tidy(value)
        if "properties" in kept:
            kept["required"] = list(kept["properties"])
            kept["additionalProperties"] = False
        return kept

    return tidy(reply.model_json_schema())


class ModelClient:
    def __init__(self, session: requests.Session | None = None, api_key: str | None = None, sleep=time.sleep):
        self._session = session or requests.Session()
        self._api_key = api_key
        self._sleep = sleep

    def ask(self, model: str, instructions: str, content: str, reply: type[Reply], max_tokens: int) -> Reply:
        """Asks once, and once more if the reply does not fit. Never logs what the patient wrote."""
        body = {
            "model": model,
            # The instructions never change, so they come first: Groq does not count cached tokens.
            "messages": [{"role": "system", "content": instructions}, {"role": "user", "content": content}],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": reply.__name__, "strict": True, "schema": strict_schema(reply)},
            },
            "temperature": 0,
            "reasoning_effort": "low",
            "include_reasoning": False,
            "max_completion_tokens": max_tokens,
        }
        for _ in range(2):
            text = self._send(body)
            if text is None:
                continue
            try:
                return reply.model_validate_json(text)
            except ValidationError:
                continue
        raise ModelUnavailable("The model's reply did not have the expected form")

    def _send(self, body: dict) -> str | None:
        """Returns the reply's text, or None if it is unusable and worth asking for again."""
        key = self._api_key or os.getenv("GROQ_API_KEY")
        if not key:
            raise ModelUnavailable("GROQ_API_KEY is missing from the .env file")
        waits = failures = 0
        while True:
            try:
                response = self._session.post(
                    API_URL, json=body, headers={"Authorization": f"Bearer {key}"}, timeout=TIMEOUT_SECONDS
                )
            except requests.RequestException as error:
                failures += 1
                if failures == 2:
                    raise ModelUnavailable("Groq could not be reached") from error
                self._sleep(1)
                continue
            status = response.status_code
            if status == 200:
                return self._text(response)
            if status == 429:
                wait = self._seconds_to_wait(response)
                waits += 1
                if wait > LONGEST_WAIT_SECONDS or waits > MAX_WAITS:
                    raise AllowanceUsed("The free model allowance is used up for now")
                self._sleep(wait)
            elif status in RETRY_STATUSES and failures == 0:
                failures += 1
                self._sleep(1)
            elif status == 400 and self._error_code(response) == "json_validate_failed":
                return None
            elif status == 401:
                raise ModelUnavailable("Groq did not accept GROQ_API_KEY")
            else:
                raise ModelUnavailable(f"Groq answered with status {status}")

    @staticmethod
    def _text(response: requests.Response) -> str | None:
        try:
            choice = response.json()["choices"][0]
            return choice["message"]["content"] if choice["finish_reason"] == "stop" else None
        except (ValueError, KeyError, IndexError, TypeError):
            return None

    @staticmethod
    def _seconds_to_wait(response: requests.Response) -> float:
        try:
            return max(1.0, float(response.headers["retry-after"]))
        except (KeyError, ValueError):
            return 20.0

    @staticmethod
    def _error_code(response: requests.Response) -> str | None:
        try:
            return response.json()["error"].get("code")
        except (ValueError, KeyError, TypeError, AttributeError):
            return None
