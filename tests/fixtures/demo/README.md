# Synthetic API regression knowledge

These assets exercise API wiring, evidence rendering and staged inference. They
are test fixtures, not reviewed clinical knowledge and must not be imported into
production. The simplified myocarditis rules deliberately test CTN/MYO and fever
conditions; they do not define diagnostic or treatment criteria.

STEMI assets derive from existing tests/fixtures. TCM assets are generated from
the synthetic CHUNKS and graph basis generator in test_tcm_domain.py. Their active
statuses exercise downstream stages in an isolated temporary test runtime only.
Tests copy these assets into a fresh directory; live data/kg and data/rules are
neither modified nor used to determine the expected conclusions.
