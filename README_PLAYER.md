# Sugar Crumbs 🍪

**Points:** 500 · **Category:** web, misc/crypto · **Difficulty:** hard

Welcome to the bakery. Sugar Crumbs is a real match-3 cookie game, and the oven
is strict: every board, every spawn, every score tick is decided on the server,
so the only way forward is to play well. Beat all four levels and the vault at
the end opens onto this event's flag.

## The game

Swap two adjacent cookies with a swipe, a drag, two taps, or the arrow keys plus
Space. A swap is only legal if it lines up three or more identical cookies;
illegal swaps snap back and cost nothing. Matched cookies crumble, everything
above falls, fresh cookies drop from the tray, and chain matches keep resolving.
Each cleared cookie is worth 60 points, multiplied by the cascade number, so
combos are how real scores happen. If the tray ever dead-ends, it reshuffles
itself for free.

Six cookies bake in this kitchen, each its own shape and color: the round golden
chocolate chip, the deep-red velvet heart, the green matcha leaf, the violet
blueberry flower, the yellow lemon crescent and the square pink strawberry
sandwich. Big matches bake something special:

- **Match 4 in a line:** a striped cookie that clears its whole row or column
  (the stripes show which way it fires).
- **L or T shape:** a stuffed cookie that clears a 3×3 pocket.
- **Match 5 in a line:** a rainbow cookie that clears every cookie of one kind.

Swap two specials into each other to set both off, and specials caught in
another special's blast detonate too. Chain them; the board will thank you in
points.

## The four levels

1. **Warm Oven** — score 5,000 in 25 moves. Practice cascades and learn how
   specials want to be used.
2. **Sugar Glaze** — clear 20 glaze tiles in 22 moves. Glaze only comes off a
   tile when the cookie standing on it is part of a match (or caught in a
   special's blast). The glaze sits in the corners, where cascades struggle to
   reach, so push matches outward.
3. **Biscuit Tins** — collect 25 chocolate chip and 25 red velvet cookies in 20
   moves. Eight biscuit tins are welded across the middle of the tray. Tins
   cannot be swapped or matched, but they crack when a cookie right beside them
   is cleared. Cookies fall past the gaps they leave, so tins are slow to break
   but great to break open. With so few moves, only matches that feed your two
   target kinds count for much.
4. **Melting Chocolate** — clear 16 glaze tiles in 24 moves while chocolate
   melts in the corners. After any move that clears none of it, the chocolate
   spreads one tile. It is cleared like a tin — match a cookie touching it —
   and it never sits on top of a cookie, it replaces one. Starve it for too
   long and the corners stop producing anything useful.

Levels unlock in order and can be replayed freely.

## The crumbs

Each level you win cracks open one giant cookie and hands you a breadcrumb: its
position (1 through 4) and the MD5 digest of a single word. Nothing about these
words is ever sent to you — only the digests. The bottom bar tracks your four
crumbs; tap a found one to copy its digest.

When you hold all four, open the vault. It shows the four digests in order and
offers the bakery's word list for download. Digests do not reverse, but a word
list is small, and the bakery deals in exactly one theme: sweets. Recover the
four words, join them with underscores in breadcrumb order (1 first), and turn
the wheel. A correct password returns the flag, Base64-encoded.

Wrong guesses are cheap but not free: the vault tolerates five attempts per
minute. Everything else — scoring, spawns, unlocks — is authoritative on the
server, so inspecting traffic tells you about mechanics, never about the words.

If you cannot crack a level, that is the level: the tray is meant to be hard but
fair, and every layout has been proven winnable by a bot that plays by these
same public rules.

Good luck, and mind the chocolate. 🍫
