"""Build static pilot dataset of 5 complex vector total syntheses for Тест 2.

Extracts 5 iconic convergent syntheses from web/public/data/cbyd_gh/ into
web/public/data/test2_vector_syntheses.json with reconstructed main sequence +
convergent fragment branches, SynArchive compound numbers, formatted arrow
conditions, named reaction annotations, and compact RDKit SVG vector drawings.

Usage:
    python web/scripts/build_test2_pilot.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "public" / "data" / "cbyd_gh"
OUT_FILE = ROOT / "public" / "data" / "test2_vector_syntheses.json"

PICKS = [
    "Taxol_1994_Nicolaou",
    "Epothilone_B_2001_Taylor",
    "Strychnine_2002_Mori",
    "Vinblastine_2002_Fukuyama",
    "Morphine_2019_Tu",
]

FRAGMENT_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def heavy_score(smi: str) -> int:
    # Fast proxy for heavy-atom count / molecular complexity
    return sum(1 for ch in smi if ch.isalpha() and ch not in "Hh")


def dedup_keep_order(items: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for raw in items:
        s = raw.strip()
        if not s:
            continue
        key = s.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(s)
    return out


def extract_names(pairs: list[list[str]] | None) -> list[str]:
    if not pairs:
        return []
    out: list[str] = []
    for pair in pairs:
        if pair and str(pair[0]).strip():
            out.append(str(pair[0]).strip())
    return out


def build_arrow_lines(step: dict) -> tuple[list[str], list[str], str]:
    reag = extract_names(step.get("reag"))
    cat = extract_names(step.get("cat"))
    lig = extract_names(step.get("lig"))
    solv = extract_names(step.get("solv"))
    mod = [str(m).strip() for m in (step.get("mod") or []) if str(m).strip()]
    temp = [str(t).strip() for t in (step.get("temp") or []) if str(t).strip()]
    yld_list = [str(y).strip() for y in (step.get("yld") or []) if str(y).strip()]
    raw_desc = (step.get("desc") or "").strip()

    above = dedup_keep_order([*reag, *cat, *lig])
    below_parts: list[str] = []

    solv_clean = dedup_keep_order(solv)
    if solv_clean:
        below_parts.append(", ".join(solv_clean))
    mod_clean = dedup_keep_order(mod)
    if mod_clean:
        below_parts.append(", ".join(mod_clean))
    temp_clean = dedup_keep_order(temp)
    if temp_clean:
        below_parts.append(", ".join(temp_clean))

    # Fallback to raw_desc if structured fields yielded nothing
    if not above and not below_parts and raw_desc:
        tokens = [t.strip() for t in raw_desc.split(";") if t.strip()]
        if len(tokens) == 1:
            above = tokens
        else:
            above = tokens[:-1]
            below_parts = [tokens[-1]]
    elif not above and raw_desc:
        tokens = [t.strip() for t in raw_desc.split(";") if t.strip()]
        above = tokens

    # Normalize yield string
    yield_str = ""
    if yld_list:
        y_clean = dedup_keep_order(yld_list)
        yield_str = ", ".join(y_clean)
        if yield_str and "%" not in yield_str and yield_str.replace(".", "", 1).isdigit():
            yield_str += "%"

    return above, below_parts, yield_str


def build_synthesis(item: dict, route: dict, shard_drawings: dict, target_drawings: dict, used_smiles: set[str]) -> dict:
    steps_raw: list[dict] = route.get("steps") or []
    bg: dict = route.get("bg") or {}
    n = len(steps_raw)

    # Map product SMILES -> list of producing step indices
    producers: dict[str, list[int]] = {}
    for i, st in enumerate(steps_raw):
        producers.setdefault(st["p"], []).append(i)

    def find_producer(smi: str, step_idx: int) -> int | None:
        matches = [j for j in producers.get(smi, []) if j != step_idx]
        if not matches:
            return None
        earlier = [j for j in matches if j < step_idx]
        return max(earlier) if earlier else matches[0]

    # Map each step -> dict of reactant_smiles -> producer step index
    step_parents: list[dict[str, int]] = []
    for i, st in enumerate(steps_raw):
        pmap: dict[str, int] = {}
        for r in st.get("r") or []:
            pidx = find_producer(r, i)
            if pidx is not None:
                pmap[r] = pidx
        step_parents.append(pmap)

    # Upstream subtree size for each step (memoized with cycle guard)
    subtree_cache: dict[int, set[int]] = {}

    def ancestors(idx: int, stack: frozenset[int] = frozenset()) -> set[int]:
        if idx in subtree_cache:
            return subtree_cache[idx]
        if idx in stack:
            return set()
        acc: set[int] = {idx}
        new_stack = stack | {idx}
        for pidx in step_parents[idx].values():
            acc |= ancestors(pidx, new_stack)
        if not stack:
            subtree_cache[idx] = acc
        return acc

    target_idx = max(0, min(n - 1, int(item.get("target") or n) - 1))
    target_smiles = steps_raw[target_idx]["p"]

    # Map stepNum (1-based) -> list of named reaction IDs
    step_rxns: dict[int, list[str]] = {}
    for rx_id, nums in (item.get("rx") or {}).items():
        for num in nums:
            step_rxns.setdefault(int(num), []).append(rx_id)
    for num in step_rxns:
        step_rxns[num].sort()

    # Decompose DAG into Main Sequence + Convergent Fragment Branches
    assigned: set[int] = set()
    producer_to_branch: dict[int, str] = {}
    branches_raw: list[tuple[str, str, list[int], dict[int, dict[str, str]]]] = []
    # Each entry: (branch_id, label, ordered_step_indices, coupling_map: step_idx -> {reactant_smi: from_branch_id})
    frag_counter = 0

    def extract_chain(end_idx: int, is_main: bool) -> str | None:
        nonlocal frag_counter
        if end_idx in assigned:
            return producer_to_branch.get(end_idx)

        chain_rev: list[int] = []
        side_queue: list[tuple[int, str, int]] = []  # (step_idx, r_smi, p_idx)
        curr: int | None = end_idx

        while curr is not None and curr not in assigned:
            assigned.add(curr)
            chain_rev.append(curr)
            pmap = step_parents[curr]
            available = [(r, p) for r, p in pmap.items() if p not in assigned]
            if not available:
                break
            # Pick main backbone parent: largest ancestor count, then heavy atom count
            available.sort(key=lambda rp: (len(ancestors(rp[1])), heavy_score(rp[0]), -rp[1]), reverse=True)
            _, next_p = available[0]
            for r_smi, p_idx in available[1:]:
                side_queue.append((curr, r_smi, p_idx))
            curr = next_p

        chain_fwd = list(reversed(chain_rev))
        if is_main:
            bid = "main"
            label = "Основная цепь"
        else:
            letter = FRAGMENT_LETTERS[frag_counter % len(FRAGMENT_LETTERS)]
            if frag_counter >= len(FRAGMENT_LETTERS):
                letter = f"{letter}{frag_counter // len(FRAGMENT_LETTERS) + 1}"
            frag_counter += 1
            bid = f"frag-{letter.lower()}"
            label = f"Фрагмент {letter}"

        for sidx in chain_fwd:
            producer_to_branch[sidx] = bid

        couplings: dict[int, dict[str, str]] = {}
        # Recursively build side branches
        for sidx, r_smi, p_idx in side_queue:
            if p_idx in assigned:
                src_bid = producer_to_branch.get(p_idx)
            else:
                src_bid = extract_chain(p_idx, is_main=False)
            if src_bid and src_bid != bid:
                couplings.setdefault(sidx, {})[r_smi] = src_bid

        branches_raw.append((bid, label, chain_fwd, couplings))
        return bid

    extract_chain(target_idx, is_main=True)

    # Also record cross-links where a step's co-reactant was produced in an already-assigned branch
    branch_coupling_fixups: dict[int, dict[str, str]] = {}
    for sidx in range(n):
        for r_smi, p_idx in step_parents[sidx].items():
            src_bid = producer_to_branch.get(p_idx)
            dst_bid = producer_to_branch.get(sidx)
            if src_bid and dst_bid and src_bid != dst_bid:
                branch_coupling_fixups.setdefault(sidx, {})[r_smi] = src_bid

    # Catch any unreachable steps so zero steps are lost
    leftover = [i for i in range(n) if i not in assigned]
    if leftover:
        bid = "extra"
        label = "Доп. последовательность"
        for sidx in leftover:
            assigned.add(sidx)
            producer_to_branch[sidx] = bid
        branches_raw.append((bid, label, leftover, {}))

    # Order branches: fragments first (in natural synthesis order), then main, then extra
    frag_branches = [b for b in branches_raw if b[0].startswith("frag-")]
    frag_branches.sort(key=lambda b: b[0])
    main_branches = [b for b in branches_raw if b[0] == "main"]
    extra_branches = [b for b in branches_raw if b[0] == "extra"]
    ordered_branches = [*frag_branches, *main_branches, *extra_branches]

    # Assign SynArchive sequential compound numbers across all unique intermediates
    compound_nums: dict[str, str] = {}
    counter = 1

    def get_cnum(smi: str) -> str:
        nonlocal counter
        if smi == target_smiles:
            return bg.get("n") or item.get("n") or str(counter)
        if smi not in compound_nums:
            compound_nums[smi] = str(counter)
            counter += 1
        return compound_nums[smi]

    branches_out: list[dict] = []
    for bid, label, chain_idxs, couplings in ordered_branches:
        if not chain_idxs:
            continue
        # Starting substrate for the first step of this branch
        prev_product: str | None = None
        branch_steps_out: list[dict] = []
        branch_start_smi = ""

        for pos, sidx in enumerate(chain_idxs):
            st = steps_raw[sidx]
            reactants = list(st.get("r") or [])
            prod = st["p"]
            pmap = step_parents[sidx]

            # Choose main incoming reactant
            main_r = ""
            if prev_product and prev_product in reactants:
                main_r = prev_product
            elif pos == 0:
                # Prefer reactant NOT coming from another branch (so fragments show their real starting material)
                cmap = {**couplings.get(sidx, {}), **branch_coupling_fixups.get(sidx, {})}
                local_rs = [r for r in reactants if r not in cmap]
                if local_rs:
                    main_r = max(local_rs, key=heavy_score)
                elif reactants:
                    main_r = max(reactants, key=heavy_score)
            elif reactants:
                # Find one whose producer is inside this same branch
                same_branch = [r for r in reactants if pmap.get(r) in chain_idxs[:pos]]
                if same_branch:
                    main_r = same_branch[0]
                else:
                    main_r = max(reactants, key=heavy_score)

            if pos == 0:
                branch_start_smi = main_r

            cmap = {**couplings.get(sidx, {}), **branch_coupling_fixups.get(sidx, {})}
            co_reactants: list[dict] = []
            for r in reactants:
                if r == main_r:
                    continue
                entry: dict = {"smiles": r, "compoundNum": get_cnum(r)}
                if r in cmap:
                    entry["fromBranchId"] = cmap[r]
                co_reactants.append(entry)
                used_smiles.add(r)

            if main_r:
                used_smiles.add(main_r)
                get_cnum(main_r)
            used_smiles.add(prod)
            prod_cnum = get_cnum(prod)

            above, below, yld = build_arrow_lines(st)
            step_num = sidx + 1
            step_entry: dict = {
                "stepNum": step_num,
                "reactionId": st.get("k") or f"{item['id']}_{step_num}",
                "mainReactant": main_r,
                "mainReactantNum": get_cnum(main_r) if main_r else "",
                "coReactants": co_reactants,
                "product": prod,
                "productNum": prod_cnum,
                "isTarget": prod == target_smiles,
                "aboveArrow": above,
                "belowArrow": below,
                "rawDesc": (st.get("desc") or "").strip(),
                "yield": yld,
                "namedReactions": step_rxns.get(step_num, []),
            }
            branch_steps_out.append(step_entry)
            prev_product = prod

        branches_out.append({
            "id": bid,
            "label": label,
            "startSmiles": branch_start_smi,
            "startNum": get_cnum(branch_start_smi) if branch_start_smi else "",
            "productSmiles": prev_product or "",
            "productNum": get_cnum(prev_product) if prev_product else "",
            "stepCount": len(branch_steps_out),
            "steps": branch_steps_out,
        })

    used_smiles.add(target_smiles)
    all_rxns = sorted((item.get("rx") or {}).keys())

    return {
        "id": item["id"],
        "name": bg.get("n") or item.get("n") or item["id"],
        "author": bg.get("a") or item.get("a") or "",
        "year": bg.get("y") or item.get("y"),
        "drugName": bg.get("d") or item.get("d") or "",
        "manufacturer": bg.get("m") or item.get("m") or "",
        "citation": bg.get("c") or item.get("c") or "",
        "doi": bg.get("doi") or item.get("doi") or "",
        "totalSteps": n,
        "branchCount": sum(1 for b in branches_out if b["id"].startswith("frag-")),
        "namedReactions": all_rxns,
        "targetSmiles": target_smiles,
        "branches": branches_out,
    }


def main() -> None:
    index = json.loads((DATA_DIR / "index.json").read_text(encoding="utf-8"))
    items_by_id = {it["id"]: it for it in index["items"]}
    target_drawings = json.loads((DATA_DIR / "drawings" / "targets.json").read_text(encoding="utf-8"))

    syntheses: list[dict] = []
    drawings_out: dict[str, list] = {}
    shard_cache: dict[str, tuple[dict, dict]] = {}
    missing_smiles: list[str] = []

    for rid in PICKS:
        if rid not in items_by_id:
            raise KeyError(f"Synthesis {rid} not found in index.json")
        item = items_by_id[rid]
        sh = f"{int(item['sh']):02d}"
        if sh not in shard_cache:
            shard = json.loads((DATA_DIR / "shards" / f"{sh}.json").read_text(encoding="utf-8"))
            sh_draw = json.loads((DATA_DIR / "drawings" / f"{sh}.json").read_text(encoding="utf-8"))
            shard_cache[sh] = (shard, sh_draw)
        shard, sh_draw = shard_cache[sh]
        route = shard[rid]

        used_smiles: set[str] = set()
        syn = build_synthesis(item, route, sh_draw, target_drawings, used_smiles)
        syntheses.append(syn)

        for smi in used_smiles:
            if smi in drawings_out:
                continue
            d = sh_draw.get(smi) or target_drawings.get(smi)
            if d:
                drawings_out[smi] = d
            else:
                missing_smiles.append(smi)

    if missing_smiles:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from cbyd_depict import depict

        still_missing = []
        for smi in sorted(set(missing_smiles)):
            d = depict(smi)
            if d:
                drawings_out[smi] = d
            else:
                still_missing.append(smi)
        if still_missing:
            print(f"WARNING: {len(still_missing)} SMILES failed to depict: {still_missing[:5]}")

    payload = {
        "version": 1,
        "source": "chemistry-by-design/cbyd (CC BY 4.0)",
        "style": "synarchive-acs1996",
        "syntheses": syntheses,
        "drawings": drawings_out,
    }

    OUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_FILE.stat().st_size / 1024
    print(f"Wrote {OUT_FILE} ({size_kb:.1f} KB)")
    print(f"Syntheses: {len(syntheses)}, Unique drawn SMILES: {len(drawings_out)}")
    for s in syntheses:
        branch_summary = ", ".join(f"{b['label']} ({b['stepCount']})" for b in s["branches"])
        print(f"  - {s['id']}: {s['totalSteps']} steps | {s['branchCount']} frags | [{branch_summary}] | rx={len(s['namedReactions'])}")


if __name__ == "__main__":
    main()
