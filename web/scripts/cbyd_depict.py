"""Precompute compact monochrome SVG geometry, keeping the original SMILES intact.

Run after prepare_cbyd_gh.py. Requires rdkit (tested with 2026.09.3).
Coordinates are in screen pixels at zoom 1, with a nominal 18px bond.
Only SVG path coordinates and individual text glyphs go to the client.
"""

import json
import re
from collections import defaultdict
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from rdkit import Chem, RDLogger
from rdkit.Chem import rdAbbreviations, rdCoordGen, rdDepictor
from rdkit.Chem.Draw import rdMolDraw2D

RDLogger.DisableLog("rdApp.*")
DATA = Path(__file__).resolve().parents[1] / "public" / "data" / "cbyd_gh"
OUT = DATA / "drawings"

# Match the entire terminal group (RDKit adds degree and ring constraints).
# Both directions are specified so the attachment atom faces its bond.
ABBR = rdAbbreviations.ParseAbbreviations("""
OTBDPS *O[Si](C(C)(C)C)(c1ccccc1)c1ccccc1 OTBDPS TBDPSO
OTIPS *O[Si](C(C)C)(C(C)C)C(C)C OTIPS TIPSO
OTBS *O[Si](C)(C)C(C)(C)C OTBS TBSO
OTES *O[Si](CC)(CC)CC OTES TESO
OTMS *O[Si](C)(C)C OTMS TMSO
OPMB *OCc1ccc(OC)cc1 OPMB PMBO
OMOM *OCOC OMOM MOMO
OBn *OCc1ccccc1 OBn BnO
OBz *OC(=O)c1ccccc1 OBz BzO
OPiv *OC(=O)C(C)(C)C OPiv PivO
OAc *OC(=O)[CH3] OAc AcO
OTs *OS(=O)(=O)c1ccc(C)cc1 OTs TsO
OMs *OS(=O)(=O)C OMs MsO
OTf *OS(=O)(=O)C(F)(F)F OTf TfO
Boc *C(=O)OC(C)(C)C Boc Boc
Cbz *C(=O)OCc1ccccc1 Cbz Cbz
Ts *S(=O)(=O)c1ccc(C)cc1 Ts Ts
PMB *Cc1ccc(OC)cc1 PMB PMB
Bn *Cc1ccccc1 Bn Bn
CO2Et *C(=O)O[CH2][CH3] CO<sub>2</sub>Et EtO<sub>2</sub>C
CO2Me *C(=O)O[CH3] CO<sub>2</sub>Me MeO<sub>2</sub>C
CO2H *C(=O)[OH] CO<sub>2</sub>H HO<sub>2</sub>C
CHO *[CH]=O CHO OHC
NO2 *[N+](=O)[O-] NO<sub>2</sub> O<sub>2</sub>N
CF3 *C(F)(F)F CF<sub>3</sub> F<sub>3</sub>C
OEt *O[CH2][CH3] OEt EtO
OMe *O[CH3] OMe MeO
SMe *S[CH3] SMe MeS
""")

PATH = re.compile(r"<path ([^>]*?)d='([^']+)' style='([^']*)'")
GLYPH = re.compile(r"<text x='([^']+)' y='([^']+)' .*?font-size:(\d+)px.*?>(.*?)</text>")
SIZE = re.compile(r"viewBox='0 0 (\d+) (\d+)'")
PARAMS = rdCoordGen.CoordGenParams()
PARAMS.coordgenScaling = 50 / 1.5


def prepare(mol):
    # The default explicit stereochemical hydrogens sometimes land inside
    # another ring or directly on a bond. Keep the uncluttered ones and
    # let RDKit reassign wedge directions for the others.
    ready = rdMolDraw2D.PrepareMolForDrawing(mol)
    n = mol.GetNumAtoms()
    if ready.GetNumAtoms() <= n:
        return ready
    xy = ready.GetConformer().GetPositions()[:, :2]
    edges = np.array([(b.GetBeginAtomIdx(), b.GetEndAtomIdx()) for b in ready.GetBonds()])
    origin = xy[edges[:, 0]]
    vectors = xy[edges[:, 1]] - origin
    keep = []
    for i in range(n, len(xy)):
        parent = ready.GetAtomWithIdx(i).GetNeighbors()[0].GetIdx()
        u = ((xy[i] - origin) * vectors).sum(axis=1) / np.maximum((vectors**2).sum(axis=1), 1e-8)
        nearest = origin + u.clip(0, 1)[:, None] * vectors
        other = (edges != i).all(axis=1)
        if np.all(np.linalg.norm(nearest[other] - xy[i], axis=1) > 0.74):
            keep.append(parent)
    if len(keep) == ready.GetNumAtoms() - n:
        return ready
    partial = Chem.AddHs(mol, onlyOnAtoms=keep, addCoords=True) if keep else mol
    return rdMolDraw2D.PrepareMolForDrawing(partial, addChiralHs=False)


