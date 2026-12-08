"""Independent western application; run in a dedicated process."""
from .bootstrap import configure
configure('western')
from .factory import create_app
app = create_app('western')
