"""Validate explicit domain ownership throughout incoming contracts."""
from fastapi import HTTPException
from src.domains.registry import normalize_domain


def validate_domain(value, domain):
    if isinstance(value, dict):
        owner = value.get('domain')
        if owner not in (None, '', 'auto', 'shared') and normalize_domain(owner) != domain:
            raise HTTPException(422, '请求包含其他领域的数据')
        for child in value.values():
            validate_domain(child, domain)
    elif isinstance(value, list):
        for child in value:
            validate_domain(child, domain)