def depict(smiles):
    source = Chem.MolFromSmiles(smiles)
    if not source:
        return None
    mol = rdAbbreviations.CondenseMolAbbreviations(source, ABBR, 0.61)
    Chem.GetSymmSSSR(mol)
    # Try a second layout when text collides with another label or bond.
    options = []
    if mol.GetRingInfo().NumRings() >= 2 and mol.GetNumAtoms() <= 100:
        try:
            rdCoordGen.AddCoords(mol, PARAMS)
            distances = Chem.Get3DDistanceMatrix(mol)[np.triu_indices(mol.GetNumAtoms(), k=1)]
            if np.all(distances > 0.48):
                options.append(prepare(mol))
        except (RuntimeError, ValueError):
            pass
    if options:
        best = draw_molecule(options[0])
        score = crowding(best)
        if score == 0:
            return best
    else:
        best, score = None, float("inf")
    rdDepictor.Compute2DCoords(mol, useRingTemplates=True)
    rdDepictor.StraightenDepiction(mol)
    options.append(prepare(mol))
    for angle in (0, 90, 30, -30):
        for candidate in options[-1:] if angle == 0 else options:
            drawing = draw_molecule(candidate, angle)
            collisions = crowding(drawing)
            if collisions < score:
                best, score = drawing, collisions
            if score == 0:
                return best
    return best


def crowding(drawing):
    """Count collisions on the actual printed geometry, including abbreviations."""
    _, _, lines, _, labels = drawing
    if not labels or not lines:
        return 0
    glyphs = [(x + size * 0.29, y - size * 0.49) for x, y, size, _ in labels]
    score = 0
    for i, (x, y) in enumerate(glyphs):
        for j in range(i):
            if abs(x - glyphs[j][0]) < 4.3 and abs(y - glyphs[j][1]) < 6:
                score += 1
    coords = np.fromstring(lines.replace("M", " ").replace(",", " "), sep=" ")
    if coords.size % 4:
        return score
    coords = coords.reshape((-1, 4))
    delta = np.asarray(glyphs)[:, None, :] - coords[:, :2]
    vec = coords[:, 2:] - coords[:, :2]
    u = (delta * vec).sum(axis=2) / np.maximum((vec**2).sum(axis=1), 1e-8)
    gap = abs(delta - u.clip(0, 1)[:, :, None] * vec)
    return score + np.count_nonzero((gap[:, :, 0] < 3.65) & (gap[:, :, 1] < 4.6))


def draw_molecule(mol, rotation=0):
    draw = rdMolDraw2D.MolDraw2DSVG(-1, -1, -1, -1, True)
    opt = draw.drawOptions()
    opt.useBWAtomPalette()
    opt.prepareMolsBeforeDrawing = False
    opt.rotate = rotation
    opt.scalingFactor = 12.35
    opt.fixedFontSize = 12
    opt.multipleBondOffset = 0.17
    opt.bondLineWidth = 1.4
    opt.additionalAtomLabelPadding = 0.08
    opt.padding = 0.045
    opt.flagCloseContactsDist = -1
    draw.DrawMolecule(mol)
    draw.FinishDrawing()
    svg = draw.GetDrawingText()
    w, h = map(int, SIZE.search(svg).groups())
    strokes, solids = [], []
    for attrs, path, style in PATH.findall(svg):
        # The renderer joins endpoints with round caps, so the extra short
        # corner touch-up paths from MolDraw2D would be redundant.
        if not attrs and "fill:none" in style:
            continue
        path = path.replace("M ", "M").replace(" L ", " ").replace(" Z", "Z").replace(".0,", ",")
        (strokes if "fill:none" in style else solids).append(path)
    labels = [[float(x), float(y), int(size), char] for x, y, size, char in GLYPH.findall(svg)]
    return [w, h, "".join(strokes), "".join(solids), labels]


def write(name, drawings):
    (OUT / f"{name}.json").write_text(
        json.dumps(drawings, ensure_ascii=False, separators=(",", ":")), encoding="utf8"
    )


def main():
    OUT.mkdir(exist_ok=True)
    by_shard = defaultdict(set)
    conditions = set()
    for fp in sorted((DATA / "shards").glob("*.json")):
        for route in json.loads(fp.read_text(encoding="utf8")).values():
            for step in route["steps"]:
                by_shard[fp.stem].update([step["p"], *step["r"]])
                for key in ("reag", "cat", "lig", "solv"):
                    conditions.update(pair[1] for pair in step.get(key, []) if len(pair) == 2)
    molecules = set.union(*by_shard.values())
    unique = sorted(molecules | conditions)
    print(f"Drawing {len(unique)} unique structures", flush=True)
    with Pool(6) as pool:
        art = dict(zip(unique, pool.imap(depict, unique, chunksize=48)))
    missing = {s for s, d in art.items() if not d}
    if missing & molecules:
        raise ValueError(f"Undrawn intermediates: {missing & molecules}")
    print(f"{len(missing)} unparseable condition SMILES")
    for key, group in by_shard.items():
        write(key, {s: art[s] for s in sorted(group)})
    index = json.loads((DATA / "index.json").read_text(encoding="utf8"))
    write("targets", {s: art[s] for s in sorted({i["t"] for i in index["items"]})})
    write("conditions", {s: art[s] for s in sorted(conditions - missing)})


if __name__ == "__main__":
    main()
