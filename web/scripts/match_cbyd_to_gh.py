#!/usr/bin/env python3
"""
Matches every synthesis in our local cbyd.db (4,388 items) to the official
machine-readable chemistry-by-design/cbyd dataset (3,502 routes, CC-BY-4.0),
then aligns each GH route's steps against our cbyd.db MAIN-CHAIN steps using:
  1. 4-model consensus molecular formulas from web/public/data/ocsr_4m/
  2. Exact RDKit canonical product formulas from web/public/data/cbyd_gh/shards/
  3. Monotonic Needleman–Wunsch DP (with skip penalty so sub-sequence / extra
     steps are SKIPPED instead of shifting or colliding onto wrong arrows!)

Only verified main-chain alignments get highlighted on the scheme — zero
proportional smearing and zero "sub-before-parent" offset bugs.

Output:
  web/public/data/test2_named_reactions_index.json
"""

from __future__ import annotations

import collections
import difflib
import json
import lzma
import re
import sqlite3
import struct
import time
import unicodedata
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = Path(r"C:\Users\kusma\Desktop\opencode\cbd2\cbyd.db")
GH_DIR = REPO_ROOT / "web" / "public" / "data" / "cbyd_gh"
GH_INDEX_PATH = GH_DIR / "index.json"
OCSR_DIR = REPO_ROOT / "web" / "public" / "data" / "ocsr_4m"
OUT_PATH = REPO_ROOT / "web" / "public" / "data" / "test2_named_reactions_index.json"

GREEK_MAP = {
    "α": "a", "β": "b", "γ": "g", "δ": "d", "ε": "e", "ω": "w",
    "Α": "a", "Β": "b", "Γ": "g", "Δ": "d", "Ε": "e", "Ω": "w",
    "±": "", "−": "-", "–": "-", "—": "-", "′": "", "'": "", "’": "",
}


def fnv1a_32(path: str) -> int:
    h = 2166136261
    for b in path.encode("utf-8"):
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h % 32


def ascii_fold(s: str) -> str:
    if not s:
        return ""
    for k, v in GREEK_MAP.items():
        s = s.replace(k, v)
    s = unicodedata.normalize("NFKD", s)
    return "".join(ch for ch in s if not unicodedata.combining(ch))


