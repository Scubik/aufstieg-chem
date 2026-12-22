"""Step-local candidates for the 45 most frequent reactions in vsosh_organic_stats.

The input is CbyD's atom-mapped reaction, including the unmapped leaving groups.
Map numbers are local to each step. Never infer a reaction from the final target,
a reagent in another step or a single substructure of the product.
"""

import re

DA = "Diels-Alder Reaction"
GR = "Grignard Reaction"
AL = "Aldol Condensation"
WI = "Wittig Reaction"
WE = "Williamson Ether Synthesis"
MI = "Michael Addition"
FI = "Fischer Esterification"
LI = "Lindlar Hydrogenation"
SO = "Sonogashira Coupling"
BR = "Brown Hydroboration"
SW = "Swern Oxidation"
FC = "Friedel-Crafts Alkylation"
OZ = "Ozonolysis"
PR = "Prilezhaev Reaction"
HW = "Horner-Wadsworth-Emmons Reaction"

# Unambiguous names in the curator's description take precedence over a bad
# atom mapping. In particular Fischer indolization and Brown allylation differ.
NAMES = {
    DA: r"diels\W*alder|\bimda\b",
    GR: r"grignard\W*(?:reaction|addition)",
    AL: r"aldol\W*condensation",
    WI: r"(?<!aza-)\bwittig\b(?!\W*(?:rearrangement|still|horner))",
    WE: r"williamson",
    MI: r"\bmichael\b",
    FI: r"fischer\W*(?:speier|ester)",
    LI: r"lindlar",
    SO: r"son[oa]gashira",
    BR: r"brown\W*hydrobor",
    SW: r"swern",
    FC: r"friedel\W*crafts\W*alkyl",
    OZ: r"ozonolysis",
    PR: r"prile[zj]",
    HW: r"horner\W*(?:wadsworth|emmons)|\bhwe\b|wittig\W*horner",
}


DM = "Dess-Martin Oxidation"
FA = "Friedel-Crafts Acylation"
AP = "Appel Reaction"
DI = "Dieckmann Condensation"
JO = "Jones Oxidation"
MA = "Malaprade Reaction"
CL = "Claisen Condensation"
VH = "Vilsmeier-Haack Formylation"
SU = "Suzuki-Miyaura Coupling"
MT = "Mitsunobu Reaction"
RI = "Riley Oxidation"
BI = "Birch Reduction"
HA = "Haloform Reaction"
PC = "Corey-Suggs Oxidation"
WA = "Wacker Tsuji Oxidation"
CF = "Corey-Fuchs Reaction"
FV = "Favorskii Reaction"
HV = "Hell-Volhard-Zelinsky Reaction"
KN = "Knoevenagel Condensation"
SA = "Sandmeyer Reaction"
BU = "Buchwald-Hartwig Coupling"
MC = "McMurry Coupling"
HO = "Hofmann Rearrangement"
LU = "Luche Reduction"
TO = "Tollens Oxidation"
MN = "Mannich Reaction"
CO = "Collins Oxidation"
HE = "Mizoroki-Heck Reaction"
WK = "Wolff-Kishner Reduction"
HK = "Hock Rearrangement"

NAMES.update(
    {
        DM: r"dess\W*martin",
        FA: r"friedel\W*crafts\W*acyl",
        AP: r"\bappel\b",
        DI: r"dieckmann",
        JO: r"\bjones\b",
        MA: r"malaprade",
        CL: r"(?<!johnson-)\bclaisen\W*condensation",
        VH: r"vilsmeier\W*(?:haack\W*)?formyl",
        SU: r"\bsuzuki\b",
        MT: r"mitsunobu",
        RI: r"riley\W*ox",
        BI: r"birch\W*reduc",
        HA: r"(?:haloform|iodoform)\W*reaction",
        PC: r"corey\W*suggs",
        WA: r"\bwacker\b",
        CF: r"corey\W*fuchs",
        FV: r"favorsk\w*\W*(?:reppe|ethynyl)",
        HV: r"hell\W*volhard|\bhvz\b",
        KN: r"knoevenagel",
        SA: r"sandmeyer",
        BU: r"buchwald\W*hartwig",
        MC: r"mcmurry",
        HO: r"hoff?mann\W*rearr",
        LU: r"\bluche\b",
        TO: r"tollens",
        MN: r"\bmannich\b",
        CO: r"collins\W*ox",
        HE: r"\bheck\b",
        WK: r"wolff?\W*kishner|huang\W*minlon",
        HK: r"hock\W*(?:rearr|cleavage)",
    }
)


