"""The ClinicalScout API. Run it from the project folder with:

    uvicorn backend.main:app --port 8000
"""

from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, Path
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, ValidationError

from .agents.checker import TrialCheck, check_trial
from .agents.errors import ModelUnavailable
from .agents.intake import Shortlist, find_trials, read_description
from .agents.model import ModelClient
from .agents.profile import Profile
from .trials.client import RegistryClient
from .trials.errors import SearchUnavailable, UnknownLocation, UnknownTrial
from .trials.models import SearchRequest, SearchResult
from .trials.search import search_trials

app = FastAPI(title="ClinicalScout API")
api = APIRouter(prefix="/api")

_client = RegistryClient()
_model = ModelClient()


def get_client() -> RegistryClient:
    return _client


def get_model() -> ModelClient:
    return _model


Registry = Annotated[RegistryClient, Depends(get_client)]
Model = Annotated[ModelClient, Depends(get_model)]


class Description(BaseModel):
    text: str = Field(min_length=20, max_length=6000)


class ProfileRead(BaseModel):
    profile: Profile
    missing: list[str]


def problem(status: int, code: str, error: Exception) -> JSONResponse:
    return JSONResponse(status_code=status, content={"code": code, "message": str(error)})


@app.exception_handler(SearchUnavailable)
def search_unavailable(_request, error: SearchUnavailable) -> JSONResponse:
    return problem(503, "search_unavailable", error)


@app.exception_handler(UnknownLocation)
def unknown_location(_request, error: UnknownLocation) -> JSONResponse:
    return problem(422, "unknown_location", error)


@app.exception_handler(UnknownTrial)
def unknown_trial(_request, error: UnknownTrial) -> JSONResponse:
    return problem(404, "unknown_trial", error)


@app.exception_handler(ModelUnavailable)
def model_unavailable(_request, error: ModelUnavailable) -> JSONResponse:
    return problem(503, error.code, error)


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ClinicalScout API is running"}


@api.post("/trials/search")
def search(request: SearchRequest, client: Registry) -> SearchResult:
    return search_trials(request, client)


@api.post("/profile")
def profile(description: Description, model: Model) -> ProfileRead:
    """Agent 1 reads a description. The patient should confirm the profile before a search."""
    found = read_description(description.text, model)
    return ProfileRead(profile=found, missing=found.missing())


@api.post("/shortlist")
def shortlist(patient: Profile, model: Model, client: Registry) -> Shortlist:
    """Agent 1 searches, adjusting its words up to twice."""
    if not patient.location or not patient.conditions:
        return problem(422, "profile_incomplete", ValueError("A location and at least one condition are needed"))
    try:
        patient.as_request()
    except ValidationError:
        return problem(422, "profile_incomplete", ValueError("The location or a search name is too short or too long"))
    return find_trials(patient, model, client)


@api.post("/trials/{nct_id}/check")
def check(nct_id: Annotated[str, Path(pattern=r"^NCT\d{8}$")], patient: Profile, model: Model, client: Registry) -> TrialCheck:
    """Agent 2 checks one trial, reading its criteria fresh from the registry."""
    return check_trial(client.trial(nct_id), patient, model)


app.include_router(api)
