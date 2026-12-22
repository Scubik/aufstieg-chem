#!/usr/bin/env python3
"""
Builds compact static JSON index + 32 lazy shards from chemistry-by-design/cbyd
(CC-BY-4.0, https://github.com/chemistry-by-design/cbyd) for the SynArchive-style
viewer inside the "Тест" tab.

Uses canonical `reaction_smiles` (so `smiles-drawer` + ACS 1996 protecting-group
contraction work cleanly AND consecutive steps link via exact canonical match).
Uses `reaction_smiles_mapped`'s reagent section (middle `>...>`) to identify
which left-hand fragments are reagents/solvents vs true reactants when possible.

Usage:
  python web/scripts/prepare_cbyd_gh.py [path-to-cbyd-repo-data-routes]
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

NUM_SHARDS = 32
DEFAULT_SRC = Path(
    r"C:\Users\kusma\.gemini\antigravity\brain\35825abf-3ed8-46de-b65c-8cdd4c18475f\scratch\cbyd_gh\cbyd-main\data\routes"
)

ATOM_MAP_RE = re.compile(r":\d+(?=\])")


def fnv1a_shard(route_id: str) -> int:
    h = 2166136261
    for b in route_id.encode("utf-8"):
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h % NUM_SHARDS


def approx_heavy_atoms(smi: str) -> int:
    """Fast heuristic heavy-atom count for sorting main substrate/product first."""
    s = re.sub(r"\[[^\]]*\]", "X", smi)
    return len(re.findall(r"(?:Cl|Br|[BCNOPSFIbcnopsX])", s))


def split_fragments(smiles_part: str) -> list[str]:
    return [f.strip() for f in smiles_part.split(".") if f.strip()]


def pick_pairs(names: list[str] | None, smis: list[str] | None) -> list[list[str]]:
    out: list[list[str]] = []
    if not names:
        return out
    smis = smis or []
    for i, nm in enumerate(names):
        n = (nm or "").strip()
        if not n:
            continue
        sm = (smis[i] if i < len(smis) else "") or ""
        sm = sm.strip()
        if sm:
            out.append([n, sm])
        else:
            out.append([n])
    return out


def extract_step_molecules(st: dict, cond: dict) -> tuple[list[str], str]:
    """
    Extract canonical (reactants_list, main_product) from `reaction_smiles`.
    Also drops obvious solvent/salt/reagent fragments that are already listed
    in conditions (*_SMILES) — except always keeps at least the largest reactant.
    """
    raw = st.get("reaction_smiles") or ""
    if ">>" not in raw:
        return [], ""

    lhs, rhs = raw.split(">>", 1)
    r_frags = split_fragments(lhs)
    p_frags = split_fragments(rhs)

    # Deduplicate exact identical reactant fragments preserving order
    seen: set[str] = set()
    uniq_r: list[str] = []
    for f in r_frags:
        if f not in seen:
            seen.add(f)
            uniq_r.append(f)

    # Collect known solvent/catalyst/ligand/reagent single-fragment SMILES strings
    # Note: condition SMILES may have different kekulization/casing, so compare lowercase stripped
    cond_smis: set[str] = set()
    for field in ("SOLVENTS_SMILES", "CATALYSTS_SMILES", "LIGANDS_SMILES", "GENERAL_REAGENTS_SMILES"):
        for cs in (cond.get(field) or []):
            if not cs:
                continue
            for frag in split_fragments(str(cs)):
                cond_smis.add(frag)

    # Main product = largest fragment on RHS
    main_p = max(p_frags, key=approx_heavy_atoms) if p_frags else ""

    # Sort reactants with main (largest) substrate first
    uniq_r.sort(key=approx_heavy_atoms, reverse=True)

    # Determine how many true reactants exist via reaction_smiles_mapped's middle section
    mapped = st.get("reaction_smiles_mapped") or ""
    n_mapped_reagents = 0
    if mapped.count(">") >= 2:
        _ml, mm, _mr = mapped.split(">", 2)
        n_mapped_reagents = len(split_fragments(mm))

    # Keep main substrate + non-reagent co-reactants (max 3 fragments to stay SynArchive-clean)
    if uniq_r:
        main_r = uniq_r[0]
        kept = [main_r]
        for frag in uniq_r[1:]:
            if frag in cond_smis:
                continue
            # Also drop tiny inorganic counterions/water/solvents common in CbyD
            if frag in {"O", "[Na+]", "[K+]", "[Li+]", "[Cl-]", "[Br-]", "[I-]", "[H-]", "[OH-]", "[O-]", "Cl", "Br", "I"}:
                continue
            # If mapped says there are reagents, skip tiny (<5 heavy atom) fragments already accounted for
            if n_mapped_reagents > 0 and approx_heavy_atoms(frag) <= 4:
                continue
            kept.append(frag)
            if len(kept) >= 3:
                break
        uniq_r = kept

    return uniq_r, main_p


def clean_temp(vals: list[str] | None) -> list[str]:
    if not vals:
        return []
    return [str(v).strip() for v in vals if str(v).strip()]


def main() -> None:
    src_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC
    if not src_dir.is_dir():
        raise FileNotFoundError(f"Routes directory not found: {src_dir}")

    repo_root = Path(__file__).resolve().parents[2]
    out_dir = repo_root / "web" / "public" / "data" / "cbyd_gh"
    shards_dir = out_dir / "shards"
    shards_dir.mkdir(parents=True, exist_ok=True)
    for old in shards_dir.glob("*.json"):
        old.unlink()

    files = sorted(src_dir.glob("*.json"))
    print(f"Processing {len(files)} route files from {src_dir}...")

    index_items: list[dict] = []
    shards: list[dict[str, dict]] = [{} for _ in range(NUM_SHARDS)]
    total_steps = 0
    chained_steps = 0
    total_transitions = 0

    for fp in files:
        route_id = fp.stem
        data = json.loads(fp.read_text(encoding="utf-8"))
        bg = data.get("background") or {}
        syn = data.get("synthesis") or []

        steps_out: list[dict] = []
        last_prod = ""
        prev_p = None
        for st in syn:
            cond = st.get("conditions") or {}
            reactants, prod = extract_step_molecules(st, cond)
            if prev_p:
                total_transitions += 1
                if prev_p in reactants:
                    chained_steps += 1
                else:
                    # Also check unstripped raw LHS in case prev_p was a smaller coupling partner
                    raw = st.get("reaction_smiles") or ""
                    if ">>" in raw and prev_p in split_fragments(raw.split(">>", 1)[0]):
                        # Ensure prev_p is included so the snake stays connected!
                        reactants = [prev_p] + [r for r in reactants if r != prev_p]
                        chained_steps += 1
            if prod:
                last_prod = prod
                prev_p = prod
            else:
                prev_p = None

            step_obj: dict = {
                "k": st.get("reaction_id") or "",
                "r": reactants,
                "p": prod,
            }
            desc = (cond.get("raw_description") or "").strip()
            if desc:
                step_obj["desc"] = desc
            reag = pick_pairs(cond.get("GENERAL_REAGENTS"), cond.get("GENERAL_REAGENTS_SMILES"))
            if reag:
                step_obj["reag"] = reag
            cat = pick_pairs(cond.get("CATALYSTS"), cond.get("CATALYSTS_SMILES"))
            if cat:
                step_obj["cat"] = cat
            lig = pick_pairs(cond.get("LIGANDS"), cond.get("LIGANDS_SMILES"))
            if lig:
                step_obj["lig"] = lig
            solv = pick_pairs(cond.get("SOLVENTS"), cond.get("SOLVENTS_SMILES"))
            if solv:
                step_obj["solv"] = solv
            mod = [str(m).strip() for m in (cond.get("MODIFIERS") or []) if str(m).strip()]
            if mod:
                dedup_mod: list[str] = []
                seen_m: set[str] = set()
                for m in mod:
                    mk = re.sub(r"\s+", "", m.lower()).replace("å", "a")
                    if mk not in seen_m:
                        seen_m.add(mk)
                        dedup_mod.append(m)
                step_obj["mod"] = dedup_mod
            temp = clean_temp(cond.get("TEMPERATURE"))
            if temp:
                step_obj["temp"] = temp
            yld = [str(y).strip() for y in (cond.get("YIELD") or []) if str(y).strip()]
            if yld:
                step_obj["yld"] = yld

            steps_out.append(step_obj)

        total_steps += len(steps_out)
        sh = fnv1a_shard(route_id)

        name = (bg.get("name") or route_id).strip()
        author = (bg.get("author") or "").strip()
        year_raw = bg.get("year")
        try:
            year = int(str(year_raw).strip()) if year_raw not in (None, "") else None
        except ValueError:
            year = None
        drug = (bg.get("drug_name") or "").strip()
        manu = (bg.get("manufacturer") or "").strip()
        cit = (bg.get("citation") or "").strip()
        doi = (bg.get("doi") or "").strip()

        shards[sh][route_id] = {
            "bg": {
                "n": name,
                "a": author,
                "y": year,
                "d": drug,
                "m": manu,
                "c": cit,
                "doi": doi,
            },
            "steps": steps_out,
        }

        index_items.append(
            {
                "id": route_id,
                "n": name,
                "a": author,
                "y": year,
                "d": drug,
                "m": manu,
                "c": cit,
                "doi": doi,
                "s": len(steps_out),
                "t": last_prod,
                "sh": sh,
            }
        )

    index_items.sort(key=lambda x: (x["n"].lower(), -(x["y"] or 0)))

    index_path = out_dir / "index.json"
    index_payload = {
        "source": "chemistry-by-design/cbyd",
        "license": "CC-BY-4.0",
        "citation": "Williams et al., arXiv:2611.24996 (2026)",
        "shards": NUM_SHARDS,
        "count": len(index_items),
        "steps": total_steps,
        "items": index_items,
    }
    index_path.write_text(json.dumps(index_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    shard_total = 0
    for i, sd in enumerate(shards):
        sp = shards_dir / f"{i:02d}.json"
        txt = json.dumps(sd, ensure_ascii=False, separators=(",", ":"))
        sp.write_text(txt, encoding="utf-8")
        shard_total += sp.stat().st_size

    print(f"Done: {len(index_items)} routes, {total_steps} steps")
    print(f"Step chaining (exact canonical prev_p -> curr_r): {chained_steps}/{total_transitions} ({100*chained_steps/max(1,total_transitions):.1f}%)")
    print(f"index.json: {index_path.stat().st_size / 1024:.1f} KB")
    print(f"{NUM_SHARDS} shards total: {shard_total / (1024*1024):.2f} MB (avg {shard_total / NUM_SHARDS / 1024:.1f} KB/shard)")


if __name__ == "__main__":
    main()
