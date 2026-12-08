"""Western-specific typed rule authoring API."""
from fastapi import APIRouter
from .models import WesternRule
from src.domains.contracts import to_legacy, from_legacy

router = APIRouter(prefix='/api/domain/rules', tags=['western-rules'])


@router.post('')
async def create_domain_rule(rule: WesternRule):
    from src.api.routes.rules import create_rule
    return from_legacy(await create_rule(to_legacy(rule).model_dump()))


@router.put('/{rule_id}')
async def update_domain_rule(rule_id: str, rule: WesternRule):
    from src.api.routes.rules import update_rule
    return from_legacy(await update_rule(rule_id, to_legacy(rule).model_dump()))


@router.get('')
async def list_domain_rules():
    from src.api.routes.rules import _load_all_rules
    return [from_legacy(rule) for rule in _load_all_rules()]


@router.get('/{rule_id}')
async def get_domain_rule(rule_id: str):
    from src.api.routes.rules import get_rule
    return from_legacy(await get_rule(rule_id))
