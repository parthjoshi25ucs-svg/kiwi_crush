"""Level definitions for Sugar Crumbs. Coordinates are (row, col), row 0 at top.

Layouts were tuned with tests/bot.py (see README_ORGANIZER.md for measured win rates).
"""


def _block(r0, c0, rows, cols):
    return [(r0 + i, c0 + j) for i in range(rows) for j in range(cols)]


_CORNERS_3x2 = _block(0, 0, 3, 2) + _block(0, 6, 3, 2) + _block(5, 0, 3, 2) + _block(5, 6, 3, 2)
_CORNERS_2x2 = _block(0, 0, 2, 2) + _block(0, 6, 2, 2) + _block(6, 0, 2, 2) + _block(6, 6, 2, 2)

LEVELS = {
    1: {
        "name": "Warm Oven",
        "moves": 25,
        "goal": {"type": "score", "target": 5000},
    },
    2: {
        "name": "Sugar Glaze",
        "moves": 22,
        # 24 glazed cells in the four corners; 20 must be cleared.
        "glaze": _CORNERS_3x2,
        "goal": {"type": "glaze", "target": 20},
    },
    3: {
        "name": "Biscuit Tins",
        "moves": 20,
        # A wall of 8 tins across row 4. A tin breaks when a cookie next to it is cleared.
        "tins": [(4, c) for c in range(8)],
        "goal": {"type": "collect", "targets": {"chip": 25, "velvet": 25}},
    },
    4: {
        "name": "Melting Chocolate",
        "moves": 24,
        "melting": True,
        # 18 glazed cells; 8 start under chocolate. 16 must be cleared.
        "glaze": _CORNERS_2x2 + [(2, 0), (2, 7)],
        "choco": [(0, 0), (0, 1), (1, 0), (0, 7), (0, 6), (1, 7), (7, 0), (7, 7)],
        "goal": {"type": "glaze", "target": 16},
    },
}
