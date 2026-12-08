"""TCM-specific graph review invariants."""
from src.review.errors import ReviewError

SYNDROME_MEMBERSHIP_ROLES = {
    'DISEASE_HAS_MAIN_SYNDROME': '主证',
    'DISEASE_HAS_SECONDARY_SYNDROME': '次证',
    'DISEASE_HAS_SYNDROME': '证候',
}


class TcmReviewPolicy:
    def approves_endpoints(self, graph, key):
        return (key[1] in SYNDROME_MEMBERSHIP_ROLES
                and (graph['nodes'].get(key[0]) or {}).get('node_type') == 'disease'
                and (graph['nodes'].get(key[2]) or {}).get('node_type') == 'syndrome')

    def validate_node_name(self, graph, node, name):
        from src.vocab.entity_vocabulary import EntityVocabularyRepository, dictionary_type
        if dictionary_type(node.get('node_type', ''), graph.get('domain', '')) == 'tcm_disease':
            canonical = EntityVocabularyRepository('tcm_disease').find(str(node.get('code') or ''))
            if canonical and name != canonical.name:
                raise ReviewError('中医疾病名称请在中医疾病词典统一维护', 422)
