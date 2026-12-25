class ModelUnavailable(Exception):
    """The model could not be used: no key, an outage, or a reply that made no sense twice."""

    code = "model_unavailable"


class AllowanceUsed(ModelUnavailable):
    """The free allowance is used up for now. Trying again soon will not help."""

    code = "allowance_used"
