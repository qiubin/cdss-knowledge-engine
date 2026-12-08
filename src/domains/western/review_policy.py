"""Western graph review policy; nodes and edges require individual review."""
class WesternReviewPolicy:
    def approves_endpoints(self, graph, key):
        return False

    def validate_node_name(self, graph, node, name):
        return None
