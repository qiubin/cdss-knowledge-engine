"""Build the HTTP surface of one clinical application."""
import os
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from src.review.errors import ReviewError

STATIC_DIR = Path(__file__).resolve().parents[1] / 'api' / 'static'


def create_app(domain: str) -> FastAPI:
    if domain not in {'western', 'tcm'}:
        raise ValueError('Unsupported clinical domain')
    from src.api.routes import (pdf, kg, rules, engine, standards, inference,
                                templates, vocab, guide_packages, neo4j_graph,
                                auto_import, import_jobs, clinical_basis, kg_review)
    async def enforce_domain(request: Request):
        requested = request.query_params.get('domain')
        from .domain_boundary import validate_domain
        validate_domain({'domain': requested}, domain)
        if 'application/json' in request.headers.get('content-type', ''):
            try:
                body = await request.json()
            except ValueError:
                return  # Endpoint validation reports malformed JSON.
            from .domain_boundary import validate_domain
            validate_domain(body, domain)
        elif any(kind in request.headers.get('content-type', '') for kind in
                 ('multipart/form-data', 'application/x-www-form-urlencoded')):
            form = await request.form()
            from .domain_boundary import validate_domain
            validate_domain(dict(form), domain)


    app = FastAPI(title=f'CDSS {domain}', version='1.0.0',
                  dependencies=[Depends(enforce_domain)])
    for module in (pdf, kg, rules, engine, standards, templates, vocab,
                   guide_packages, neo4j_graph, auto_import, import_jobs,
                   clinical_basis, kg_review):
        if domain == "tcm" and module is auto_import:
            continue  # Western compiler must never process a TCM document.
        app.include_router(module.router)
    app.include_router(kg_review.audit_router)
    # Register only inference endpoints owned by this application.
    for route in inference.router.routes:
        is_tcm = route.path.endswith(('/tcm/parse-record', '/test-case'))
        if domain == 'western' and is_tcm:
            continue
        app.add_api_route(route.path, route.endpoint, methods=route.methods,
                          response_model=route.response_model, tags=route.tags,
                          dependencies=route.dependencies)
    if domain == 'western':
        from src.api.routes import scenarios, cardiomyopathy
        app.include_router(scenarios.router)
        app.include_router(cardiomyopathy.router)

    if domain == 'tcm':
        from src.domains.tcm.api import router as domain_router
    else:
        from src.domains.western.api import router as domain_router
    app.include_router(domain_router)

    from src.domains.ownership import DomainOwnershipError

    @app.exception_handler(DomainOwnershipError)
    async def ownership_error_handler(request, exc):
        return JSONResponse(status_code=409, content={'detail': str(exc)})

    @app.exception_handler(ReviewError)
    async def review_error_handler(request, exc):
        return JSONResponse(status_code=exc.status_code, content={'detail': exc.detail})

    @app.get('/api/health')
    async def health():
        return {'status': 'ok', 'domain': domain}

    @app.get('/api/profiles')
    async def profiles():
        from src.domains import get_profile
        return [get_profile(domain).to_dict()]

    @app.get('/api/profiles/{requested_domain}')
    async def profile(requested_domain: str):
        if requested_domain != domain:
            raise HTTPException(404, '该应用不提供此领域')
        from src.domains import get_profile
        return get_profile(domain).to_dict()

    @app.get('/', response_class=HTMLResponse)
    async def index():
        return HTMLResponse((Path(os.environ['CDSS_FRONTEND_ROOT']) / 'index.html').read_text() if os.getenv('CDSS_FRONTEND_ROOT') else build_index(domain), headers={'Cache-Control': 'no-store'})

    frontend = Path(os.environ['CDSS_FRONTEND_ROOT']).resolve() if os.getenv('CDSS_FRONTEND_ROOT') else None
    if frontend and not (frontend / 'index.html').is_file():
        raise RuntimeError('CDSS_FRONTEND_ROOT must contain a built frontend')
    app.mount('/static', StaticFiles(directory=str(frontend / 'static' if frontend else STATIC_DIR)), name='static')
    return app


def build_index(domain: str) -> str:
    import re
    html = (STATIC_DIR / 'index.html').read_text()
    forbidden = {'tcmGraph', 'tcmInference'} if domain == 'western' else {'graph', 'inference'}
    for route in forbidden:
        html = re.sub(r'<button\b[^>]*data-route="' + route + r'"[^>]*>.*?</button>', '', html)
    if domain == 'tcm':
        html = re.sub(r'<a\b[^>]*href="/static/cardiomyopathy.html"[^>]*>.*?</a>', '', html)
    other = 'western' if domain == 'tcm' else 'tcm'
    html = html.replace(f'  <script src="/static/domains/{other}-pages.js"></script>\n', '')
    label = '中医辨证知识平台' if domain == 'tcm' else '西医临床知识平台'
    html = html.replace('CDSS 知识引擎', label)
    return html.replace('<head>', f'<head>\n  <script>window.CDSS_APP_DOMAIN="{domain}";</script>')
