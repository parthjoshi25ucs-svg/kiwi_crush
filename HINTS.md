# Sugar Crumbs — hints

Release progressively; each one stands alone.

## Hint 1 (early)

The game cannot be shortcut: the server computes every board, spawn and score,
so the four breadcrumbs exist only after four level wins. Focus on beating the
levels — mechanics first, puzzle second. Combos (60 points per cookie times the
cascade number) are the intended route to 5,000 in level 1, and specials clear
glaze just as well as ordinary matches do.

## Hint 2 (medium)

A win hands you an MD5 digest per level — nothing more. MD5 does not invert, but
the vault screen links a downloadable word list of sweet-themed words, and every
answer lives in it. Hash the list (one line of hashlib) and match against the
four digests instead of guessing at the vault, which only allows five tries per
minute.

## Hint 3 (late)

The password is four words joined by underscores, ordered by breadcrumb position
1 → 4, not by the order you happened to win levels or by where words sit in the
list. Submit it at the vault; the reply holds the flag Base64-encoded, so decode
before submitting to the scoreboard.
