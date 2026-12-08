"""Independent tcm application; run in a dedicated process."""
from .bootstrap import configure
configure('tcm')
from .factory import create_app
app = create_app('tcm')
