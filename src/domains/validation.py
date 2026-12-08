"""Lazy domain checker assembly; clinical checks stay in their own domains."""
from src.domains.registry import normalize_domain


def semantic_checker(domain, graph):
    if normalize_domain(domain) == 'tcm':
        from src.domains.tcm.checks import TcmGraphSemanticChecker
        return TcmGraphSemanticChecker(graph)
    from src.domains.western.checks import GraphSemanticChecker
    return GraphSemanticChecker(graph)


def review_policy(domain):
    if normalize_domain(domain) == 'tcm':
        from src.domains.tcm.review_policy import TcmReviewPolicy
        return TcmReviewPolicy()
    from src.domains.western.review_policy import WesternReviewPolicy
    return WesternReviewPolicy()