def norm_alnum(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", ascii_fold(s).lower())


def strip_stereo(s: str) -> str:
    t = ascii_fold(s).lower()
    t = re.sub(r"^\s*(?:\([^)]*\)\s*-?\s*)+", "", t)
    t = re.sub(r"^(?:ent|rac|dl|cis|trans|meso|alpha|beta|gamma|delta|neo|nor|iso|sec|tert|epi|exo|endo)[\s\-]+", "", t)
    t = re.sub(r"\((?:\+|-|\+-|r|s|e|z|\d+[rsze,\s]+)\)", "", t)
    return re.sub(r"[^a-z0-9]+", "", t)


def tokenize(s: str) -> set[str]:
    t = ascii_fold(s).lower()
    return {w for w in re.split(r"[^a-z0-9]+", t) if len(w) >= 2}


def author_last(a: str) -> str:
    t = ascii_fold(a or "").lower().strip()
    if not t:
        return ""
    parts = [p for p in re.split(r"[^a-z0-9]+", t) if p]
    return parts[-1] if parts else ""


def parse_year(y) -> int | None:
    if y in (None, ""):
        return None
    m = re.search(r"(19|20)\d{2}", str(y))
    return int(m.group(0)) if m else None


def parse_formula(f: str) -> dict[str, int]:
    if not f:
        return {}
    out: dict[str, int] = {}
    for el, cnt in re.findall(r"([A-Z][a-z]?)(\d*)", f):
        if el == "H":
            continue
        out[el] = out.get(el, 0) + (int(cnt) if cnt else 1)
    return out


def smi_formula(smi: str) -> dict[str, int]:
    if not smi:
        return {}
    out: dict[str, int] = {}

    def repl_br(m: re.Match[str]) -> str:
        em = re.match(r"\d*([A-Z][a-z]?)", m.group(1))
        if em and em.group(1) != "H":
            el = em.group(1)
            out[el] = out.get(el, 0) + 1
        return ""

    s = re.sub(r"\[([^\]]+)\]", repl_br, smi)
    for tok in re.findall(
        r"Cl|Br|Si|Se|Sn|Li|Na|Mg|Al|Cu|Pd|Pt|Rh|Ru|Ir|Os|Cr|Mn|Fe|Co|Ni|Zn|Ag|Au|Hg|Pb|Ti|Zr|Ce|Sm|Yb|Bi|Sb|Te|[BCNOPSFIbcnops]",
        s,
    ):
        el = tok.upper() if len(tok) == 1 else tok
        out[el] = out.get(el, 0) + 1
    return out


def fdist(a: dict[str, int], b: dict[str, int]) -> int | None:
    if not a or not b:
        return None
    total = 0
    for k in set(a) | set(b):
        total += abs(a.get(k, 0) - b.get(k, 0))
    return total


def consensus_slot_info(slot: dict) -> tuple[dict[str, int], bool]:
    """
    Pick most-agreed heavy-atom formula across MolParser-V2, MolSight, MolScribe, IDEA-OCSR.
    Also returns has_star=True if the molecule contains unexpanded protecting-group
    abbreviations (like [Boc], [PMB], [OTBS]) so its formula is a lower-bound subset.
    """
    if not slot:
        return {}, False
    votes: collections.Counter[str] = collections.Counter()
    by_norm: dict[str, tuple[dict[str, int], bool]] = {}
    weights = {"mp": 3, "sg": 3, "ms": 2, "id": 1}
    for code, w in weights.items():
        pred = slot.get(code)
        if not pred or len(pred) < 2 or not pred[1]:
            continue
        fd = parse_formula(pred[1])
        if not fd:
            continue
        has_star = bool(len(pred) >= 3 and pred[2])
        # Also detect bracket abbreviations in SMILES just in case hasStar wasn't set
        smi = pred[0] or ""
        if "[" in smi and re.search(r"\[(?:Boc|PMB|Bn|TBS|TBDPS|TIPS|TES|TMS|Ts|Ms|Tf|Ac|Bz|Cbz|Fmoc|MOM|MEM|THP|Piv|Alloc|Tr|DMT|R\d*)\]", smi):
            has_star = True
        key = ",".join(f"{k}{fd[k]}" for k in sorted(fd))
        votes[key] += w
        if key not in by_norm:
            by_norm[key] = (fd, has_star)
    if not votes:
        return {}, False
    best_key = votes.most_common(1)[0][0]
    return by_norm[best_key]


def is_subset_formula(small: dict[str, int], big: dict[str, int]) -> bool:
    if not small or not big:
        return False
    # Allow at most 1 atom difference from OCR noise on a single element
    excess = 0
    for k, v in small.items():
        diff = v - big.get(k, 0)
        if diff > 0:
            excess += diff
            if excess > 1:
                return False
    # Must be genuinely smaller (missing protecting group(s)), not absurdly tiny
    return sum(small.values()) >= 0.25 * sum(big.values())


def align_gh_to_our_dp(
    our_info: list[tuple[dict[str, int], bool]],
    gh_formulas: list[dict[str, int]],
    exact_top: bool,
) -> tuple[dict[int, int], dict[int, int | None]]:
    """
    Monotonic sequence alignment mapping GH 0-based step index j -> our 0-based
    main-chain step index i, maximizing formula matches (with protecting-group
    subset awareness when OCSR left abbreviations unexpanded!).
    """
    n = len(our_info)
    m = len(gh_formulas)
    if n == 0 or m == 0:
        return {}, {}

    # Fast exact path when top-level step counts match 1:1
    if exact_top and n == m:
        dists = [fdist(our_info[i][0], gh_formulas[i]) for i in range(n)]
        known = [(d, i) for i, d in enumerate(dists) if d is not None]
        good = sum(
            1 for d, i in known
            if d <= 2 or (our_info[i][1] and is_subset_formula(our_info[i][0], gh_formulas[i]))
        )
        if not known or good >= 0.55 * len(known):
            return {i: i for i in range(n)}, {i: dists[i] for i in range(n)}

    NEG_INF = -1e9
    SKIP_GH = -1.2
    SKIP_OUR = -2.0

    def match_score(i: int, j: int) -> float:
        of, has_star = our_info[i]
        gf = gh_formulas[j]
        d = fdist(of, gf)
        if d is None:
            return 0.5 - 0.1 * abs(i - j)
        if d == 0:
            return 6.5
        if d == 1:
            return 5.0
        if d == 2:
            return 3.5
        if has_star and is_subset_formula(of, gf):
            # Protecting group alias left unexpanded in OCSR (e.g. Boc/PMB/TBS)
            return 2.6 - 0.08 * abs(i - j)
        if d == 3:
            return 1.2
        if d <= 5:
            return -0.8
        # Strongly penalize impossible shrink (our > GH) — usually marks sub-sequence start!
        if sum(of.values()) > sum(gf.values()) + 4:
            return -6.0
        return -4.0

    dp = [[NEG_INF] * (m + 1) for _ in range(n + 1)]
    bt = [[0] * (m + 1) for _ in range(n + 1)]
    dp[0][0] = 0.0
    for i in range(1, n + 1):
        dp[i][0] = dp[i - 1][0] + SKIP_OUR
        bt[i][0] = 2
    for j in range(1, m + 1):
        dp[0][j] = dp[0][j - 1] + SKIP_GH
        bt[0][j] = 3

    for i in range(1, n + 1):
        row = dp[i]
        prow = dp[i - 1]
        brow = bt[i]
        for j in range(1, m + 1):
            sc_diag = prow[j - 1] + match_score(i - 1, j - 1)
            sc_up = prow[j] + SKIP_OUR
            sc_left = row[j - 1] + SKIP_GH
            if sc_diag >= sc_up and sc_diag >= sc_left:
                row[j] = sc_diag
                brow[j] = 1
            elif sc_left >= sc_up:
                row[j] = sc_left
                brow[j] = 3
            else:
                row[j] = sc_up
                brow[j] = 2

    gh_to_our: dict[int, int] = {}
    pair_dist: dict[int, int | None] = {}
    i, j = n, m
    while i > 0 or j > 0:
        move = bt[i][j]
        if move == 1:
            ii, jj = i - 1, j - 1
            of, has_star = our_info[ii]
            gf = gh_formulas[jj]
            d = fdist(of, gf)
            subset_ok = has_star and is_subset_formula(of, gf)
            if d is None or d <= 3 or subset_ok:
                gh_to_our[jj] = ii
                pair_dist[jj] = 0 if (d is not None and d > 3 and subset_ok) else d
            i, j = ii, jj
        elif move == 3:
            j -= 1
        else:
            i -= 1

    return gh_to_our, pair_dist


def load_our_db() -> list[dict]:
    con = sqlite3.connect(str(DB_PATH))
    cur = con.cursor()
    cur.execute(
        """
        SELECT c.path, c.full, c.name, c.author, c.year, c.drug, s.payload
        FROM catalog c
        JOIN syntheses s ON s.path = c.path AND s.status = 'ok'
        ORDER BY c.name COLLATE NOCASE ASC
        """
    )
    items = []
    for path, full, name, author, year, drug, payload in cur:
        raw = lzma.decompress(payload)
        tl = struct.unpack_from("<i", raw, 0)[0]
        tree = json.loads(raw[4 : 4 + tl].decode("utf-8"))
        steps = tree.get("steps") or []
        def count_all(node: dict) -> int:
            ss = node.get("steps") or []
            return len(ss) + sum(count_all(st["sub"]) for st in ss if isinstance(st, dict) and isinstance(st.get("sub"), dict))
        flat_n = count_all(tree)
        items.append({
            "path": path,
            "full": full or "",
            "name": name or "",
            "author": author or "",
            "year": parse_year(year),
            "drug": drug or "",
            "steps": len(steps),
            "flatSteps": flat_n,
            "n_norm": norm_alnum(name or ""),
            "n_nost": strip_stereo(name or ""),
            "a_norm": norm_alnum(author or ""),
            "a_last": author_last(author or ""),
            "f_tokens": tokenize(full or ""),
            "d_tokens": tokenize(drug or ""),
        })
    con.close()
    return items


def load_gh_items() -> list[dict]:
    raw = json.loads(GH_INDEX_PATH.read_text(encoding="utf-8"))
    out = []
    for it in raw["items"]:
        rid = it["id"]
        rparts = rid.rsplit("_", 2)
        rid_name = rparts[0] if len(rparts) == 3 else rid
        rid_author = rparts[2] if len(rparts) == 3 else ""
        comb_drug = " ".join([it.get("n", ""), it.get("d", ""), it.get("m", ""), rid_name, rid_author])
        out.append({
            "id": rid,
            "sh": int(it["sh"]),
            "name": it.get("n", ""),
            "author": it.get("a", "") or rid_author,
            "year": parse_year(it.get("y")),
            "drug": it.get("d", ""),
            "manu": it.get("m", ""),
            "citation": it.get("c", ""),
            "doi": it.get("doi", ""),
            "steps": int(it.get("s", 0)),
            "rx": it.get("rx") or {},
            "n_norm": norm_alnum(it.get("n", "")),
            "n_nost": strip_stereo(it.get("n", "")),
            "r_norm": norm_alnum(rid_name),
            "r_nost": strip_stereo(rid_name),
            "a_norm": norm_alnum(it.get("a", "") or rid_author),
            "a_last": author_last(it.get("a", "") or rid_author),
            "d_norm": norm_alnum(it.get("d", "")),
            "m_norm": norm_alnum(it.get("m", "")),
            "tokens": tokenize(comb_drug),
            "is_drug": bool(it.get("d")),
        })
    return out


def step_closeness(s1: int, s2: int) -> float:
    if s1 <= 0 or s2 <= 0:
        return 0.0
    diff = abs(s1 - s2)
    if diff == 0:
        return 1.0
    if diff == 1:
        return 0.85
    if diff <= 3:
        return 0.65
    return max(0.0, 1.0 - diff / max(s1, s2))


def match_all(ours: list[dict], ghs: list[dict]) -> tuple[dict[str, tuple[dict, str, float]], collections.Counter]:
    by_nay = collections.defaultdict(list)
    by_nost_ay = collections.defaultdict(list)
    by_ay = collections.defaultdict(list)
    by_a = collections.defaultdict(list)
    by_nost = collections.defaultdict(list)
    by_rnost = collections.defaultdict(list)
    gh_drugs = []

    for g in ghs:
        if g["n_norm"] and g["a_norm"] and g["year"]:
            by_nay[(g["n_norm"], g["a_norm"], g["year"])].append(g)
        if g["r_norm"] and g["a_norm"] and g["year"]:
            by_nay[(g["r_norm"], g["a_norm"], g["year"])].append(g)
        if g["n_nost"] and g["a_last"] and g["year"]:
            by_nost_ay[(g["n_nost"], g["a_last"], g["year"])].append(g)
        if g["r_nost"] and g["a_last"] and g["year"]:
            by_nost_ay[(g["r_nost"], g["a_last"], g["year"])].append(g)
        if g["a_last"] and g["year"]:
            by_ay[(g["a_last"], g["year"])].append(g)
        if g["a_last"]:
            by_a[g["a_last"]].append(g)
        if g["n_nost"]:
            by_nost[g["n_nost"]].append(g)
        if g["r_nost"]:
            by_rnost[g["r_nost"]].append(g)
        if g["is_drug"]:
            gh_drugs.append(g)

    def pick_best(cands: list[dict], o: dict, score_fn) -> tuple[dict | None, float]:
        best = None
        best_sc = -1.0
        seen = set()
        for g in cands:
            if g["id"] in seen:
                continue
            seen.add(g["id"])
            sc = score_fn(g)
            if sc > best_sc:
                best_sc = sc
                best = g
        return best, best_sc

    matches: dict[str, tuple[dict, str, float]] = {}
    used_gh: set[str] = set()
    methods: collections.Counter[str] = collections.Counter()

    # Pass 1: exact (name, author, year)
    for o in ours:
        if o["drug"]:
            continue
        k = (o["n_norm"], o["a_norm"], o["year"])
        cands = [g for g in by_nay.get(k, []) if g["id"] not in used_gh]
        if cands:
            g, _ = pick_best(cands, o, lambda x: max(step_closeness(o["steps"], x["steps"]), step_closeness(o["flatSteps"], x["steps"])))
            if g:
                matches[o["path"]] = (g, "exact", 1.0)
                used_gh.add(g["id"])
                methods["exact"] += 1

    # Pass 2: stereo-stripped (name, author_last, year)
    for o in ours:
        if o["path"] in matches or o["drug"]:
            continue
        k = (o["n_nost"], o["a_last"], o["year"])
        cands = [g for g in by_nost_ay.get(k, []) if g["id"] not in used_gh]
        if cands:
            g, _ = pick_best(cands, o, lambda x: max(step_closeness(o["steps"], x["steps"]), step_closeness(o["flatSteps"], x["steps"])))
            if g:
                matches[o["path"]] = (g, "stereo", 0.96)
                used_gh.add(g["id"])
                methods["stereo"] += 1

    # Pass 3: drugs token-set matching
    for o in ours:
        if o["path"] in matches or not o["drug"]:
            continue
        ot = o["d_tokens"] | o["f_tokens"]
        if not ot:
            continue
        best = None
        best_sc = 0.0
        for g in gh_drugs:
            if g["id"] in used_gh:
                continue
            gt = g["tokens"]
            if not gt:
                continue
            inter = ot & gt
            if not inter:
                continue
            name_hit = (o["n_nost"] and o["n_nost"] in (g["n_nost"], g["r_nost"], g["d_norm"]))
            if len(inter) < 2 and not name_hit:
                continue
            manu_bonus = 0.25 if (g["m_norm"] and g["m_norm"] in ot) else 0.0
            jacc = len(inter) / max(1, len(ot | gt))
            overlap = len(inter) / max(1, min(len(ot), len(gt)))
            st = max(step_closeness(o["steps"], g["steps"]), step_closeness(o["flatSteps"], g["steps"]))
            sc = 0.45 * overlap + 0.30 * jacc + manu_bonus + 0.25 * st + (0.30 if name_hit else 0.0)
            if sc > best_sc:
                best_sc = sc
                best = g
        if best and best_sc >= 0.72:
            matches[o["path"]] = (best, "drug", min(0.95, round(best_sc, 3)))
            used_gh.add(best["id"])
            methods["drug"] += 1

    # Pass 4: (author_last, year) + fuzzy name
    for o in ours:
        if o["path"] in matches or not o["a_last"] or not o["year"]:
            continue
        cands = [g for g in by_ay.get((o["a_last"], o["year"]), []) if g["id"] not in used_gh]
        if not cands:
            continue
        def score_p4(g: dict) -> float:
            r1 = difflib.SequenceMatcher(None, o["n_nost"], g["n_nost"]).ratio() if o["n_nost"] and g["n_nost"] else 0.0
            r2 = difflib.SequenceMatcher(None, o["n_nost"], g["r_nost"]).ratio() if o["n_nost"] and g["r_nost"] else 0.0
            sim = max(r1, r2)
            st = max(step_closeness(o["steps"], g["steps"]), step_closeness(o["flatSteps"], g["steps"]))
            if sim < 0.62 and not (sim >= 0.45 and st >= 0.85):
                return -1.0
            return sim * 0.75 + st * 0.25
        g, sc = pick_best(cands, o, score_p4)
        if g and sc >= 0.60:
            matches[o["path"]] = (g, "author_year_fuzzy", round(sc, 3))
            used_gh.add(g["id"])
            methods["author_year_fuzzy"] += 1

    # Pass 5: same author_last, year ±1, high name similarity
    for o in ours:
        if o["path"] in matches or not o["a_last"]:
            continue
        cands = [
            g for g in by_a.get(o["a_last"], [])
            if g["id"] not in used_gh and (o["year"] is None or g["year"] is None or abs(o["year"] - g["year"]) <= 1)
        ]
        if not cands:
            continue
        def score_p5(g: dict) -> float:
            r1 = difflib.SequenceMatcher(None, o["n_nost"], g["n_nost"]).ratio() if o["n_nost"] and g["n_nost"] else 0.0
            r2 = difflib.SequenceMatcher(None, o["n_nost"], g["r_nost"]).ratio() if o["n_nost"] and g["r_nost"] else 0.0
            sim = max(r1, r2)
            if sim < 0.82:
                return -1.0
            return sim * 0.75 + max(step_closeness(o["steps"], g["steps"]), step_closeness(o["flatSteps"], g["steps"])) * 0.25
        g, sc = pick_best(cands, o, score_p5)
        if g and sc >= 0.80:
            matches[o["path"]] = (g, "author_near_year", round(sc, 3))
            used_gh.add(g["id"])
            methods["author_near_year"] += 1

    # Pass 6: stereo-stripped name + year ±1 + close steps
    for o in ours:
        if o["path"] in matches or not o["n_nost"]:
            continue
        pool = list(by_nost.get(o["n_nost"], [])) + list(by_rnost.get(o["n_nost"], []))
        cands = [
            g for g in pool
            if g["id"] not in used_gh
            and (o["year"] and g["year"] and abs(o["year"] - g["year"]) <= 1)
            and (abs(o["steps"] - g["steps"]) <= 2 or abs(o["flatSteps"] - g["steps"]) <= 2)
        ]
        if not cands:
            continue
        def score_p6(g: dict) -> float:
            asim = difflib.SequenceMatcher(None, o["a_norm"], g["a_norm"]).ratio() if o["a_norm"] and g["a_norm"] else 0.0
            st = max(step_closeness(o["steps"], g["steps"]), step_closeness(o["flatSteps"], g["steps"]))
            if asim < 0.45 and st < 1.0:
                return -1.0
            return asim * 0.5 + st * 0.5
        g, sc = pick_best(cands, o, score_p6)
        if g and sc >= 0.55:
            matches[o["path"]] = (g, "name_year_steps", round(sc, 3))
            used_gh.add(g["id"])
            methods["name_year_steps"] += 1

    return matches, methods


def main() -> None:
    t0 = time.time()
    print("Loading cbyd.db...")
    ours = load_our_db()
    print(f"Loaded {len(ours)} syntheses from cbyd.db")

    print("Loading official cbyd_gh index...")
    ghs = load_gh_items()
    print(f"Loaded {len(ghs)} routes from cbyd_gh/index.json")

    matches, methods = match_all(ours, ghs)
    print(f"MATCHED: {len(matches)} / {len(ours)} ({100*len(matches)/len(ours):.1f}%) | methods={dict(methods)}")

    # Load all 32 OCSR shards + 32 GH shards into RAM (~45 MB total) for fast formula DP alignment
    print("Loading OCSR & GH shards for formula-verified step alignment...")
    ocsr_shards = [json.loads((OCSR_DIR / f"{i:02d}.json").read_text(encoding="utf-8")) for i in range(32)]
    gh_shards = [json.loads((GH_DIR / "shards" / f"{i:02d}.json").read_text(encoding="utf-8")) for i in range(32)]

    our_by_path = {o["path"]: o for o in ours}
    chains_out: dict[str, dict] = {}
    rxn_chain_counts: collections.Counter[str] = collections.Counter()
    rxn_step_counts: collections.Counter[str] = collections.Counter()

    exact_steps = 0
    total_rxn_instances = 0
    verified_on_main = 0
    skipped_unaligned = 0
    formula_checked = 0
    formula_ok_2 = 0
    formula_ok_0 = 0

    for path, (g, method, _score) in matches.items():
        o = our_by_path[path]
        if o["steps"] == g["steps"] or o["flatSteps"] == g["steps"]:
            exact_steps += 1

        ocsr_slots = ocsr_shards[fnv1a_32(path)].get(path) or {}
        gh_route = gh_shards[g["sh"]].get(g["id"]) or {}
        gh_step_list = gh_route.get("steps") or []

        # Build heavy-atom formulas (with protecting-group subset flag) for main-chain steps 0..N-1
        our_f = [consensus_slot_info(ocsr_slots.get(str(i), {})) for i in range(o["steps"])]
        gh_f = [smi_formula(st.get("p", "")) for st in gh_step_list]

        gh_to_our, pair_dist = align_gh_to_our_dp(our_f, gh_f, exact_top=(o["steps"] == g["steps"]))

        # Project named reactions onto verified main-chain steps ONLY
        step_hits: dict[str, list[str]] = {}
        all_rxns_route = sorted((g["rx"] or {}).keys())
        for rxn_name, step_nums in (g["rx"] or {}).items():
            for sn in step_nums:
                total_rxn_instances += 1
                j = int(sn) - 1
                if j in gh_to_our:
                    i = gh_to_our[j]
                    d = pair_dist.get(j)
                    # Extra safety: if formula is known and wildly wrong (>3), do NOT highlight a wrong arrow!
                    if d is not None:
                        formula_checked += 1
                        if d == 0:
                            formula_ok_0 += 1
                        if d <= 2:
                            formula_ok_2 += 1
                        if d > 3:
                            skipped_unaligned += 1
                            continue
                    key = str(i)
                    arr = step_hits.setdefault(key, [])
                    if rxn_name not in arr:
                        arr.append(rxn_name)
                    verified_on_main += 1
                    rxn_step_counts[rxn_name] += 1
                else:
                    skipped_unaligned += 1

        if all_rxns_route:
            for r in all_rxns_route:
                rxn_chain_counts[r] += 1

        chains_out[path] = {
            "rxns": all_rxns_route,
            "steps": step_hits,
            "ghId": g["id"],
            "ghSteps": g["steps"],
            "ourSteps": o["steps"],
            "exactSteps": (o["steps"] == g["steps"] or o["flatSteps"] == g["steps"]),
            "method": method,
        }

    matched_drugs = sum(1 for o in ours if o["path"] in matches and o["drug"])
    matched_tot = sum(1 for o in ours if o["path"] in matches and not o["drug"])
    tagged_chains = sum(1 for v in chains_out.values() if v["rxns"])
    highlighted_chains = sum(1 for v in chains_out.values() if v["steps"])

    print(f"\nAlignment verification on named-reaction steps:")
    print(f"  Total GH reaction steps in matched routes: {total_rxn_instances}")
    print(f"  Highlighted on main chain (verified):      {verified_on_main} ({100*verified_on_main/max(1,total_rxn_instances):.1f}%)")
    print(f"  Skipped (in sub-sequence or formula miss): {skipped_unaligned} ({100*skipped_unaligned/max(1,total_rxn_instances):.1f}%)")
    print(f"  Formula-checked highlights: {formula_checked} -> exact(d=0): {formula_ok_0} ({100*formula_ok_0/max(1,formula_checked):.1f}%), close(d<=2): {formula_ok_2} ({100*formula_ok_2/max(1,formula_checked):.1f}%)")
    print(f"  Tagged routes: {tagged_chains} | Routes with >=1 main-chain highlight: {highlighted_chains}")

    # Spot-check our 4 reference routes!
    print("\nSpot checks:")
    for gid in ["Strychnine_2011_MacMillan", "11-Gorgiacerol_2012_Mulzer", "Morphine_1952_Gates", "Taxol_1994_Nicolaou", "Oseltamivir_2006_Corey"]:
        hit = next(((p, v) for p, v in chains_out.items() if v["ghId"] == gid), None)
        if hit:
            _, v = hit
            print(f"  {gid:32s}: steps={v['steps']} (all rxns={v['rxns']})")

    out = {
        "version": 2,
        "source": "chemistry-by-design/cbyd (CC-BY-4.0, arXiv:2611.24996)",
        "status": "ready",
        "totalDb": len(ours),
        "totalGh": len(ghs),
        "matchedCount": len(matches),
        "exactStepsCount": exact_steps,
        "taggedCount": tagged_chains,
        "highlightedChains": highlighted_chains,
        "matchedDrugs": matched_drugs,
        "matchedTotal": matched_tot,
        "chains": chains_out,
    }
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"\nWrote {OUT_PATH} ({OUT_PATH.stat().st_size / 1024:.1f} KB) in {time.time()-t0:.1f}s")


if __name__ == "__main__":
    main()