def additional(a, b, t, common, new, lost_pi, found):
    def has(pattern):
        return re.search(pattern, t) is not None

    def sp2(g, i):
        return i in g.arom or bool(g.near(i, "C", 2))

    def halide(i):
        return any(a.near(i, x) for x in ("Br", "Cl", "I"))

    def electrophile(i):
        return sp2(a, i) and (halide(i) or any(a.near(o, "S") for o in a.near(i, "O")))

    def acid(g, i):
        return g.carbonyl(i) and bool(g.near(i, "O"))

    def ketone(g, i):
        return g.carbonyl(i) and g.h[i] + len(g.near(i, "C")) == 2

    pd = has(r"pd|palladium")
    phosphine = has(r"pph3|ph3p|p\(ph\)3|triphenylphosphine|pbu3|bu3p")
    for i in common:
        if a.el[i] != "C":
            continue
        if a.alcohol(i) and not a.carbonyl(i) and b.carbonyl(i):
            if has(r"dess|(?:^|[;,)])dmp(?:[;(,]|$)|periodinane"):
                found.add(DM)
            if has(r"pcc|pyridiniumchlorochromate"):
                found.add(PC)
            if has(r"jones|(?:cro3|cr2o7).*h2so4|h2so4.*(?:cro3|cr2o7)|cro3.*acetone"):
                found.add(JO)
            elif has(r"cro3") and has(r"py(?:ridine)?") and not has("pcc"):
                found.add(CO)
        if b.carbonyl(i) and has(r"naio4|kio4|h5?io[46]|periodate|periodicacid") and a.alcohol(i):
            if any(a.alcohol(j) and (j not in common or not b.bond(i, j)) for j in a.near(i, "C")):
                found.add(MA)
        if (
            (b.alcohol(i) or b.carbonyl(i))
            and not a.alcohol(i)
            and not a.carbonyl(i)
            and has("seo2|seleniumdioxide")
        ):
            if any(sp2(a, c) or a.carbonyl(c) for c in a.near(i, "C")):
                found.add(RI)
        if (
            ketone(a, i)
            and b.alcohol(i)
            and not b.carbonyl(i)
            and has("cecl3|cerium")
            and has("nabh4|borohydride")
        ):
            found.add(LU)
        if ketone(a, i) and a.h[i] and acid(b, i) and has("ag2o|agno3|ag\\(nh3\\)2") and has("nh3|nh4oh|ammonia"):
            found.add(TO)
        if (
            ketone(a, i)
            and not b.carbonyl(i)
            and b.h[i] >= 2
            and has("n2h4|hydrazine|nh2nh2")
            and has("koh|naoh|buok|naome|glycol")
        ):
            found.add(WK)
        if (
            acid(b, i)
            and ketone(a, i)
            and has("nao[bc]l|naobr|kocl|hypochlor|i2|br2")
            and any(a.h[j] == 3 and not b.bond(i, j) for j in a.near(i, "C"))
        ):
            found.add(HA)
        if (
            acid(a, i)
            and acid(b, i)
            and a.alcohol(i)
            and has(r"(?<![a-z0-9])(?:br2|cl2)\b")
            and any(
                (b.near(c, "Br") or b.near(c, "Cl"))
                and not halide(c)
                and a.h[c] > b.h[c]
                and all(x == 1 for x in a.adj[c].values())
                for c in a.near(i, "C") & b.near(i, "C")
            )
        ):
            found.add(HV)
        if a.alcohol(i) and not b.alcohol(i):
            if (
                phosphine
                and has("cbr4|ccl4|i2|br2|nbs|ncs|n[bci]s")
                and any(b.near(i, x) - a.near(i, x) for x in ("Cl", "Br", "I"))
            ):
                found.add(AP)
            if (
                phosphine
                and has("diad|dead|addp|dbad|azodicarb")
                and any(b.near(i, x) - a.near(i, x) for x in ("N", "O", "S"))
            ):
                found.add(MT)
        if (
            i in a.arom
            and a.near(i, "N")
            and has(r"nano2|nitrite|buono|amylono|bfn?4")
            and not b.near(i, "N")
            and (
                b.near(i, "Cl")
                or b.near(i, "Br")
                or b.near(i, "I")
                or any(b.near(c, "N", 3) for c in b.near(i, "C"))
            )
        ):
            found.add(SA)
        if i in a.arom and b.alcohol(i) and not a.alcohol(i) and has("h2so4|tfa|tsoh|hcl|bf3"):
            if any(not b.bond(i, j) and any(a.near(o, "O") for o in a.near(j, "O")) for j in a.near(i, "C")):
                found.add(HK)
        if (
            ketone(a, i)
            and a.h[i]
            and has("cbr4")
            and phosphine
            and any(len(b.near(j, "Br")) == 2 for j in b.near(i, "C", 2))
        ):
            found.add(CF)
        if ketone(a, i) and a.h[i] and has("cbr4") and phosphine and b.near(i, "C", 3):
            found.add(CF)
    if len(a.arom) - len(b.arom) >= 5 and has(r"(?:^|[;,(])(?:na|li|k)(?:;|,|\()") and has("nh3|ammonia"):
        found.add(BI)
    for i, j in lost_pi:
        if (
            a.bond(i, j) == 2
            and b.bond(i, j) == 1
            and pd
            and has("cucl|o2|benzoquinone|bq|peroxide|tbhp")
            and (b.carbonyl(i) or b.carbonyl(j))
        ):
            found.add(WA)
    for pair in new:
        for i, j in (pair, pair[::-1]):
            if b.el[i] != "C":
                continue
            if b.el[j] == "N":
                if electrophile(i) and pd and a.h[j]:
                    found.add(BU)
                if (
                    a.h[j] == 2
                    and any(a.carbonyl(c) and a.bond(c, j) for c in a.near(i, "C"))
                    and has("pida|ph[i]?(?:i\\(oac\\)2|i\\(oco|i\\(tfa)|br2|nabr[o]|naocl|pifa|pb\\(oac\\)4")
                ):
                    found.add(HO)
            if b.el[j] != "C":
                continue
            if electrophile(i) and pd:
                if a.near(j, "B"):
                    found.add(SU)
                elif (
                    a.near(j, "C", 2)
                    and (b.near(j, "C", 2) or any(b.near(c, "C", 2) for c in a.near(j, "C", 2)))
                    and not any(a.near(j, x) for x in ("Sn", "Zn", "Si", "Mg"))
                ):
                    found.add(HE)
            if i in a.arom and a.h[i] and b.carbonyl(j):
                if b.h[j] and has("dmf") and has("pocl3|oxalyl|cocl|pcl5"):
                    found.add(VH)
                elif (
                    not b.h[j]
                    and has("alcl3|sncl4|ticl4|bf3|fecl3|ppa|polyphosphoric")
                    and (a.near(j, "Cl") or a.near(j, "O"))
                ):
                    found.add(FA)
            if b.bond(i, j) == 2:
                if (
                    ketone(a, i)
                    and ketone(a, j)
                    and has("ticl|ti\\(oi|titanium|ti[(/]")
                    and has("zn|zinc|lih|lialh|mg|graphite|k\\b")
                ):
                    found.add(MC)
                if (
                    ketone(a, i)
                    and a.h[j] >= 2
                    and sum(a.carbonyl(c) or bool(a.near(c, "N", 3)) for c in a.near(j, "C")) >= 2
                ):
                    found.add(KN)
            if (
                ketone(a, i)
                and b.alcohol(i)
                and a.near(j, "C", 3)
                and b.near(j, "C", 3)
                and (a.h[j] or a.near(j, "Li") or a.near(j, "Na"))
                and not has("carreira|znotf|zn\\(otf|et2zn|znme|znbr")
            ):
                found.add(FV)
            if b.bond(i, j) != 1:
                continue
            if (
                acid(a, i)
                and ketone(b, i)
                and a.h[j]
                and any(a.carbonyl(c) and b.carbonyl(c) for c in a.near(j, "C"))
                and any(a.near(o, "C") - {i} for o in a.near(i, "O"))
            ):
                found.add(DI if (i, j) in b.ring_edges else CL)
            if (
                b.near(i, "N")
                and (a.carbonyl(i) or a.near(i, "N", 2) or has("mannich|ch2o|formaldehyde|eschenmoser"))
                and any(a.carbonyl(c) and b.carbonyl(c) for c in a.near(j, "C"))
            ):
                found.add(MN)
    if KN in found:
        found.discard(AL)
    if CF in found:
        found.discard(WI)
    if SU in found:
        found.discard(HE)
    if MT in found:
        found.discard(WE)


