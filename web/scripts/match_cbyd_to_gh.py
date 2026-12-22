#!/usr/bin/env python3
"""
Matches every synthesis in our local cbyd.db (4,388 items) to the official
machine-readable chemistry-by-design/cbyd dataset (3,502 routes, CC-BY-4.0),
and projects the Top 15 VSOSh named-reaction annotations (already computed in
web/public/data/cbyd_gh/index.json by cbyd_reactions.py) onto our cbyd.db paths
and 0-based step indices.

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
GH_INDEX_PATH = REPO_ROOT / "web" / "public" / "data" / "cbyd_gh" / "index.json"
OUT_PATH = REPO_ROOT / "web" / "public" / "data" / "test2_named_reactions_index.json"

GREEK_MAP = {
    "α": "a", "β": "b", "γ": "g", "δ": "d", "ε": "e", "ω": "w",
    "Α": "a", "Β": "b", "Γ": "g", "Δ": "d", "Ε": "e", "Ω": "w",
    "±": "", "−": "-", "–": "-", "—": "-", "′": "", "'": "", "’": "",
}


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
    """Strip common optical/stereo/prefix tags so '(+)-Strychnine' == 'Strychnine'."""
    t = ascii_fold(s).lower()
    # Remove leading parenthesized stereo descriptors like (+)-, (-)-, (±)-, (1r,2s)-, (e)-, (z)-
    t = re.sub(r"^\s*(?:\([^)]*\)\s*-?\s*)+", "", t)
    # Remove leading ent-, rac-, epi-, dl-, d-, l-, alpha-, beta-, (r)-, (s)-
    t = re.sub(r"^(?:ent|rac|dl|cis|trans|meso|alpha|beta|gamma|delta|neo|nor|iso|sec|tert|epi|exo|endo)[\s\-]+", "", t)
    # Also handle inline stereo markers like -(-)-, (±)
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


def flatten_step_owners(tree: dict) -> list[int]:
    """
    Walk cbyd.db synthesis tree in display order, returning a list whose length
    equals the total reaction count (including nested `sub` sequences), where
    each entry is the owning top-level step index (0..len(top_steps)-1).
    """
    owners: list[int] = []
    top_steps = tree.get("steps") or []

    def walk_sub(node: dict, top_idx: int) -> None:
        for sub_st in node.get("steps") or []:
            if not isinstance(sub_st, dict):
                continue
            owners.append(top_idx)
            if isinstance(sub_st.get("sub"), dict):
                walk_sub(sub_st["sub"], top_idx)

    for i, st in enumerate(top_steps):
        if not isinstance(st, dict):
            continue
        if isinstance(st.get("sub"), dict):
            walk_sub(st["sub"], i)
        owners.append(i)
    return owners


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
        owners = flatten_step_owners(tree)
        has_sub = sum(1 for st in steps if isinstance(st, dict) and isinstance(st.get("sub"), dict))
        items.append({
            "path": path,
            "full": full or "",
            "name": name or "",
            "author": author or "",
            "year": parse_year(year),
            "drug": drug or "",
            "steps": len(steps),
            "flatSteps": len(owners),
            "owners": owners,
            "hasSub": has_sub,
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
        # Parse route_id stem too (e.g. "Strychnine_2011_MacMillan")
        rid = it["id"]
        rparts = rid.rsplit("_", 2)
        rid_name = rparts[0] if len(rparts) == 3 else rid
        rid_author = rparts[2] if len(rparts) == 3 else ""
        comb_drug = " ".join([it.get("n", ""), it.get("d", ""), it.get("m", ""), rid_name, rid_author])
        out.append({
            "id": rid,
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


def project_steps(
    rx_dict: dict[str, list[int]],
    gh_steps: int,
    our_steps: int,
    owners: list[int] | None = None,
) -> dict[str, list[str]]:
    """
    Convert GH 1-based step indices ({rxnName: [1, 5, ...]}) to our 0-based
    top-level step indices ({'0': [rxnName, ...]}).
    Uses exact flattened sub-sequence ownership when flatSteps == gh_steps,
    exact 1:1 when top-level steps == gh_steps, else proportional clamping.
    """
    out: dict[str, list[str]] = {}
    if our_steps <= 0 or not rx_dict:
        return out
    use_flat = bool(owners and len(owners) == gh_steps)
    for rxn_name, step_nums in rx_dict.items():
        for sn in step_nums:
            idx1 = int(sn) - 1  # 0-based in GH
            if use_flat and owners and 0 <= idx1 < len(owners):
                mapped = owners[idx1]
            elif gh_steps == our_steps:
                mapped = idx1
            elif gh_steps <= 1:
                mapped = 0
            else:
                mapped = round(idx1 * (our_steps - 1) / (gh_steps - 1))
            mapped = max(0, min(our_steps - 1, mapped))
            key = str(mapped)
            arr = out.setdefault(key, [])
            if rxn_name not in arr:
                arr.append(rxn_name)
    return out


def match_all(ours: list[dict], ghs: list[dict]) -> tuple[dict[str, tuple[dict, str, float]], collections.Counter]:
    # Build lookup indexes on GH
    by_nay = collections.defaultdict(list)       # (n_norm, a_norm, year)
    by_nost_ay = collections.defaultdict(list)   # (n_nost, a_last, year)
    by_ay = collections.defaultdict(list)        # (a_last, year)
    by_a = collections.defaultdict(list)         # a_last
    by_nost = collections.defaultdict(list)      # n_nost
    by_rnost = collections.defaultdict(list)     # r_nost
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
    methods = collections.Counter()

    # Pass 1: exact normalized (name, author, year)
    for o in ours:
        if o["drug"]:
            continue
        k = (o["n_norm"], o["a_norm"], o["year"])
        cands = [g for g in by_nay.get(k, []) if g["id"] not in used_gh]
        if cands:
            g, sc = pick_best(cands, o, lambda x: step_closeness(o["steps"], x["steps"]))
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
            g, sc = pick_best(cands, o, lambda x: step_closeness(o["steps"], x["steps"]))
            if g:
                matches[o["path"]] = (g, "stereo", 0.96)
                used_gh.add(g["id"])
                methods["stereo"] += 1

    # Pass 3: drugs token-set matching against GH drugs (and all GH routes if name+manu match)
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
            # Require either 2+ shared tokens or exact drug/name match
            name_hit = (o["n_nost"] and o["n_nost"] in (g["n_nost"], g["r_nost"], g["d_norm"]))
            if len(inter) < 2 and not name_hit:
                continue
            # Check manufacturer overlap if present
            manu_bonus = 0.25 if (g["m_norm"] and g["m_norm"] in ot) else 0.0
            jacc = len(inter) / max(1, len(ot | gt))
            overlap = len(inter) / max(1, min(len(ot), len(gt)))
            sc = 0.45 * overlap + 0.30 * jacc + manu_bonus + 0.25 * step_closeness(o["steps"], g["steps"])
            if name_hit:
                sc += 0.30
            if sc > best_sc:
                best_sc = sc
                best = g
        if best and best_sc >= 0.72:
            matches[o["path"]] = (best, "drug", min(0.95, round(best_sc, 3)))
            used_gh.add(best["id"])
            methods["drug"] += 1

    # Pass 4: same (author_last, year) + fuzzy name similarity >= 0.68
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
            st = step_closeness(o["steps"], g["steps"])
            if sim < 0.62 and not (sim >= 0.45 and st >= 0.85):
                return -1.0
            return sim * 0.75 + st * 0.25
        g, sc = pick_best(cands, o, score_p4)
        if g and sc >= 0.60:
            matches[o["path"]] = (g, "author_year_fuzzy", round(sc, 3))
            used_gh.add(g["id"])
            methods["author_year_fuzzy"] += 1

    # Pass 5: same author_last, year within ±1, high name similarity >= 0.82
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
            return sim * 0.75 + step_closeness(o["steps"], g["steps"]) * 0.25
        g, sc = pick_best(cands, o, score_p5)
        if g and sc >= 0.80:
            matches[o["path"]] = (g, "author_near_year", round(sc, 3))
            used_gh.add(g["id"])
            methods["author_near_year"] += 1

    # Pass 6: exact stereo-stripped name + close step count (<= 1 diff) + same year (handles umlaut/multi-author mismatch)
    for o in ours:
        if o["path"] in matches or not o["n_nost"]:
            continue
        pool = []
        pool.extend(by_nost.get(o["n_nost"], []))
        pool.extend(by_rnost.get(o["n_nost"], []))
        cands = [
            g for g in pool
            if g["id"] not in used_gh
            and (o["year"] and g["year"] and abs(o["year"] - g["year"]) <= 1)
            and abs(o["steps"] - g["steps"]) <= 2
        ]
        if not cands:
            continue
        def score_p6(g: dict) -> float:
            asim = difflib.SequenceMatcher(None, o["a_norm"], g["a_norm"]).ratio() if o["a_norm"] and g["a_norm"] else 0.0
            st = step_closeness(o["steps"], g["steps"])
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
    print(f"\nMATCHED: {len(matches)} / {len(ours)} ({100*len(matches)/len(ours):.1f}%) [max possible from GH: {len(ghs)}]")
    print("By method:", dict(methods))

    exact_steps = 0
    close_steps = 0
    chains_out: dict[str, dict] = {}
    rxn_chain_counts = collections.Counter()
    rxn_step_counts = collections.Counter()

    our_by_path = {o["path"]: o for o in ours}
    for path, (g, method, score) in matches.items():
        o = our_by_path[path]
        if o["steps"] == g["steps"] or o["flatSteps"] == g["steps"]:
            exact_steps += 1
        elif abs(o["steps"] - g["steps"]) <= 2 or abs(o["flatSteps"] - g["steps"]) <= 2:
            close_steps += 1

        step_hits = project_steps(g["rx"], g["steps"], o["steps"], o["owners"])
        rxns = sorted({r for arr in step_hits.values() for r in arr})
        if rxns:
            for r in rxns:
                rxn_chain_counts[r] += 1
            for arr in step_hits.values():
                for r in arr:
                    rxn_step_counts[r] += 1
        chains_out[path] = {
            "rxns": rxns,
            "steps": step_hits,
            "ghId": g["id"],
            "ghSteps": g["steps"],
            "ourSteps": o["steps"],
            "exactSteps": (o["steps"] == g["steps"] or o["flatSteps"] == g["steps"]),
            "method": method,
        }

    # Check unmatched drugs & total syntheses
    unmatched_drugs = [o["full"] for o in ours if o["path"] not in matches and o["drug"]]
    unmatched_tot = [o["full"] for o in ours if o["path"] not in matches and not o["drug"]]
    matched_drugs = sum(1 for o in ours if o["path"] in matches and o["drug"])
    matched_tot = sum(1 for o in ours if o["path"] in matches and not o["drug"])
    tagged_chains = sum(1 for v in chains_out.values() if v["rxns"])

    print(f"Matched total syntheses: {matched_tot} / {matched_tot + len(unmatched_tot)}")
    print(f"Matched drugs:           {matched_drugs} / {matched_drugs + len(unmatched_drugs)}")
    print(f"Step count exact match:  {exact_steps} / {len(matches)} ({100*exact_steps/max(1,len(matches)):.1f}%) | within ±2: {exact_steps + close_steps} ({100*(exact_steps+close_steps)/max(1,len(matches)):.1f}%)")
    print(f"Chains tagged with >=1 Top-15 reaction: {tagged_chains}")
    print("\nTop 15 reaction counts (matched CbyD dataset):")
    for r, c in rxn_chain_counts.most_common():
        print(f"  {r:36s}: {c:4d} chains ({rxn_step_counts[r]:4d} steps)")

    print("\nSample unmatched drugs:", unmatched_drugs[:8])
    print("Sample unmatched total syntheses:", unmatched_tot[:8])

    out = {
        "version": 1,
        "source": "chemistry-by-design/cbyd (CC-BY-4.0, arXiv:2611.24996)",
        "status": "ready",
        "totalDb": len(ours),
        "totalGh": len(ghs),
        "matchedCount": len(matches),
        "exactStepsCount": exact_steps,
        "taggedCount": tagged_chains,
        "matchedDrugs": matched_drugs,
        "matchedTotal": matched_tot,
        "chains": chains_out,
    }
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"\nWrote {OUT_PATH} ({OUT_PATH.stat().st_size / 1024:.1f} KB) in {time.time()-t0:.1f}s")


if __name__ == "__main__":
    main()
