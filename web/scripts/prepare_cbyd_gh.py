"""Build the static CbyD catalog and reaction index.

Usage: uv run --with rdkit python scripts/prepare_cbyd_gh.py path/to/cbyd/data/routes
Source: https://github.com/chemistry-by-design/cbyd (CC BY 4.0).
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

from cbyd_reactions import DA, NAMES, classify
from rdkit import Chem, RDLogger

RDLogger.DisableLog("rdApp.*")
NUM_SHARDS = 32


def fnv1a_shard(route_id: str) -> int:
    h = 2166136261
    for b in route_id.encode("utf-8"):
        h ^= b
        h = (h * 16777619) & 0xFFFFFFFF
    return h % NUM_SHARDS


@lru_cache(maxsize=8192)
def canonical(smi):
    mol = Chem.MolFromSmiles(smi)
    return Chem.MolToSmiles(mol) if mol else smi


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


def parse_step(step, cond):
    # A dative bond -> is not a separator. The middle field is sometimes
    # nonempty even in the unmapped reaction.
    left, _, right = re.split(r"(?<!-)>", step["reaction_smiles_mapped"])
    lhs, rhs = Chem.MolFromSmiles(left), Chem.MolFromSmiles(right)
    raw = step["reaction_smiles"]
    raw_desc = cond.get("raw_description") or ""
    extra_parts = []
    raw_low = raw_desc.lower()
    for field in ("GENERAL_REAGENTS", "CATALYSTS", "LIGANDS", "SOLVENTS", "MODIFIERS"):
        for val in cond.get(field) or []:
            v = str(val or "").strip()
            if v and v.lower() not in raw_low:
                extra_parts.append(v)
    classify_text = f"{raw_desc}; {'; '.join(extra_parts)}" if extra_parts else raw_desc
    hits, explicit = classify(lhs, rhs, classify_text)
    products = re.split(r"(?<!-)>", raw)[-1].split(".")
    product = max(products, key=lambda s: (len(re.findall("C(?!l)|c", s)), len(s)))
    # Identify substrates by the number of mapped atoms they contribute.
    # Canonicalize condition SMILES as well (kekulized vs aromatic, atom order).
    conditions = {
        canonical(frag)
        for field, values in cond.items()
        if field.endswith("_SMILES")
        for smi in values or []
        if smi
        for frag in smi.split(".")
        if frag
    }
    candidates = {}
    if lhs:
        for mol in Chem.GetMolFrags(lhs, asMols=True, sanitizeFrags=False):
            atoms = list(mol.GetAtoms())
            mapped = sum(bool(a.GetAtomMapNum()) for a in atoms)
            for atom in atoms:
                atom.SetAtomMapNum(0)
            smi = canonical(Chem.MolToSmiles(mol))
            candidates[smi] = (mapped, len(atoms))
    if not candidates:
        for smi in re.split(r"(?<!-)>", raw)[0].split("."):
            candidates[canonical(smi)] = (0, len(smi))
    ordered = sorted(candidates, key=candidates.get, reverse=True)
    return ordered, conditions, canonical(product), hits, explicit


def target_step(steps):
    # Some files append the preparation of a coupling partner after the
    # synthesis. Rank terminal products by how many upstream steps they use.
    producers = {}
    for i, step in enumerate(steps):
        producers.setdefault(step["p"], []).append(i)
    parents = []
    for i, step in enumerate(steps):
        inputs = set()
        for r in step["r"]:
            matches = [j for j in producers.get(r, []) if j != i]
            if matches:
                inputs.add(max((j for j in matches if j < i), default=matches[0]))
        parents.append(inputs)
    leaves = set(range(len(steps))).difference(*parents)

    def score(i):
        visited, pending = {i}, list(parents[i])
        while pending:
            node = pending.pop()
            if node not in visited:
                visited.add(node)
                pending.extend(parents[node])
        return len(visited), i

    return max(leaves or range(len(steps)), key=score)


def clean_temp(vals: list[str] | None) -> list[str]:
    if not vals:
        return []
    return [str(v).strip() for v in vals if str(v).strip()]


def prepare(fp):
    route_id = fp.stem
    data = json.loads(fp.read_text(encoding="utf-8"))
    bg = data.get("background") or {}
    syn = data.get("synthesis") or []

    steps_out: list[dict] = []
    reactions = {}
    parsed = [parse_step(st, st.get("conditions") or {}) for st in syn]
    products = {p for _, _, p, _, _ in parsed}
    for number, (st, (ordered, cond_smis, prod, hits, explicit)) in enumerate(zip(syn, parsed), 1):
        cond = st.get("conditions") or {}
        # Mapping in the propynal cascade assigns an alkyne carbon to the
        # organocatalyst. Keep the original RXN string and cite the review
        # alongside this curated annotation (Figure 10A).
        cascade = st.get("reaction_id") == "Strychnine_2011_MacMillan_4"
        if cascade:
            hits.add(DA)
        for name in sorted(hits):
            reactions.setdefault(name, []).append(number)
        reactants = [s for s in ordered if s in products or (s not in cond_smis and re.search("C(?!l)|c", s))]
        reactants = reactants or ordered[:1]
        step_obj: dict = {
            "k": st.get("reaction_id") or "",
            "smiles": st["reaction_smiles"],
            "r": reactants,
            "p": prod,
        }
        if explicit:
            step_obj["explicit"] = sorted(explicit)
        desc = (cond.get("raw_description") or "").strip()
        if desc:
            step_obj["desc"] = desc
        reag = pick_pairs(cond.get("GENERAL_REAGENTS"), cond.get("GENERAL_REAGENTS_SMILES"))
        if reag:
            step_obj["reag"] = reag
        cat = pick_pairs(cond.get("CATALYSTS"), cond.get("CATALYSTS_SMILES"))
        if cat:
            step_obj["cat"] = cat
        if cascade:
            step_obj["reviewed"] = {DA: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7596902/"}
            catalyst = "CN1C(=O)[C@H](Cc2ccc3ccccc3c2)N[C@@H]1C(C)(C)C"
            if catalyst in reactants:
                reactants.remove(catalyst)
                step_obj.setdefault("cat", []).append(["кат. Макмиллана", catalyst])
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

    target = target_step(steps_out)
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

    entry = {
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

    item = {
        "id": route_id,
        **entry["bg"],
        "s": len(steps_out),
        "t": steps_out[target]["p"],
        "target": target + 1,
        "sh": sh,
        "rx": reactions,
    }
    return item, entry


def main():
    src_dir = Path(sys.argv[1])
    out_dir = Path(__file__).resolve().parents[1] / "public" / "data" / "cbyd_gh"
    shards_dir = out_dir / "shards"
    shards_dir.mkdir(parents=True, exist_ok=True)
    files = sorted(src_dir.glob("*.json"))
    if not files:
        raise ValueError(f"No route files in {src_dir}")
    stats = json.loads((out_dir.parent / "vsosh_organic_stats.json").read_text(encoding="utf-8"))
    counts = Counter(s["reaction"] for s in stats["steps"])
    tasks = {n: {s["taskKey"] for s in stats["steps"] if s["reaction"] == n} for n in counts}
    ranking = [n for n in sorted(counts, key=lambda n: (-counts[n], -len(tasks[n])))[:75] if n != "Williamson Ether Synthesis"]
    if not set(ranking) <= set(NAMES):
        raise ValueError(f"Update rules for the current top 75: {ranking}")

    shards = [{} for _ in range(NUM_SHARDS)]
    index_items = []
    with Pool(6) as pool:
        for item, entry in pool.imap(prepare, files, chunksize=8):
            index_items.append(item)
            shards[item["sh"]][item["id"]] = entry
    total_steps = sum(i["s"] for i in index_items)
    for name in NAMES:
        hits = [len(i["rx"][name]) for i in index_items if name in i["rx"]]
        print(name, len(hits), "routes,", sum(hits), "steps")
    print(sum(i["s"] != i["target"] for i in index_items), "non-final targets")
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
    print(f"index.json: {index_path.stat().st_size / 1024:.1f} KB")
    print(
        f"{NUM_SHARDS} shards total: {shard_total / (1024 * 1024):.2f} MB (avg {shard_total / NUM_SHARDS / 1024:.1f} KB/shard)"
    )


if __name__ == "__main__":
    main()