class Graph:
    def __init__(self, mol):
        ids = [a.GetAtomMapNum() or -a.GetIdx() - 1 for a in mol.GetAtoms()]
        self.el = {k: a.GetSymbol() for k, a in zip(ids, mol.GetAtoms())}
        self.arom = {k for k, a in zip(ids, mol.GetAtoms()) if a.GetIsAromatic()}
        self.h = {k: a.GetTotalNumHs() for k, a in zip(ids, mol.GetAtoms())}
        self.adj = {k: {} for k in ids}
        for b in mol.GetBonds():
            i, j = ids[b.GetBeginAtomIdx()], ids[b.GetEndAtomIdx()]
            self.adj[i][j] = self.adj[j][i] = b.GetBondTypeAsDouble()
        self.ring_edges = {
            (ids[u], ids[v])
            for bond in mol.GetBonds()
            if bond.IsInRing()
            for u, v in [
                (bond.GetBeginAtomIdx(), bond.GetEndAtomIdx()),
                (bond.GetEndAtomIdx(), bond.GetBeginAtomIdx()),
            ]
        }
        self.sixes = [tuple(ids[i] for i in ring) for ring in mol.GetRingInfo().AtomRings() if len(ring) == 6]

    def bond(self, i, j):
        return self.adj.get(i, {}).get(j, 0)

    def near(self, i, element, order=1):
        return {j for j, b in self.adj.get(i, {}).items() if b == order and self.el[j] == element}

    def carbonyl(self, i):
        return self.el.get(i) == "C" and bool(self.near(i, "O", 2))

    def alcohol(self, i):
        return any(self.h[o] for o in self.near(i, "O"))


