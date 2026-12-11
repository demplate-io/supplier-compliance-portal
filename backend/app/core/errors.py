class NotFound(Exception):
    """Missing or outside this finisher's data: the same 404 either way."""


class Conflict(Exception):
    """The request clashes with the current state."""
