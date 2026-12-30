"""Server-only secrets. Nothing in this module is sent to a client until it is earned."""
import base64
import hashlib
import hmac
import os

DEFAULT_FLAG = "COOKIES{sw33t_cru5h_m4st3r}"

# Breadcrumb words, in position order. Level N reveals position N-1.
_WORDS = ("caramel", "nougat", "praline", "toffee")
_PASSWORD = "_".join(_WORDS)


def breadcrumb_for_level(level):
    position = level - 1
    return {"position": position, "md5": hashlib.md5(_WORDS[position].encode()).hexdigest()}


def check_password(candidate):
    return hmac.compare_digest(candidate.encode("utf-8"), _PASSWORD.encode("utf-8"))


def encoded_flag():
    flag = os.environ.get("FLAG") or DEFAULT_FLAG
    return base64.b64encode(flag.encode("utf-8")).decode("ascii")
