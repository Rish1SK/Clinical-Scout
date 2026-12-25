"""The data that moves through a trial search."""

from typing import Literal

from pydantic import BaseModel, Field, field_validator

Sex = Literal["FEMALE", "MALE"]
Phase = Literal["EARLY_PHASE1", "PHASE1", "PHASE2", "PHASE3", "PHASE4"]


class SearchRequest(BaseModel):
    conditions: list[str] = Field(min_length=1, max_length=5)
    terms: list[str] = Field(default_factory=list, max_length=5)
    age: int | None = Field(default=None, ge=0, le=120)
    sex: Sex | None = None
    location: str = Field(
        min_length=2, max_length=100, description="A ZIP code, or a city and state such as Chicago, IL"
    )
    travel_miles: int = Field(default=50, ge=1, le=3000)
    preferred_phases: list[Phase] = Field(default_factory=list)

    @field_validator("conditions", "terms")
    @classmethod
    def clean_phrases(cls, phrases: list[str]) -> list[str]:
        cleaned = [" ".join(phrase.split()) for phrase in phrases]
        if any(not any(c.isalnum() for c in phrase) or len(phrase) > 100 for phrase in cleaned):
            raise ValueError("each phrase needs a letter or digit and at most 100 characters")
        return cleaned


class Site(BaseModel):
    facility: str | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None
    status: str | None = None
    lat: float | None = None
    lon: float | None = None


class Trial(BaseModel):
    nct_id: str
    title: str
    status: str
    study_type: str | None = None
    phases: list[str] = Field(default_factory=list)
    conditions: list[str] = Field(default_factory=list)
    keywords: list[str] = Field(default_factory=list)
    summary: str = ""
    criteria: str = ""
    sex: str = "ALL"
    minimum_age: str | None = None
    maximum_age: str | None = None
    sites: list[Site] = Field(default_factory=list)


class RankedTrial(BaseModel):
    trial: Trial
    nearest_site: Site
    distance_miles: float
    score: int
    reasons: list[str]
    unchecked: list[str] = Field(
        default_factory=list, description="Limits that could not be compared, because a fact is missing"
    )
    url: str


class SearchResult(BaseModel):
    trials: list[RankedTrial]
    found_by_registry: int = Field(description="Trials the registry matched before the exact filters ran")
    read: int = Field(description="Trials read and filtered; lower than found_by_registry on broad searches")
    passed_filters: int
    removed_by: dict[str, int] = Field(description="How many trials each exact filter removed")
    found_at_any_distance: int | None = Field(
        default=None, description="Only set when nothing was found: matches with no distance limit"
    )
