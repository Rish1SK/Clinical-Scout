class SearchUnavailable(Exception):
    """The registry could not be searched. Never the same thing as finding no trials."""


class UnknownLocation(ValueError):
    """The patient's location is not a US ZIP code or a city and state that we know."""


class UnknownTrial(LookupError):
    """The registry has no trial with this ID."""
