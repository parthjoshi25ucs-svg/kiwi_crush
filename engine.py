"""Server-side match-3 engine for Sugar Crumbs.

The engine is pure Python and deterministic for a given seed, so it can be
unit-tested and simulated. The Flask app is the only thing that talks to clients.
"""
import random
from collections import Counter

SIZE = 8
COLORS = ("chip", "velvet", "matcha", "blueberry", "lemon", "sandwich")
SPECIALS = ("row", "col", "bomb", "rainbow")
POINTS_PER_COOKIE = 60
MAX_STEPS = 60


def in_bounds(r, c):
    return 0 <= r < SIZE and 0 <= c < SIZE


def neighbors(r, c):
    for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        if in_bounds(r + dr, c + dc):
            yield r + dr, c + dc


class Game:
    def __init__(self, level, config, seed):
        self.level = level
        self.config = config
        self.rng = random.Random(seed)
        self.next_id = 1
        self.moves_left = config["moves"]
        self.score = 0
        self.glaze_cleared = 0
        self.collected = Counter()
        self.status = "playing"
        self.melting = bool(config.get("melting"))
        self.glaze = set(map(tuple, config.get("glaze", [])))
        self.tins = set(map(tuple, config.get("tins", [])))
        self.choco = set(map(tuple, config.get("choco", [])))
        self.pieces = [[None] * SIZE for _ in range(SIZE)]
        self._fill_initial()

    # ---------- pieces and board helpers ----------
    def _new_piece(self, color=None, special=None):
        piece = {"id": self.next_id, "c": color, "s": special}
        self.next_id += 1
        return piece

    def is_fixed(self, r, c):
        return (r, c) in self.tins or (r, c) in self.choco

    def color_at(self, r, c):
        p = self.pieces[r][c]
        return p["c"] if p and p["s"] != "rainbow" else None

    def _fill_initial(self):
        for _ in range(200):
            for r in range(SIZE):
                for c in range(SIZE):
                    self.pieces[r][c] = None
                    if not self.is_fixed(r, c):
                        self.pieces[r][c] = self._new_piece(self._safe_color(r, c))
            if not self.find_runs() and self.has_valid_move():
                return
        raise RuntimeError("could not build a starting board")

    def _safe_color(self, r, c):
        banned = set()
        if c >= 2 and self.color_at(r, c - 1) and self.color_at(r, c - 1) == self.color_at(r, c - 2):
            banned.add(self.color_at(r, c - 1))
        if r >= 2 and self.color_at(r - 1, c) and self.color_at(r - 1, c) == self.color_at(r - 2, c):
            banned.add(self.color_at(r - 1, c))
        return self.rng.choice([k for k in COLORS if k not in banned])

    # ---------- match detection ----------
    def find_runs(self):
        """Return lines of 3+ same-colored cookies as (cells, orientation)."""
        runs = []
        for horizontal in (True, False):
            for a in range(SIZE):
                b = 0
                while b < SIZE:
                    r, c = (a, b) if horizontal else (b, a)
                    color = self.color_at(r, c)
                    end = b + 1
                    while end < SIZE:
                        rr, cc = (a, end) if horizontal else (end, a)
                        if color is None or self.color_at(rr, cc) != color:
                            break
                        end += 1
                    if color is not None and end - b >= 3:
                        cells = [(a, k) if horizontal else (k, a) for k in range(b, end)]
                        runs.append((cells, "h" if horizontal else "v"))
                    b = end
        return runs

    def has_run_at(self, r, c):
        color = self.color_at(r, c)
        if color is None:
            return False
        for dr, dc in ((0, 1), (1, 0)):
            count = 1
            for sign in (1, -1):
                rr, cc = r + dr * sign, c + dc * sign
                while in_bounds(rr, cc) and self.color_at(rr, cc) == color:
                    count += 1
                    rr, cc = rr + dr * sign, cc + dc * sign
            if count >= 3:
                return True
        return False

    @staticmethod
    def group_runs(runs):
        """Merge runs that share a cell (L and T shapes) into match groups."""
        groups = []
        for cells, orient in runs:
            cellset = set(cells)
            merged = {"cells": set(cellset), "runs": [(cells, orient)]}
            keep = []
            for g in groups:
                if g["cells"] & cellset:
                    merged["cells"] |= g["cells"]
                    merged["runs"] += g["runs"]
                else:
                    keep.append(g)
            groups = keep + [merged]
        return groups

    def plan_special(self, group, preferred):
        """Decide which special cookie a match group creates, and where."""
        longest_cells, longest_orient = max(group["runs"], key=lambda run: len(run[0]))
        orients = {o for _, o in group["runs"]}
        if len(longest_cells) >= 5:
            kind = "rainbow"
        elif len(orients) == 2:
            kind = "bomb"
        elif len(longest_cells) == 4:
            kind = "row" if longest_orient == "h" else "col"
        else:
            return None
        spot = next((p for p in preferred if p in group["cells"]), None)
        if spot is None and kind == "bomb":
            h = [set(c) for c, o in group["runs"] if o == "h"]
            v = [set(c) for c, o in group["runs"] if o == "v"]
            corners = set().union(*h) & set().union(*v)
            spot = min(corners) if corners else None
        if spot is None:
            spot = longest_cells[len(longest_cells) // 2]
        color = None if kind == "rainbow" else self.color_at(*spot)
        return spot, kind, color

    def blast_cells(self, r, c, kind, target):
        if kind == "row":
            return {(r, k) for k in range(SIZE)}
        if kind == "col":
            return {(k, c) for k in range(SIZE)}
        if kind == "bomb":
            return {(r + dr, c + dc) for dr in (-1, 0, 1) for dc in (-1, 0, 1)
                    if in_bounds(r + dr, c + dc)}
        if kind == "all":
            return {(rr, cc) for rr in range(SIZE) for cc in range(SIZE)}
        if kind == "rainbow":
            if target is None:
                target = self.most_common_color()
            hits = {(rr, cc) for rr in range(SIZE) for cc in range(SIZE)
                    if target and self.color_at(rr, cc) == target}
            return hits | {(r, c)}
        return set()

    # ---------- resolving a move ----------
    def resolve(self, swap_cells=(), activations=()):
        """Clear matches and specials, apply gravity, and repeat until stable.

        Returns a list of cascade steps for the client to animate in order.
        """
        steps = []
        combo = 1
        pending = list(activations)
        while combo <= MAX_STEPS:
            groups = self.group_runs(self.find_runs())
            if not groups and not pending:
                break
            matched = set().union(*(g["cells"] for g in groups)) if groups else set()
            preferred = list(swap_cells) if combo == 1 else []
            creations = [p for p in (self.plan_special(g, preferred) for g in groups) if p]
            cleared, hit_fixed, effects = set(matched), set(), []
            activated = set()
            queue = []
            for r, c, kind, target in pending:
                piece = self.pieces[r][c]
                if piece:
                    activated.add(piece["id"])
                queue.append((r, c, kind, target))
            for r, c in sorted(matched):
                piece = self.pieces[r][c]
                if piece["s"] and piece["id"] not in activated:
                    activated.add(piece["id"])
                    queue.append((r, c, piece["s"], None))
            while queue:
                r, c, kind, target = queue.pop(0)
                if kind == "rainbow" and target is None:
                    target = self.most_common_color()
                area = self.blast_cells(r, c, kind, target)
                effects.append({"kind": kind, "r": r, "c": c, "color": target})
                for cell in sorted(area):
                    if self.is_fixed(*cell):
                        hit_fixed.add(cell)
                        continue
                    piece = self.pieces[cell[0]][cell[1]]
                    if not piece:
                        continue
                    cleared.add(cell)
                    if piece["s"] and piece["id"] not in activated:
                        activated.add(piece["id"])
                        queue.append((cell[0], cell[1], piece["s"], None))
            steps.append(self._apply_step(combo, cleared, hit_fixed, creations, effects))
            pending = []
            combo += 1
        return steps

    def most_common_color(self):
        counts = Counter(self.color_at(r, c) for r in range(SIZE) for c in range(SIZE))
        counts.pop(None, None)
        return max(sorted(counts), key=counts.get) if counts else None

    def _apply_step(self, combo, cleared, hit_fixed, creations, effects):
        for r, c in cleared:
            for cell in neighbors(r, c):
                if self.is_fixed(*cell):
                    hit_fixed.add(cell)
        tins_broken = sorted(hit_fixed & self.tins)
        choco_cleared = sorted(hit_fixed & self.choco)
        self.tins -= set(tins_broken)
        self.choco -= set(choco_cleared)
        glaze_hit = sorted(cleared & self.glaze)
        self.glaze -= set(glaze_hit)
        self.glaze_cleared += len(glaze_hit)

        cleared_out = []
        for r, c in sorted(cleared):
            piece = self.pieces[r][c]
            if piece["c"]:
                self.collected[piece["c"]] += 1
            cleared_out.append({"id": piece["id"], "r": r, "c": c, "color": piece["c"], "s": piece["s"]})
            self.pieces[r][c] = None
        points = POINTS_PER_COOKIE * len(cleared) * combo
        self.score += points

        created = []
        for (r, c), kind, color in creations:
            piece = self._new_piece(color, kind)
            self.pieces[r][c] = piece
            created.append({"id": piece["id"], "r": r, "c": c})

        spawns = self._gravity()
        return {
            "combo": combo,
            "points": points,
            "cleared": cleared_out,
            "effects": effects,
            "created": created,
            "spawns": spawns,
            "glaze_cleared": [list(p) for p in glaze_hit],
            "tins_broken": [list(p) for p in tins_broken],
            "choco_cleared": [list(p) for p in choco_cleared],
            "board": self.snapshot(),
        }

    def _gravity(self):
        """Cookies fall straight down and slide past fixed cells; new cookies spawn on top."""
        spawns = []
        for c in range(SIZE):
            free = [r for r in range(SIZE - 1, -1, -1) if not self.is_fixed(r, c)]
            stack = [self.pieces[r][c] for r in free if self.pieces[r][c]]
            for r in range(SIZE):
                if self.is_fixed(r, c):
                    self.pieces[r][c] = None
            for i, r in enumerate(free):
                if i < len(stack):
                    self.pieces[r][c] = stack[i]
                else:
                    piece = self._new_piece(self.rng.choice(COLORS))
                    self.pieces[r][c] = piece
                    spawns.append({"id": piece["id"], "r": r, "c": c})
        return spawns

    # ---------- player moves ----------
    def _swap_kind(self, a, b):
        """Classify a swap of two pieces: 'rainbow', 'double', 'plain'."""
        if a["s"] == "rainbow" or b["s"] == "rainbow":
            return "rainbow"
        if a["s"] and b["s"]:
            return "double"
        return "plain"

    def swap(self, r1, c1, r2, c2):
        if self.status != "playing":
            return {"valid": False, "reason": "level is over"}
        if not (in_bounds(r1, c1) and in_bounds(r2, c2)):
            return {"valid": False, "reason": "out of bounds"}
        if abs(r1 - r2) + abs(c1 - c2) != 1:
            return {"valid": False, "reason": "cells are not adjacent"}
        a, b = self.pieces[r1][c1], self.pieces[r2][c2]
        if not a or not b:
            return {"valid": False, "reason": "cell is blocked"}
        kind = self._swap_kind(a, b)
        self.pieces[r1][c1], self.pieces[r2][c2] = b, a
        activations = []
        if kind == "rainbow":
            if a["s"] == "rainbow" and b["s"] == "rainbow":
                activations = [(r2, c2, "all", None)]
            else:
                rpos, other = ((r2, c2), b) if a["s"] == "rainbow" else ((r1, c1), a)
                activations = [(rpos[0], rpos[1], "rainbow", other["c"])]
        elif kind == "double":
            activations = [(r2, c2, a["s"], None), (r1, c1, b["s"], None)]
        elif not (self.has_run_at(r1, c1) or self.has_run_at(r2, c2)):
            self.pieces[r1][c1], self.pieces[r2][c2] = a, b
            return {"valid": False, "reason": "no match"}

        self.moves_left -= 1
        choco_before = len(self.choco)
        steps = self.resolve(swap_cells=[(r2, c2), (r1, c1)], activations=activations)
        spread = None
        if self.melting and self.choco and len(self.choco) == choco_before:
            spread = self.spread_chocolate()
        if self.goal_met():
            self.status = "won"
        elif self.moves_left <= 0:
            self.status = "lost"
        reshuffled = None
        if self.status == "playing" and not self.has_valid_move():
            self.reshuffle()
            reshuffled = self.snapshot()
        return {"valid": True, "steps": steps, "spread": spread, "reshuffled": reshuffled}

    def spread_chocolate(self):
        options = []
        for r, c in sorted(self.choco):
            for nr, nc in neighbors(r, c):
                piece = self.pieces[nr][nc]
                if piece and not piece["s"]:
                    options.append(((r, c), (nr, nc), piece["id"]))
        if not options:
            return None
        src, (nr, nc), pid = self.rng.choice(options)
        self.pieces[nr][nc] = None
        self.choco.add((nr, nc))
        return {"from": list(src), "to": [nr, nc], "id": pid}

    def valid_moves(self):
        moves = []
        for r in range(SIZE):
            for c in range(SIZE):
                for r2, c2 in ((r, c + 1), (r + 1, c)):
                    if not in_bounds(r2, c2):
                        continue
                    a, b = self.pieces[r][c], self.pieces[r2][c2]
                    if not a or not b:
                        continue
                    if self._swap_kind(a, b) != "plain":
                        moves.append((r, c, r2, c2))
                        continue
                    self.pieces[r][c], self.pieces[r2][c2] = b, a
                    if self.has_run_at(r, c) or self.has_run_at(r2, c2):
                        moves.append((r, c, r2, c2))
                    self.pieces[r][c], self.pieces[r2][c2] = a, b
        return moves

    def has_valid_move(self):
        return bool(self.valid_moves())

    def reshuffle(self):
        """Rearrange existing cookies until no match is on the board and a move exists."""
        cells = [(r, c) for r in range(SIZE) for c in range(SIZE) if self.pieces[r][c]]
        pieces = [self.pieces[r][c] for r, c in cells]
        for _ in range(300):
            self.rng.shuffle(pieces)
            for (r, c), p in zip(cells, pieces):
                self.pieces[r][c] = p
            if not self.find_runs() and self.has_valid_move():
                return
        for r, c in cells:  # extremely rare fallback: recolor plain cookies
            self.pieces[r][c] = None
        for r, c in cells:
            self.pieces[r][c] = self._new_piece(self._safe_color(r, c))
        if self.find_runs() or not self.has_valid_move():
            self.reshuffle()

    # ---------- goals and serialization ----------
    def progress(self):
        goal = self.config["goal"]
        if goal["type"] == "score":
            return {"type": "score", "target": goal["target"], "value": self.score}
        if goal["type"] == "glaze":
            return {"type": "glaze", "target": goal["target"], "value": self.glaze_cleared}
        return {"type": "collect", "targets": dict(goal["targets"]),
                "values": {k: self.collected[k] for k in goal["targets"]}}

    def goal_met(self):
        p = self.progress()
        if p["type"] == "collect":
            return all(p["values"][k] >= v for k, v in p["targets"].items())
        return p["value"] >= p["target"]

    def snapshot(self):
        return {
            "pieces": [[dict(p) if p else None for p in row] for row in self.pieces],
            "glaze": sorted([list(x) for x in self.glaze]),
            "tins": sorted([list(x) for x in self.tins]),
            "choco": sorted([list(x) for x in self.choco]),
        }

    def public_state(self):
        return {
            "level": self.level,
            "name": self.config["name"],
            "moves_left": self.moves_left,
            "moves_total": self.config["moves"],
            "score": self.score,
            "status": self.status,
            "goal": self.progress(),
            "board": self.snapshot(),
        }

    @classmethod
    def from_public_state(cls, level, config, state, seed=0):
        """Rebuild a game from what the API exposes (used by the test bot to plan)."""
        game = cls.__new__(cls)
        game.level, game.config = level, config
        game.rng = random.Random(seed)
        board = state["board"]
        game.pieces = [[dict(p) if p else None for p in row] for row in board["pieces"]]
        game.next_id = 1 + max([p["id"] for row in game.pieces for p in row if p] or [0])
        game.glaze = set(map(tuple, board["glaze"]))
        game.tins = set(map(tuple, board["tins"]))
        game.choco = set(map(tuple, board["choco"]))
        game.moves_left, game.score = state["moves_left"], state["score"]
        game.status, game.melting = state["status"], bool(config.get("melting"))
        goal = state["goal"]
        game.glaze_cleared = goal.get("value", 0) if goal["type"] == "glaze" else 0
        game.collected = Counter(goal.get("values", {}))
        return game
