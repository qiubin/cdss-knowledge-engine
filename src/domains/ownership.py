"""Domain ownership enforced below HTTP, including background jobs."""
import os
from collections.abc import Mapping
from src.domains.registry import normalize_domain


class DomainOwnershipError(ValueError):
    pass


def application_domain():
    return os.environ.get('CDSS_APP_DOMAIN') or None


def require_owner(value, *, default='western'):
    active = application_domain()
    if not active:
        return
    owner = normalize_domain(value.get('domain', default)) if isinstance(value, Mapping) else normalize_domain(value)
    if owner != active:
        raise DomainOwnershipError(f'{active} application cannot access {owner} resource')


def validate_resources(resources):
    for resource in resources:
        require_owner(resource)