def cycloaddition(a, b):
    # Consecutive diene/dienophile atoms in either direction around the new ring.
    for ring in b.sixes:
        if min(ring) <= 0:
            continue
        for offset in range(6):
            i, j, k, l, m, n = ring[offset:] + ring[:offset]
            if a.bond(i, n) or a.bond(l, m):
                continue
            # A symmetric diene can be mapped one position off (e.g. Corey
            # 2006, Oseltamivir). Require the complete 4 + 2 bond pattern
            # before allowing the remaining double bond to shift in the ring.
            if (
                a.bond(i, j) == a.bond(k, l) == a.bond(m, n) == 2
                and a.bond(j, k) == 1
                and b.bond(i, n) == b.bond(l, m) == b.bond(m, n) == 1
                and sorted([b.bond(i, j), b.bond(j, k), b.bond(k, l)]) == [1, 1, 2]
            ):
                return True
            if b.bond(j, k) != 2:
                continue
            if (
                a.bond(i, j) in (1.5, 2)
                and a.bond(k, l) in (1.5, 2)
                and a.bond(j, k) in (1, 1.5)
                and a.bond(m, n) in (2, 3)
                and b.bond(i, j) == b.bond(k, l) == b.bond(i, n) == b.bond(l, m) == 1
                and a.bond(m, n) == b.bond(m, n) + 1
            ):
                return True
    return False


