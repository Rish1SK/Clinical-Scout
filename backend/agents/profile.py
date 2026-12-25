"""What the app knows about a patient, as separate facts."""

from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field

from ..trials.models import Phase, SearchRequest, Sex


class FactName(str, Enum):
    condition = "condition"
    stage = "stage"
    spread = "spread"
    biomarkers = "biomarkers"
    prior_treatments = "prior_treatments"
    last_treatment_date = "last_treatment_date"
    measurable_disease = "measurable_disease"
    ecog_status = "ecog_status"
    kidney_function = "kidney_function"
    liver_function = "liver_function"
    blood_counts = "blood_counts"
    heart_health = "heart_health"
    infections = "infections"
    other_conditions = "other_conditions"
    current_medicines = "current_medicines"
    allergies = "allergies"
    pregnancy_or_contraception = "pregnancy_or_contraception"
    age = "age"
    sex = "sex"
    other = "other"


# The facts that decide whether a trial can be called a likely fit.
CORE_FACTS = {FactName.condition, FactName.stage, FactName.biomarkers, FactName.prior_treatments}


class Fact(BaseModel):
    name: FactName
    value: str = Field(min_length=1, max_length=300)
    source: Literal["stated", "inferred"] = "stated"


class Conflict(BaseModel):
    name: FactName
    first: str = Field(max_length=300)
    second: str = Field(max_length=300)


class Profile(BaseModel):
    age: int | None = Field(default=None, ge=0, le=120)
    sex: Sex | None = None
    location: str | None = Field(default=None, max_length=100)
    travel_miles: int = Field(default=50, ge=1, le=3000)
    preferred_phases: list[Phase] = Field(default_factory=list)
    facts: list[Fact] = Field(default_factory=list, max_length=60)
    conflicts: list[Conflict] = Field(default_factory=list, max_length=20)
    conditions: list[str] = Field(default_factory=list, max_length=5, description="Names to search the registry for")
    terms: list[str] = Field(default_factory=list, max_length=5)

    def missing(self) -> list[str]:
        known = {fact.name for fact in self.facts}
        gaps = [name for name in ("location", "age", "sex") if getattr(self, name) is None]
        return gaps + [name.value for name in FactName if name in CORE_FACTS - known]

    def values(self) -> dict[FactName, list[Fact]]:
        """Every fact by name. Facts in conflict are left out, so nothing is judged on them."""
        unsettled = {conflict.name for conflict in self.conflicts}
        grouped: dict[FactName, list[Fact]] = {}
        for fact in self.facts:
            if fact.name not in unsettled:
                grouped.setdefault(fact.name, []).append(fact)
        for name, value in ((FactName.age, self.age), (FactName.sex, self.sex)):
            if value is not None and name not in unsettled:
                grouped[name] = [Fact(name=name, value=str(value).lower())]
        return grouped

    def as_request(self) -> SearchRequest:
        return SearchRequest(
            conditions=self.conditions,
            terms=self.terms,
            age=self.age,
            sex=self.sex,
            location=self.location or "",
            travel_miles=self.travel_miles,
            preferred_phases=self.preferred_phases,
        )
