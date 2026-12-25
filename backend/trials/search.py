"""One trial search: ask the registry, apply the exact rules, rank what is left."""

from collections import Counter

from .client import RegistryClient
from .errors import SearchUnavailable
from .filters import check
from .models import RankedTrial, SearchRequest, SearchResult
from .places import locate
from .ranking import score

SHORTLIST_SIZE = 20


def search_trials(request: SearchRequest, client: RegistryClient) -> SearchResult:
    home = locate(request.location)
    trials, total = client.search(request, home)

    removed: Counter[str] = Counter()
    ranked = []
    for trial in trials:
        removed_by, unchecked, nearest = check(trial, request, home)
        if removed_by:
            removed[removed_by] += 1
            continue
        site, miles = nearest
        points, reasons = score(trial, request, miles)
        ranked.append(
            RankedTrial(
                trial=trial,
                nearest_site=site,
                distance_miles=round(miles, 1),
                score=points,
                reasons=reasons,
                unchecked=unchecked,
                url=f"https://clinicaltrials.gov/study/{trial.nct_id}",
            )
        )
    # sorted() is stable, so equal scores keep the registry's own relevance order.
    ranked = sorted(ranked, key=lambda r: -r.score)

    anywhere = None
    if not ranked:
        try:
            anywhere = client.count_at_any_distance(request)
        except SearchUnavailable:
            pass  # The search itself worked; only the hint about widening it is missing.
    return SearchResult(
        trials=ranked[:SHORTLIST_SIZE],
        found_by_registry=total,
        read=len(trials),
        passed_filters=len(ranked),
        removed_by=dict(removed),
        found_at_any_distance=anywhere,
    )