def classify(lhs, rhs, description):
    text = description.lower().replace("−", "-").replace("–", "-")
    explicit = {name for name, pat in NAMES.items() if re.search(pat, text)}
    if "retro" in text:
        explicit.difference_update((DA, MI, AL))
    if HW in explicit:
        explicit.discard(WI)
    found = set(explicit)
    if lhs is None or rhs is None:
        return found, explicit
    a, b = Graph(lhs), Graph(rhs)
    t = re.sub(r"\s+", "", text)
    common = {i for i in b.el if i > 0 and b.el[i] == a.el.get(i)}
    new = [(i, j) for i in common for j in b.adj[i] if j in common and j > i and not a.bond(i, j)]
    lost_pi = [
        (i, j)
        for i in common
        if a.el[i] == "C"
        for j, order in a.adj[i].items()
        if order in (2, 3) and a.el[j] == "C" and j > i and j in common and b.bond(i, j) < order
    ]
    if len(new) >= 2 and cycloaddition(a, b):
        found.add(DA)

    if (
        ("dmso" in t or "dimethylsulfoxide" in t)
        and re.search(r"oxalylchloride|\(cocl\)2|clcococl|c2o2cl2|\(clco\)2|tfaa", t)
        and any(a.el[i] == "C" and a.h[i] and a.alcohol(i) and b.carbonyl(i) for i in common)
    ):
        found.add(SW)

    if re.search(r"\bo3\b|\bozone\b", text) and any(
        a.el[i] == "C"
        and a.el[j] == "C"
        and order in (2, 3)
        and (j not in common or not b.bond(i, j))
        and (b.carbonyl(i) or b.alcohol(i))
        for i in common
        for j, order in a.adj[i].items()
    ):
        found.add(OZ)

    for i, j in lost_pi:
        if (
            a.bond(i, j) == 3
            and b.bond(i, j) == 2
            and re.search(r"pd/?(?:caco3|baso4)", t)
            and re.search("quinoline|pb|lindlar", t)
        ):
            found.add(LI)
        if a.bond(i, j) != 2 or b.bond(i, j) != 1:
            continue
        if b.near(i, "O") & b.near(j, "O") and re.search(
            r"cpba|peracetic|perbenzoic|peroxy|co3h|coooh|acooh|mcpb[a]?|m-cpba", t
        ):
            found.add(PR)
        if (
            re.search(r"(?<!na)bh3(?!cn)|b2h6|9-?bbn|sia2bh|thexylborane|ipc2bh|borane|bhcat|hbpin", t)
            and re.search(r"h2o2|peroxide|nabo3|naobo3|perborate|me3no", t)
            and any(b.alcohol(c) and not a.alcohol(c) for c in (i, j))
        ):
            found.add(BR)

    for edge in new:
        for i, j in (edge, edge[::-1]):
            if b.el[i] != "C":
                continue
            order = b.bond(i, j)
            if b.el[j] == "O" and order == 1:
                if b.carbonyl(i) and a.carbonyl(i):
                    continue
                # A phenolate or alkoxide attacks an sp3 C-X / C-OSO2R.
                leaving = any(a.near(i, x) for x in ("Br", "Cl", "I")) or any(
                    a.near(o, "S") for o in a.near(i, "O")
                )
                if (
                    leaving
                    and i not in b.arom
                    and a.h[i]
                    and not a.carbonyl(i)
                    and len(b.near(j, "C")) == 2
                    and not any(b.carbonyl(c) for c in b.near(j, "C"))
                    and a.near(j, "C")
                    and len(a.adj[j]) == 1
                    and re.search(
                        r"nah|koh|naoh|k2co3|cs2co3|na2co3|bu[ln]i|kh\b|hm[dt]s|ag2o|naome|naoet|t-?buok|kotu?bu|proton.sponge|et3n|dipea|dbu",
                        t,
                    )
                ):
                    found.add(WE)
            if b.el[j] != "C":
                continue
            if order == 2 and a.carbonyl(i) and not b.carbonyl(i):
                phosphorus = a.near(j, "P") | a.near(j, "P", 2)
                if (
                    HW in found
                    or any(len(a.near(p, "O")) >= 2 and a.near(p, "O", 2) for p in phosphorus)
                    or re.search(r"phosphonate|\((?:me|et|ipr)o\)2p|po\(o(?:me|et)\)2|still.gennari", t)
                ):
                    found.add(HW)
                elif any(len(a.near(p, "C")) >= 3 for p in phosphorus) or re.search(
                    r"ph3p=|pph3(?:br|cl|i|\+)|ph3p\+|phosphoranylidene|phosphoniumylide", t
                ):
                    found.add(WI)
                elif (
                    (
                        any(
                            a.carbonyl(c) and b.carbonyl(c) and a.h[c] + len(a.near(c, "C")) == 2
                            for c in a.near(j, "C")
                        )
                        and not phosphorus
                        and not re.search(r"phospho|ph3p|pph3|julia|so2ph|tmsch|peterson", t)
                    )
                    and a.h[j] >= 2
                    and len(a.near(j, "C")) <= 2
                    and a.h[i] + len(a.near(i, "C")) == 2
                ):
                    found.add(AL)
            if order != 1:
                continue
            if (
                a.carbonyl(i)
                and b.alcohol(i)
                and (a.near(j, "Mg") or re.search(r"mg(?:br|cl|i)\b|grignard", t))
                and not re.search(r"cu[i(]|cucl|cubr|cu\(cn\)", t)
            ):
                found.add(GR)
            if (
                a.near(i, "C", 3)
                and b.near(i, "C", 3)
                and a.h[i]
                and (j in a.arom or a.near(j, "C", 2))
                and re.search(r"pd|palladium", t)
                and any(a.near(j, x) for x in ("I", "Br", "Cl", "O"))
            ):
                found.add(SO)
            # Conjugate addition at the beta carbon of an enone/enoate.
            if (
                a.h[j]
                and any(
                    b.bond(i, alpha) == 1 and any(a.carbonyl(c) and b.carbonyl(c) for c in a.near(alpha, "C"))
                    for alpha in a.near(i, "C", 2)
                )
                and (
                    any(a.carbonyl(c) or a.near(c, "N", 3) for c in a.near(j, "C"))
                    or (a.near(j, "N") and "nitro" in t)
                )
            ):
                found.add(MI)
            if (
                i in a.arom
                and i in b.arom
                and a.h[i]
                and j not in b.arom
                and all(v == 1 for v in b.adj[j].values())
                and (any(a.near(j, x) for x in ("Br", "Cl", "O")) or a.near(j, "C", 2))
                and re.search(r"alcl3|bf3|sncl4|ticl4|fecl3|h2so4|tfoh|cf3so3h|zncl2", t)
            ):
                found.add(FC)

    # Esterification may map either acid or alcohol O to the ester O.
    if re.search(r"h2so4|(?<![a-z])hcl(?![a-z0-9])|tsoh|sulfuricacid|p-tsa|ptsa|h\+", text) and not re.search(
        r"socl2|cocl|edc|dcc|diazo|ch2n2|chn2", t
    ):
        for i in common:
            if not (a.carbonyl(i) and a.alcohol(i) and b.carbonyl(i)):
                continue
            for o in b.near(i, "O"):
                for c in b.near(o, "C") - {i}:
                    if b.carbonyl(c) or (a.bond(o, c) and a.bond(i, o)):
                        continue
                    if a.alcohol(c) or re.search(r"meoh|etoh|proh|buoh|methanol|ethanol|alcohol", t):
                        found.add(FI)

    # A cycloaddition may contain the same local motif as a conjugate addition.
    if DA in found and MI not in explicit:
        found.discard(MI)
    if {WI, HW} & found and AL not in explicit:
        found.discard(AL)
    additional(a, b, t, common, new, lost_pi, found)
    return found | explicit, explicit
