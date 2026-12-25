"""Step-local candidates for the top 75 and easiest reactions in vsosh_organic_stats.

The input is CbyD's atom-mapped reaction, including the unmapped leaving groups.
Map numbers are local to each step. Never infer a reaction from the final target,
a reagent in another step or a single substructure of the product.
"""

import re
from cbyd_advanced import ADV_NAMES, advanced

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
    AL: r"\baldol\b(?!\W*(?:cleavage|fragmentation|reversal))",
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
    HW: r"horner\W*(?:wadswor?th|emmons)|wadsworth\W*horner\W*emmons|still\W*gennari\W*(?:olefination|reaction)|\bhwe\b|wittig\W*horner",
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


SS = "Simmons-Smith Reaction"
CR = "Claisen Rearrangement"
UP = "Upjohn Dihydroxylation"
CH = "Corey-House Synthesis"
PK = "Pauson-Khand Reaction"
DK = "Dakin Oxidation"
PI = "[NEW] Pinner Pyrimidine Synthesis"
SB = "Schotten-Baumann Reaction"
CU = "Curtius Rearrangement"
ST = "Strecker Synthesis"
WZ = "Wohl-Ziegler Reaction"
PN = "Paal-Knorr Pyrrole Synthesis"
PD = "Parikh-Doering Oxidation"
GL = "Glaser Coupling"
TT = "Tsuji-Trost Reaction"
EL = "Hofmann Elimination"
RA = "Retro-Diels-Alder Reaction"
NH = "Nozaki-Hiyama-Kishi Reaction"
FT = "Fleming-Tamao Oxidation"
RO = "Rosenmund Reduction"
FK = "Finkelstein Reaction"
HU = "Huisgen 1,3-Dipolar Cycloaddition"
PM = "Pfitzner-Moffatt Oxidation"
PA = "Pinacol Rearrangement"
SZ = "Schwartz Hydrozirconation"
TA = "Takai Olefination"
SL = "Stille Coupling"
FR = "Favorskii Rearrangement"
KU = "Kucherov Reaction"
BO = "[NEW] Bönnemann Cyclization"

NAMES.update(
    {
        SS: r"simmons?\W*smith",
        CR: r"claisen\W*rearr|(?:johnson|ireland|eschenmoser|heat)\W*claisen",
        UP: r"\bupjohn\b",
        CH: r"corey\W*(?:house|posner\W*whitesides\W*house)",
        PK: r"pauson\W*khand",
        DK: r"dakin\W*oxid",
        PI: r"pinner\W*pyrimidine",
        SB: r"schotten\W*baumann",
        CU: r"\bcurtius\b",
        ST: r"\bstrecker\b",
        WZ: r"wohl\W*ziegler",
        PN: r"paal\W*knorr\W*pyrrol",
        PD: r"parikh\W*d[oö]e?ring",
        GL: r"glaser\W*(?:coupling|reaction|hay)",
        TT: r"tsuji\W*trost|trost\W*tsuji",
        EL: r"hoff?mann\W*elim",
        RA: r"retro\W*(?:diels\W*alder|da\b)",
        NH: r"nozaki\W*hiyama|\bnhk\b",
        FT: r"fleming\W*tamao|tamao\W*fleming",
        RO: r"rosenmund\W*reduc",
        FK: r"finkelstein",
        HU: r"huisgen|1,3\W*dipolar\W*cycloadd|\bcuaac\b",
        PM: r"pfitzner\W*moffatt?|moffatt?\W*oxid",
        PA: r"pinacol\W*rearr",
        SZ: r"schwartz\W*hydrozircon",
        TA: r"takai\W*(?:olefin|reaction|utimoto)",
        SL: r"\bstille\b",
        FR: r"favorsk\w*\W*rearr",
        KU: r"kucherov",
        BO: r"b[oö]e?nnemann\W*(?:cycl|reaction)",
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
            if has(r"jones|(?:cro3|cr2o7).*h2so[24]|h2so[24].*(?:cro3|cr2o7)|cro3.*acetone"):
                found.add(JO)
            elif (
                has(r"cro3")
                and has(r"(?:^|[;,(\s/])py(?:r(?:idine)?)?(?:[;,)\s/]|$)|collins")
                and has(r"ch2cl2|dcm|methylenechloride|collins")
                and not has("pcc")
            ):
                found.add(CO)
        # One-pot Jones oxidation of primary TBS/silyl ethers to carboxylic acids
        if (
            not a.carbonyl(i)
            and b.carbonyl(i)
            and b.alcohol(i)
            and any(a.near(o, "Si") for o in a.near(i, "O"))
            and has(r"jones|(?:cro3|cr2o7).*h2so[24]|h2so[24].*(?:cro3|cr2o7)|cro3.*acetone")
        ):
            found.add(JO)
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
            and has(r"nabh4?|libh4|borohydride")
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
            and has(r"nao[bc]l|naobr|kocl|hypochlor|(?:i2|br2).*(?:naoh|koh|base)|(?:naoh|koh|base).*(?:i2|br2)")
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
            and has(r"nano2|nitrite|buono|amylono")
            and not b.near(i, "N")
            and (
                b.near(i, "Cl")
                or b.near(i, "Br")
                or b.near(i, "I")
                or any(b.near(c, "N", 3) for c in b.near(i, "C"))
            )
        ):
            found.add(SA)
        if i in a.arom and b.alcohol(i) and not a.alcohol(i) and has(r"h2so4|(?<![a-z])tfa(?![a-z0-9])|tsoh|(?<![a-z])hcl(?![a-z0-9])|bf3"):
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
            and has(r"cucl|(?<![a-z0-9])o2(?![a-z0-9])|benzoquinone|(?<![a-z])bq(?![a-z])|peroxide|tbhp")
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
                and (ketone(b, i) or (b.alcohol(i) and any(b.bond(i, k) == 2 and any(b.carbonyl(c) for c in b.near(k, "C")) for k in b.near(i, "C"))))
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
    if HE in found:
        found.discard(MI)


E21 = "Balz-Schiemann Reaction"
E30 = "Barton-McCombie Reaction"
E38 = "Bestmann-Ohira Reagent"
E52 = "Bouveault-Blanc Reduction"
E61 = "Burgess Dehydration"
E82 = "Clemmensen Reduction"
E93 = "Corey-Kim Oxidation"
E118 = "Diazotisation"
E134 = "Eschweiler-Clarke Reaction"
E159 = "Fukuyama Reduction"
E195 = "Hunsdiecker Reaction"
E219 = "Kolbe Nitrile Synthesis"
E233 = "Lawesson's Reagent"
E238 = "Ley-Griffith Oxidation"
E242 = "Lombardo Methylenation"
E252 = "Martin Dehydration"
E260 = "Miyaura Borylation"
E317 = "Pinnick-Lindgren Oxidation"
E331 = "Rieche Formylation"
E338 = "Rosenmund-von Braun Reaction"
E356 = "Seyferth-Gilbert Homologation"
E369 = "Staudinger Reduction"
E386 = "Tebbe Olefination"
E431 = "Étard Reaction"

NAMES.update(
    {
        E21: r"(?:balz\W*)?schiemann",
        E30: r"barton\W*mccombie",
        E38: r"bestmann?\W*ohira|ohira\W*bestmann?",
        E52: r"bouveault\W*blanc",
        E61: r"burgess\W*dehyd",
        E82: r"clemmensen",
        E93: r"corey\W*kim",
        E118: r"diazoti[sz]ation",
        E134: r"eschweiler\W*clarke?",
        E159: r"fukuyama\W*reduc",
        E195: r"hunsdiecker",
        E219: r"kolbe\W*nitrile",
        E233: r"lawesson\W*thion",
        E238: r"ley\W*griffith|griffith\W*ley|ley\W*oxid",
        E242: r"lombardo\W*(?:olefin|methylen)",
        E252: r"(?<!dess-)(?<!dess )martin\W*dehyd",
        E260: r"miyaura\W*bor[oy]l",
        E317: r"pinnick|lindgren\W*oxid",
        E331: r"rieche\W*formyl",
        E338: r"rosenmund\W*von\W*braun",
        E356: r"seyferth\W*gilbert",
        E369: r"staudinger\W*reduc",
        E386: r"tebbe\W*(?:petasis\W*)?(?:olefin|methylen)",
        E431: r"\b[ée]tard\b",
    }
)


def easy(a, b, t, common, new, found):
    def has(pattern):
        return re.search(pattern, t) is not None

    def halide(i):
        return any(a.near(i, x) for x in ("Br", "Cl", "I"))

    def sulfonate(i):
        return any(a.near(o, "S") for o in a.near(i, "O"))

    def diazo(i):
        return any(a.near(n, "N", 3) for n in a.near(i, "N"))

    nitrite = has(r"nano2|kno2|hno2|nitrite|buono|amylono|nobf4")
    for i in common:
        if a.el[i] != "C":
            continue
        if i in a.arom:
            if (
                b.near(i, "F")
                and not a.near(i, "F")
                and (diazo(i) or (nitrite and a.near(i, "N") and has("bf4|hbf|bf3")))
            ):
                found.add(E21)
            if nitrite and any(
                a.h[n] == 2 and (b.near(n, "N", 3) or b.near(n, "N", 2))
                for n in a.near(i, "N")
            ):
                found.add(E118)
        if a.alcohol(i) and a.h[i] and not a.carbonyl(i) and b.carbonyl(i):
            if has("tpap|perruthenate"):
                found.add(E238)
            if has("ncs|chlorosuccinimide") and has(
                r"me2s(?!o)|dms(?!o)|dimethylsulfide|\(ch3\)2s(?!o)"
            ):
                found.add(E93)
        if (
            a.alcohol(i)
            and not a.carbonyl(i)
            and not b.near(i, "O")
            and b.near(i, "C", 2) - a.near(i, "C", 2)
        ):
            if has("burgess"):
                found.add(E61)
            if has(
                r"martin.{0,6}sulfurane|martin.{0,6}sulphurane|ph2s\(oc"
            ) and not has("dess"):
                found.add(E252)
        if (
            a.h[i] == 3
            and b.carbonyl(i)
            and b.h[i]
            and a.near(i, "C") & a.arom
            and has("cro2cl2|chromylchloride")
        ):
            found.add(E431)
        if any(
            a.near(o, "C") - {i} and any(a.near(c, "S", 2) for c in a.near(o, "C"))
            for o in a.near(i, "O")
        ):
            if (
                not b.near(i, "O")
                and b.h[i] > a.h[i]
                and has("sn|silane|ttmss|aibn|h3po2|h3po3|sih|hpu")
            ):
                found.add(E30)
        if has(r"ph3p|pph3|pme3|me3p|pbu3|bu3p|phosphine|p\(ph\)3|p\(ome\)3"):
            for n in a.near(i, "N") & b.near(i, "N"):
                if (
                    b.h[n] >= 1
                    and not b.near(n, "N", 2)
                    and any(
                        a.near(k, "N", 2) or a.near(k, "N", 3)
                        for k in a.near(n, "N", 2) | a.near(n, "N")
                    )
                ):
                    found.add(E369)
        if (
            (halide(i) or sulfonate(i))
            and b.near(i, "B")
            and not a.near(i, "B")
            and has("pd|palladium|ni")
            and has(
                "b2pin2|pin2b2|diboron|b2\\(pin\\)2|bis\\(pin|hbpin|b2neop2|b2\\(oh\\)4|b2pin|pinbbpin"
            )
        ):
            found.add(E260)
        if not a.carbonyl(i):
            continue
        if b.near(i, "S", 2) and has("lawesson|lawesen|lawessons"):
            found.add(E233)
        if a.h[i] and b.carbonyl(i) and b.alcohol(i) and has("naclo2|chlorite|kclo2"):
            found.add(E317)
        if (
            a.near(i, "S")
            and b.carbonyl(i)
            and b.h[i]
            and has("pd")
            and has("et3sih|hesi|silane|sih")
        ):
            found.add(E159)
        if (
            a.near(i, "O")
            and not a.alcohol(i)
            and b.alcohol(i)
            and b.h[i] >= 2
            and has(r"(?:^|[;,(/])na(?:[;,)/]|$)|sodiummetal")
            and has("etoh|buoh|proh|ethanol|methanol|meoh")
        ):
            found.add(E52)
        if (
            b.h[i] == a.h[i] + 2
            and not b.near(i, "O")
            and has("zn|zinc")
            and has("hcl|hydrochloric")
            and not a.near(i, "O")
        ):
            found.add(E82)
        if any(b.h[j] == 2 and not a.bond(i, j) for j in b.near(i, "C", 2)):
            if has(r"tebbe|cp2ti.*al|titanocene.*al"):
                found.add(E386)
            if has("ticl4") and has("zn") and has("ch2br2|ch2i2|brch2br|ich2i"):
                found.add(E242)
        if a.h[i] and any(b.h[j] and not a.bond(i, j) for j in b.near(i, "C", 3)):
            if has("ohira|bestmann|diazo.*(?:oxo|acetyl)|acetyl.*diazo") or any(
                a.near(p, "O", 2)
                and any(a.carbonyl(c) for x in a.near(p, "C") for c in a.near(x, "C"))
                for p in a.el
                if a.el[p] == "P"
            ):
                found.add(E38)
            elif has(
                r"seyferth|gilbert|diazomethylphosphonate|damp|n2chp|p\(o\).*chn2"
            ) or any(a.near(j, "P") for j in b.near(i, "C", 3)):
                found.add(E356)

    for x, y in new:
        for i, j in ((x, y), (y, x)):
            if b.el[i] != "C":
                continue
            if (
                b.el[j] == "N"
                and b.h[i] == 3
                and a.carbonyl(i)
                and a.h[i] == 2
                and has("hcooh|formicacid|hco2h")
            ):
                found.add(E134)
            if b.el[j] != "C":
                continue
            if b.near(j, "N", 3) and (halide(i) or sulfonate(i)):
                if i in a.arom and has("cucn|cu\\(cn\\)|coppercyanide"):
                    found.add(E338)
                elif (
                    i not in a.arom
                    and not a.carbonyl(i)
                    and not a.near(i, "C", 2)
                    and has("nacn|kcn|cyanide|tbacn")
                ):
                    found.add(E219)
            if (
                i in a.arom
                and a.h[i]
                and b.carbonyl(j)
                and b.h[j]
                and has(
                    "cl2chome|meochcl2|chcl2ome|dichloromethylmethylether|cl2chomethyl|cl2choch3"
                )
            ):
                found.add(E331)
    if has("br2|bromine|cl2") and has("ag|silver|hunsdiecker|hgo"):
        for i in common:
            if (
                a.el[i] == "C"
                and any(b.near(i, e) and not a.near(i, e) for e in ("Br", "Cl"))
                and any(
                    a.carbonyl(j) and a.near(j, "O") and (j not in common or not b.bond(i, j))
                    for j in a.near(i, "C")
                )
            ):
                found.add(E195)


L409 = "Weinreb Ketone Synthesis"
L64 = "Cadiot-Chodkiewicz Coupling"
L78 = "Chugaev Elimination"
L109 = "Darzens Condensation"
L183 = "Henry Reaction"
L222 = "Kornblum Oxidation"
L225 = "Krapcho Decarboxylation"
L227 = "Kulinkovich Reaction"
L236 = "Lemieux-Johnson Oxidation"
L254 = "Meerwein-Ponndorf-Verley Reduction"
L276 = "Nef Reaction"
L371 = "Steglich Esterification"
L408 = "Wagner Hydroxylation"
L13 = "Alkyne Zipper Reaction"
L294 = "Paal-Knorr Furan Synthesis"
L19 = "Baeyer-Villiger Oxidation"
L90 = "Corey-Chaykovsky Reaction"
L112 = "Davis Oxidation"
L208 = "Julia-Kociensky Olefination"
L230 = "Kumada Coupling"
L258 = "Michaelis-Arbuzov Reaction"
L265 = "Mozingo Reduction"
L277 = "Negishi Coupling"
L313 = "Pinacol Coupling"
L332 = "Ring Closing Metathesis"
L339 = "Rubottom Oxidation"
L342 = "Saegusa-Ito Oxidation"
L375 = "Still-Gennari Reaction"
L411 = "Weitz-Scheffler epoxidation"
L427 = "Yamaguchi Esterification"

NAMES.update(
    {
        L409: r"weinreb\W*(?:nahm\W*)?ketone",
        L64: r"cadiot\W*chodkiewicz",
        L78: r"chugaev",
        L109: r"darzens\W*(?:condensation|epoxidation|reaction)",
        L183: r"henry\W*reaction|nitroaldol",
        L222: r"kornblum\W*oxid",
        L225: r"krapcho",
        L227: r"kulinkovich\W*reaction",
        L236: r"lemieux\W*johnson|johnson\W*lemieux",
        L254: r"meerwein\W*ponn?dorf|\bmpv\b",
        L276: r"\bnef\b",
        L371: r"steglich\W*ester",
        L408: r"wagner\W*hydrox",
        L13: r"alkyne\W*zipper",
        L294: r"paal\W*knorr\W*furan",
        L19: r"baeyer\W*villiger",
        L90: r"corey\W*cha[yi]kovsk",
        L112: r"davis\W*oxid",
        L208: r"julia\W*kocien|modified\W*julia",
        L230: r"kumada",
        L258: r"arbuzov",
        L265: r"mozingo",
        L277: r"negishi\W*(?:cross|coupling|reaction)",
        L313: r"pinacol\W*coupling",
        L332: r"\brcm\b|ring\W*closing\W*metath",
        L339: r"rubottom",
        L342: r"saegusa",
        L375: r"still\W*gennari",
        L411: r"weitz\W*scheff",
        L427: r"yamaguchi\W*(?:macrolact|ester|lact)",
    }
)


def simple(a, b, t, common, new, lost_pi, found):
    """Second difficulty level. Map local changes, including departing unmapped atoms."""

    def has(pattern):
        return re.search(pattern, t) is not None

    def leaving(i):
        return any(a.near(i, x) for x in ("Br", "Cl", "I")) or any(
            a.near(o, "S") for o in a.near(i, "O")
        )

    def nitro(i):
        return any(a.near(n, "O", 2) and a.near(n, "O") for n in a.near(i, "N"))

    def silyl(i):
        return any(a.near(o, "Si") for o in a.near(i, "O"))

    def ketone(i):
        return a.carbonyl(i) and len(a.near(i, "C")) + a.h[i] == 2

    def acid(i):
        return a.carbonyl(i) and a.alcohol(i)

    def has_still_gennari_smiles():
        for p, el in a.el.items():
            if el != "P" or not a.near(p, "O", 2):
                continue
            cf3_esters = 0
            for o in a.near(p, "O"):
                for c in a.near(o, "C"):
                    if any(len(a.near(cf, "F")) >= 3 for cf in a.near(c, "C")):
                        cf3_esters += 1
                        break
            if cf3_esters >= 2:
                return True
        return False

    if (has("still.gennari|stillgennari|cf3ch2o|och2cf3") or has_still_gennari_smiles()) and HW in found:
        found.add(L375)
    for i, j in lost_pi:
        if a.bond(i, j) != 2 or b.bond(i, j) != 1:
            continue
        if has("kmno4|permanganate") and b.alcohol(i) and b.alcohol(j):
            found.add(L408)
        if (
            b.near(i, "O") & b.near(j, "O")
            and has("h2o2|tbuooh|t-buooh|tbhp|hydroperoxide")
            and has("naoh|koh|lioh|na2co3|dbu|tbuok|naome")
        ):
            if any(a.carbonyl(c) for k in (i, j) for c in a.near(k, "C")):
                found.add(L411)
        for k, m in ((i, j), (j, i)):
            if silyl(k) and b.carbonyl(k):
                if b.near(m, "O") and has("cpba|peracid|dmd[o]|oxirane|co3h|mmpp"):
                    found.add(L339)
                if b.near(m, "C", 2) and has("pd|palladium"):
                    found.add(L342)

    # One-pot Rubottom oxidation: ketone -> silyl enol ether -> alpha-hydroxyketone
    if has(r"t[be]?s(?:cl|otf)|tms(?:cl|otf)") and has(r"cpba|peracid|dmd[o]|mmpp|oxirane|co3h"):
        for i in common:
            if a.el[i] == "C" and ketone(i) and b.carbonyl(i):
                if any(
                    a.h[j] > 0 and not a.alcohol(j) and b.alcohol(j) and not b.carbonyl(j)
                    for j in a.near(i, "C") & b.near(i, "C")
                ):
                    found.add(L339)

    for i in common:
        if a.el[i] != "C":
            continue
        if b.carbonyl(i):
            if nitro(i) and not b.near(i, "N"):
                found.add(L276)
            if (
                leaving(i)
                and a.h[i]
                and not a.carbonyl(i)
                and has("dmso|me2so")
                and has(
                    "na[h2]co3|k2co3|et3n|dipea|collidine|nahco3|lutidine|pyridine|dbu"
                )
            ):
                found.add(L222)
            if (
                has("oso4|osmium|k2oso")
                and has("naio4|periodate|hio4|kio4")
                and any(not b.bond(i, j) or j not in common for j in a.near(i, "C", 2))
            ):
                found.add(L236)
            if ketone(i) and has(
                "cpba|peracetic|perbenzoic|co3h|h2o2|peracid|peroxide|oxone|acooh"
            ):
                if any(
                    not b.bond(i, j) and b.near(i, "O") & b.near(j, "O")
                    for j in a.near(i, "C")
                ):
                    found.add(L19)
        if (
            a.carbonyl(i)
            and b.alcohol(i)
            and has(
                r"al\(oi-?pr\)3|al\(oipr\)3|aluminiumisopropoxide|aluminumisopropoxide|al\(oc3h7\)3"
            )
        ):
            found.add(L254)
        if (
            a.carbonyl(i)
            and a.near(i, "O")
            and b.alcohol(i)
            and has("mgbr|mgcl|grignard")
            and has("ti\\(|titanium|tioipr")
        ):
            if any(b.near(i, "C") & b.near(j, "C") for j in b.near(i, "C")):
                found.add(L227)
        if (
            a.near(i, "C", 3)
            and b.near(i, "C", 3)
            and b.h[i]
            and not a.h[i]
            and has("kapa|diaminopropane|k[o]?tbu|kh;")
        ):
            found.add(L13)
        if (
            b.h[i] > a.h[i]
            and len(a.near(i, "S")) == 2
            and not b.near(i, "S")
            and has("raney|ra-?ni|ni\\(raney\\)")
        ):
            found.add(L265)
        if (
            b.near(i, "C", 2)
            and not a.near(i, "C", 2)
            and any(
                a.near(c, "S", 2) and a.near(c, "S")
                for o in a.near(i, "O")
                for c in a.near(o, "C")
            )
        ):
            found.add(L78)
        if (
            b.alcohol(i)
            and not a.alcohol(i)
            and any(a.carbonyl(c) and b.carbonyl(c) for c in a.near(i, "C"))
            and has("oxaziridine|davis")
        ):
            found.add(L112)
        if b.h[i] > a.h[i] and has("nacl|licl|nacn|kcn|libr") and has("dmso|dmf|hmpa"):
            if any(a.carbonyl(c) and b.carbonyl(c) for c in a.near(i, "C")) and any(
                a.carbonyl(c)
                and any(a.near(o, "C") - {c} for o in a.near(c, "O"))
                and (c not in common or not b.bond(i, c))
                for c in a.near(i, "C")
            ):
                found.add(L225)

    for x, y in new:
        for i, j in ((x, y), (y, x)):
            if a.el[i] != "C":
                continue
            if (
                a.el[j] == "P"
                and leaving(i)
                and b.near(j, "O", 2)
                and len(a.near(j, "O")) == 3
            ):
                found.add(L258)
            if (
                a.el[j] == "O"
                and b.carbonyl(i)
                and acid(i)
                and len(b.near(j, "C")) == 2
            ):
                if has("dcc|edci|edc|dicyclohexylcarbodiimide|dic;") and has(
                    "dmap|dimethylaminopyridine"
                ):
                    found.add(L371)
                if has("trichlorobenzoyl|cl3c6h2cocl|tc[b]?cl|tcbc|yamaguchi"):
                    found.add(L427)
            if a.el[j] != "C":
                continue
            if b.bond(i, j) == 2:
                if (
                    (i, j) in b.ring_edges
                    and a.near(i, "C", 2)
                    and a.near(j, "C", 2)
                    and has(r"grubb|hoveyda|schrock|metathesis|(?<![a-z])ru(?:cl|ch|=|\(|\[|\b)|ruthenium")
                ):
                    found.add(L332)
                if a.carbonyl(i) and any(
                    len(a.near(s, "O", 2)) == 2
                    and any(
                        c in a.arom and any(a.el[z] == "N" for z in a.adj[c])
                        for c in a.near(s, "C")
                    )
                    for s in a.near(j, "S")
                ):
                    found.add(L208)
                continue
            if b.bond(i, j) != 1:
                continue
            if (
                a.carbonyl(i)
                and b.carbonyl(i)
                and any(a.near(n, "O") and a.near(n, "C") - {i} for n in a.near(i, "N"))
                and len(b.near(i, "C")) == 2
            ):
                found.add(L409)
            if ketone(i) and nitro(j) and b.alcohol(i) and a.h[j] > b.h[j]:
                found.add(L183)
            if ketone(i) and ketone(j) and b.alcohol(i) and b.alcohol(j):
                found.add(L313)
            if ketone(i) and b.near(i, "O") & b.near(j, "O"):
                if leaving(j) and any(a.carbonyl(c) for c in a.near(j, "C")):
                    found.add(L109)
                if a.near(j, "S") or has("me3soi|trimethylsulfoxonium|sulfoniumylide"):
                    found.add(L90)
            if (
                leaving(i)
                and a.near(i, "C", 3)
                and a.near(j, "C", 3)
                and a.h[j]
                and has(r"cu(?:br|cl|i|cn|o|2o|so4|acac|oac|\(|,|;|$)|copper")
            ):
                found.add(L64)
            if (
                leaving(i)
                and (i in a.arom or a.near(i, "C", 2))
                and has("pd|nickel|ni\\(|nicl|nibr|niacac")
            ):
                # Zinc salts can convert the Grignard reagent to an organozinc in situ.
                if a.near(j, "Zn") or has("znbr|zncl|zni|et2zn|me2zn"):
                    found.add(L277)
                elif a.near(j, "Mg") or has("mgbr|mgcl|mgi"):
                    found.add(L230)

    def carbonyl_or_enol(i, j):
        return a.carbonyl(i) or (a.alcohol(i) and a.bond(i, j) == 2)

    for ring in b.fives:
        if set(ring) <= b.arom and sum(i in common and b.el[i] == "C" for i in ring) == 4:
            for k, o in enumerate(ring):
                if b.el[o] == "O":
                    _, i, j, l, m = ring[k:] + ring[:k]
                    if (
                        carbonyl_or_enol(i, j)
                        and carbonyl_or_enol(m, l)
                        and a.bond(i, j)
                        and a.bond(j, l)
                        and a.bond(l, m)
                    ):
                        found.add(L294)


S8 = "Acyloin Condensation"
S16 = "Azide-Alkyne 1,3-Dipolar Cycloaddition"
S17 = "Azo Coupling"
S28 = "Barton Vinyl Iodide Synthesis"
S45 = "Blanc Halomethylation"
S68 = "Casnati-Skattebøl Formylation"
S69 = "Castro-Stephens Coupling"
S74 = "Chan-Lam Coupling"
S76 = "Chichibabin Amination"
S87 = "Cope Elimination"
S92 = "Corey-Gilman-Ganem Oxidation"
S94 = "Corey-Nicolaou Macrolactonization"
S98 = "Corey-Winter Olefin Synthesis"
S101 = "Criegee Reaction"
S125 = "Duff Reaction"
S126 = "Eglinton Reaction"
S127 = "Elbs Persulfate Oxidation"
S157 = "Fukuyama Coupling"
S161 = "Ganem Oxidation"
S164 = "Gattermann-Koch Formylation"
S167 = "Glaser-Hay Coupling"
S168 = "Goldberg Reaction"
S178 = "Hass-Bender Oxidation"
S184 = "Hiyama Coupling"
S185 = "Hiyama-Denmark Coupling"
S193 = "Houben-Hoesch Reaction"
S210 = "Kabachnik-Fields Reaction"
S217 = "Kochi Reaction"
S218 = "Kolbe Electrolysis"
S220 = "Kolbe-Schmitt Reaction"
S221 = "Konovalov Nitration"
S223 = "Kornblum-DeLaMare Rearrangement"
S228 = "Kulinkovich-de Meijere Reaction"
S229 = "Kulinkovich-Szymoniak Reaction"
S239 = "Liebeskind-Srogl Coupling"
S281 = "Nierenstein Reaction"
S290 = "Oppenauer Oxidation"
S296 = "Paal-Knorr Thiophene Synthesis"
S299 = "Paterno-Büchi Reaction"
S301 = "Payne Epoxidation"
S316 = "Pinner Reaction"
S328 = "Reimer-Tiemann Formylation"
S346 = "Sarett Oxidation"
S365 = "Sommelet Reaction"
S370 = "Staudinger Synthesis"
S372 = "Stephen Aldehyde Synthesis"
S398 = "Ullmann Condensation"
S399 = "Ullmann Coupling"
S412 = "Wenker Synthesis"
S425 = "Wurtz Reaction"
S426 = "Wurtz-Fittig Reaction"
S428 = "Zelinsky Trimerization"
S430 = "Zinin Reduction"

NAMES.update(
    {
        S8: r"\bacyloin\W*condensation",
        S16: r"\bcuaac\b|azide\W*alkyne\W*(?:1,3\W*dipolar\W*)?cyclo",
        S17: r"\bazo\W*coupling",
        S28: r"\bbarton\W*vinyl\W*iodide\W*synthesis",
        S45: r"\bblanc\W*(?:reaction|halomethyl|chloromethyl)",
        S68: r"\bcasnati\W*skattebøl\W*formylation",
        S69: r"\bcastro\W*stephens\W*coupling",
        S74: r"\bchan\W*(?:evans\W*)?lam\b",
        S76: r"\bchichibabin\W*amination",
        S87: r"\bcope\W*elimination",
        S92: r"\bcorey\W*gilman\W*ganem",
        S94: r"\bcorey\W*nicolaou\W*macro",
        S98: r"\bcorey\W*winter\W*(?:olefin|reaction)",
        S101: r"\bcriegee\W*(?:reaction|cleavage|oxid)",
        S125: r"\bduff\W*(?:reaction|formyl)",
        S126: r"\beglinton\W*(?:reaction|coupling)",
        S127: r"\belbs\W*persulfate",
        S157: r"\bfukuyama\W*coupling",
        S161: r"(?<!corey-gilman-)\bganem\W*oxid",
        S164: r"\bgattermann\W*koch",
        S167: r"\b(?:glaser\W*)?\bhay\W*coupling",
        S168: r"\bgoldberg\W*(?:reaction|coupling|amid)",
        S178: r"\bhass\W*bender",
        S184: r"\bhiyama\W*coupling",
        S185: r"\bhiyama\W*denmark",
        S193: r"\bhouben\W*hoesch",
        S210: r"\bkabachnik\W*fields",
        S217: r"\bkochi\W*reaction",
        S218: r"\bkolbe\W*electr",
        S220: r"\bkolbe\W*schmitt",
        S221: r"\bkonovalov\W*nitrat",
        S223: r"\bkornblum\W*delamare",
        S228: r"\bkulinkovich\W*de\W*meijere",
        S229: r"\bkulinkovich\W*szymoniak",
        S239: r"\bliebeskind\W*srogl\b",
        S281: r"\bnierenstein\W*reaction",
        S290: r"\boppenauer\W*oxidation",
        S296: r"\bpaal\W*knorr\W*thiophene\W*synthesis",
        S299: r"\bpatern[oò]\W*b[uü]chi",
        S301: r"\bpayne\W*epoxidation",
        S316: r"\bpinner\W*reaction",
        S328: r"\breimer\W*tiemann\W*formylation",
        S346: r"\bsarett\W*oxidation",
        S365: r"\bsommelet\W*reaction",
        S370: r"\bstaudinger\W*(?:cycloaddition|synthesis)",
        S372: r"\bstephen\W*aldehyde\W*synthesis",
        S398: r"\bullmann\W*condensation",
        S399: r"\bullmann\W*coupling",
        S412: r"\bwenker\W*synthesis",
        S425: r"\bwurtz\W*reaction",
        S426: r"\bwurtz\W*fittig\W*reaction",
        S428: r"\bzelinsky\W*trimerization",
        S430: r"\bzinin\W*reduction",
    }
)


def remaining_simple(a, b, t, common, new, lost_pi, found):
    def has(pattern):
        return re.search(pattern, t) is not None

    def halide(i):
        return any(a.near(i, x) for x in ("Cl", "Br", "I"))

    def acid(i):
        return a.carbonyl(i) and a.alcohol(i)

    def ester(i):
        return a.carbonyl(i) and any(a.near(o, "C") - {i} for o in a.near(i, "O"))

    def unsaturated(i):
        return i in a.arom or a.near(i, "C", 2)

    def phenolic(i):
        return i in a.arom and any(a.alcohol(c) for c in a.near(i, "C", 1.5))

    def adjacent_acid(i):
        return any(acid(c) and not b.bond(c, i) for c in a.near(i, "C"))

    def lead():
        return has(r"pb\(oac\)4|pboac4|leadtetraacetate|pb\(o2cch3\)4")

    copper = has(r"cu(?:2o|br|cl|i|cn|o|so4|acac|oac|dpp|tc|\(i\)|\(|,|;|$)|copper")
    hmta = has("hmta|hexamine|hexamethylenetetramine|urotropine")
    titanium = has("titanium|ti\\(o|tioipr|ticl4") and has("mgbr|mgcl|grignard")
    palladium = has("pd|palladium|nickel|ni\\(|nicl|nibr")
    for i in common:
        if a.el[i] != "C":
            continue
        if b.carbonyl(i):
            if a.alcohol(i):
                if lead() and any(
                    a.alcohol(j) and not b.bond(i, j) for j in a.near(i, "C")
                ):
                    found.add(S101)
                if has(r"al\(o(?:i-?pr|t-?bu|ph)\)3|aluminumisopropoxide") and has(
                    "acetone|cyclohexanone|me2co|benzophenone"
                ):
                    found.add(S290)
                if (
                    has("cro3|chromiumtrioxide")
                    and has(r"(?:^|[;,(\s/])py(?:r(?:idine)?)?(?:[;,)\s/]|$)")
                    and not has("ch2cl2|dcm|methylenechloride|h2so4|hcl|acetic")
                ):
                    found.add(S346)
            if (
                a.carbonyl(i)
                and a.h[i]
                and b.near(i, "O")
                and has("nacn|kcn")
                and has("mno2|manganese")
            ):
                found.add(S92)
            if (
                halide(i)
                and a.h[i] == 2
                and b.h[i]
                and any(unsaturated(c) for c in a.near(i, "C"))
            ):
                if hmta:
                    found.add(S365)
                if has("nmo|n-oxide|me3no|morpholineoxide"):
                    found.add(S161)
                if has("2-nitropropane|me2chno2"):
                    found.add(S178)
            if a.near(i, "N", 3) and b.h[i] and has("sncl2|stannous") and has("hcl"):
                found.add(S372)
            if (
                any(a.near(o, "O") for o in a.near(i, "O"))
                and a.h[i]
                and has("et3n|dbu|koh|naoh|pyridine|base|dmap|tbuok")
            ):
                found.add(S223)
        if (
            a.near(i, "N", 3)
            and b.near(i, "N", 2)
            and b.near(i, "O")
            and has("hcl|hydrogenchloride")
        ):
            found.add(S316)
        if (
            a.near(i, "N", 2)
            and b.near(i, "I")
            and b.near(i, "C", 2)
            and has("i2|iodine")
        ):
            found.add(S28)
        if (
            a.carbonyl(i)
            and any(b.h[j] == 2 for j in b.near(i, "C", 2))
            and has("petasis|cp2time2|cp2ti\\(ch3\\)2")
        ):
            found.add(E386)
        if i in a.arom and a.h[i] and not b.h[i]:
            if (
                b.alcohol(i)
                and has("s2o8|persulfate|peroxydisulfate")
                and any(a.alcohol(k) for k in a.arom)
            ):
                found.add(S127)
            if (
                any(b.h[n] == 2 for n in b.near(i, "N"))
                and has("nanh2|sodamide|sodiumamide")
                and any(a.el[z] == "N" for z in a.arom)
            ):
                found.add(S76)
            for c in b.near(i, "C"):
                if c in common and a.bond(i, c):
                    continue
                if (
                    b.h[c] == 2
                    and (b.near(c, "Cl") or b.near(c, "Br"))
                    and has("ch2o|hcho|formaldehyde|paraform|ch2clome|momcl|clch2ome")
                ):
                    found.add(S45)
                if not b.carbonyl(c):
                    continue
                if b.h[c]:
                    if phenolic(i):
                        if hmta:
                            found.add(S125)
                        if has("chcl3|chloroform") and has("koh|naoh"):
                            found.add(S328)
                        if has("mgcl2|mgbr2|magnesium") and has(
                            "formaldehyde|ch2o|hcho"
                        ):
                            found.add(S68)
                    if has("alcl3") and has("cucl") and has("co;|carbonmonoxide"):
                        found.add(S164)
                if phenolic(i) and b.alcohol(c) and has("co2|carbondioxide"):
                    found.add(S220)
                if (
                    c in common
                    and a.near(c, "N", 3)
                    and has("hcl")
                    and has("zncl2|alcl3")
                ):
                    found.add(S193)
        if (
            i not in a.arom
            and a.h[i] > b.h[i]
            and has("hno3|nitricacid")
            and all(a.el[c] == "C" and not a.carbonyl(c) for c in a.adj[i])
            and any(
                b.near(n, "O", 2) and b.near(n, "O")
                for n in b.near(i, "N")
                if not a.bond(n, i)
            )
        ):
            found.add(S221)
        if (
            i in a.arom
            and has("na2s(?![0-9o])|nh4\\)2s|nh4sh|nas[h]|ammoniumsulfide")
            and any(
                a.near(n, "O", 2) and a.near(n, "O") and b.h.get(n) == 2
                for n in a.near(i, "N")
            )
        ):
            found.add(S430)
        if (
            lead()
            and has("licl|libr|lii")
            and adjacent_acid(i)
            and any(b.near(i, z) for z in ("Cl", "Br", "I"))
        ):
            found.add(S217)
        if (
            titanium
            and b.near(i, "N")
            and any(b.near(i, "C") & b.near(j, "C") for j in b.near(i, "C"))
        ):
            if a.carbonyl(i) and a.near(i, "N"):
                found.add(S228)
            if a.near(i, "N", 3):
                found.add(S229)
        if (
            b.near(i, "P")
            and b.near(i, "N")
            and (a.carbonyl(i) or a.near(i, "N", 2))
            and any(b.near(p, "O", 2) and not a.bond(i, p) for p in b.near(i, "P"))
        ):
            found.add(S210)

    for i, j in lost_pi:
        if (
            b.bond(i, j) == 1
            and b.near(i, "O") & b.near(j, "O")
            and has("h2o2|hydrogenperoxide")
            and has("mecn|ch3cn|phcn|acetonitrile|benzonitrile")
        ):
            found.add(S301)

    for x, y in new:
        for i, j in ((x, y), (y, x)):
            if a.el[i] != "C":
                continue
            if a.el[j] in ("N", "O", "S"):
                if copper and a.near(i, "B"):
                    found.add(S74)
                if i in a.arom and halide(i) and copper and not palladium:
                    if a.el[j] == "N" and any(a.carbonyl(c) for c in a.near(j, "C")):
                        found.add(S168)
                    else:
                        found.add(S398)
                if a.el[j] == "N":
                    if (
                        i in a.arom
                        and b.near(j, "N", 2)
                        and any(a.near(n, "N", 3) for n in a.near(j, "N", 3))
                    ):
                        found.add(S17)
                    if (
                        a.h[i] == 2
                        and a.near(i, "O")
                        and b.near(i, "C") & b.near(j, "C")
                        and has("h2so4|sulfuric")
                    ):
                        found.add(S412)
                if (
                    a.el[j] == "O"
                    and acid(i)
                    and b.carbonyl(i)
                    and (i, j) in b.ring_edges
                    and has("pph3|triphenylphosphine")
                    and has(
                        "pydisulfide|pyridyl.*disulfide|dipyri.*disulfide|pys\\)2|pysspy"
                    )
                ):
                    found.add(S94)
                continue
            if a.el[j] != "C" or b.bond(i, j) != 1:
                continue
            if (
                ester(i)
                and ester(j)
                and b.carbonyl(i)
                and b.alcohol(j)
                and has("sodium|na;|nak|na/k")
            ):
                found.add(S8)
            if (
                a.carbonyl(i)
                and a.near(i, "Cl")
                and b.carbonyl(i)
                and b.near(j, "Cl")
                and has("ch2n2|diazomethane")
            ):
                found.add(S281)
            if (
                a.carbonyl(i)
                and a.near(i, "S")
                and b.carbonyl(i)
                and palladium
                and (a.near(j, "Zn") or has("znbr|zncl|zni|et2zn"))
            ):
                found.add(S157)
            if (
                a.near(i, "S")
                and (a.carbonyl(i) or i in a.arom)
                and (a.near(j, "B") or a.near(j, "Sn"))
                and copper
                and palladium
            ):
                found.add(S239)
            if (
                i in a.arom
                and halide(i)
                and a.near(j, "C", 3)
                and (copper or a.near(j, "Cu"))
                and not palladium
            ):
                found.add(S69)
            if (
                halide(i)
                and a.near(j, "Si")
                and palladium
                and (unsaturated(i) or unsaturated(j))
            ):
                if any(a.near(si, "O") for si in a.near(j, "Si")) and has(
                    "silanol|naoh|koh|tbuok|k3po4|kotbu"
                ):
                    found.add(S185)
                elif has("tbaf|csf|kf|fluoride|ta[s]?f|naf|agf"):
                    found.add(S184)
            if halide(i) and a.near(j, "Cu") and not unsaturated(i) and not palladium:
                found.add(CH)
            if halide(i) and halide(j):
                if i in a.arom and j in a.arom and copper and not palladium:
                    found.add(S399)
                if has(r"sodiummetal|^na;|;na;|nasand") and not (
                    unsaturated(i) and unsaturated(j)
                ):
                    found.add(S426 if i in a.arom or j in a.arom else S425)
            if (
                has("electrolys|anodic|current|electrochem")
                and adjacent_acid(i)
                and adjacent_acid(j)
            ):
                found.add(S218)
            if a.near(i, "C", 3) and a.near(j, "C", 3) and a.h[i] and a.h[j] and copper:
                if has("tmeda|tetramethylethylenediamine"):
                    found.add(S167)
                elif has(r"cu\(oac\)2|cu\(ac\)2|cupricacetate"):
                    found.add(S126)
            if a.carbonyl(i) and any(
                a.bond(k, j) == 2
                and b.bond(k, j) == 1
                and not b.carbonyl(k)
                and not b.carbonyl(j)
                and b.near(i, "O") & b.near(k, "O")
                for k in a.near(j, "C", 2)
            ):
                found.add(S299)
            if any(
                c in common and b.carbonyl(c) and b.bond(n, c) and not a.bond(n, c)
                and (a.bond(j, c) == 2 or halide(c))
                for n in a.near(i, "N", 2)
                for c in b.near(j, "C")
            ):
                found.add(S370)

    for i in common:
        if a.el[i] != "C":
            continue
        for j in b.near(i, "C", 2):
            if j not in common or a.bond(i, j) != 1:
                continue
            if (
                any(a.near(n, "O") and len(a.near(n, "C")) == 3 for n in a.near(i, "N"))
                and not b.near(i, "N")
                and a.h[j] > b.h[j]
            ):
                found.add(S87)
            if any(
                a.near(c, "S", 2) and a.near(c, "O") & a.near(j, "O")
                for o in a.near(i, "O")
                for c in a.near(o, "C")
            ):
                found.add(S98)
    for ring in b.fives:
        if not set(ring) <= b.arom or any(
            i not in common and b.el[i] != "S" for i in ring
        ):
            continue
        if (
            sum(b.el[i] == "N" for i in ring) == 3
            and any(a.near(i, "C", 3) & set(ring) for i in ring)
            and any(a.near(i, "N", 2) for i in ring)
        ):
            found.add(S16)
        for k, i in enumerate(ring):
            if (
                b.el[i] == "S"
                and ring[k - 1] in common
                and ring[(k + 1) % 5] in common
                and a.carbonyl(ring[k - 1])
                and a.carbonyl(ring[(k + 1) % 5])
                and has("lawesson|p2s5|p4s10")
            ):
                found.add(S296)
    for ring in b.sixes:
        if (
            set(ring) <= b.arom & common
            and all(b.el[i] == "C" for i in ring)
            and sum(a.bond(i, ring[k - 1]) == 3 for k, i in enumerate(ring)) == 3
            and has("carbon|charcoal|zelinsky")
        ):
            found.add(S428)
    for specific, general in [(S16, HU), (S126, GL), (S167, GL)]:
        if specific in found:
            found.discard(general)


# Level 3 ("3. Средние"): 32 new rules (+ 6 synonyms mapped in namedReactions.ts)
M10 = "Aldol Addition"
M12 = "Alkyne Metathesis"
M23 = "Bamford-Stevens Reaction"
M26 = "Barton Decarboxylation"
M32 = "Baylis-Hillman Reaction"
M33 = "Beckmann Rearrangement"
M36 = "Benzoin Condensation"
M43 = "Blaise Reaction"
M67 = "Cannizzaro Reaction"
M81 = "Claisen-Schmidt Condensation"
M102 = "Cross Metathesis"
M135 = "Ester Pyrolysis"
M140 = "Evans-Tishchenko Reaction"
M192 = "Hosomi-Sakurai Reaction"
M198 = "Iwanow Reaction (Reagent)"
M212 = "Kharasch Radical Addition"
M266 = "Mukaiyama Aldol Addition"
M267 = "Mukaiyama Hydration"
M280 = "Nicholas Reaction"
M304 = "Perkin Reaction"
M307 = "Peterson Olefination"
M321 = "Prins Reaction"
M324 = "Pummerer Rearrangement"
M326 = "Rauhut-Currier Reaction"
M327 = "Reformatsky Reaction"
M334 = "Ritter Reaction"
M341 = "Sabatier-Senderens Hydrogenation"
M357 = "Shapiro Reaction"
M373 = "Stetter Reaction"
M377 = "Stobbe Condensation"
M390 = "Tishchenko Reaction"
M405 = "Vicarious Nucleophilic Substitution"

NAMES.update(
    {
        M10: r"\baldol\W*add",
        M12: r"\balkyne\W*metathesis|\brcam\b",
        M23: r"\bbamford\W*stevens\b",
        M26: r"\bbarton\W*decarbox",
        M32: r"\b(?:morita\W*)?baylis\W*hillman\b|\bmbh\b",
        M33: r"\b(?:photo\W*)?beckmann\b",
        M36: r"\bbenzoin\W*(?:condens|cycl|reaction)",
        M43: r"\bblaise\W*(?:reaction|condens)",
        M67: r"\bcannizzaro\b",
        M81: r"\bclaisen\W*schmidt\b",
        M102: r"\bcross\W*metathesis\b",
        M135: r"\bester\W*pyrolysis\b",
        M140: r"\bevans\W*tish?chenko\b",
        M192: r"\b(?:hosomi\W*)?sakurai\b",
        M198: r"\b(?:iwanow|ivanov)\W*(?:reaction|reagent)\b",
        M212: r"\bkharasch\b",
        M266: r"\bmukaiyama\W*(?:aldol|add|reaction)",
        M267: r"\bmukaiyama\W*hydrat",
        M280: r"\bnicholas\W*(?:reaction|cycl|alkyl)",
        M304: r"\bperkin\W*(?:reaction|condens)",
        M307: r"\bpeterson\W*(?:olefin|elim|reaction)",
        M321: r"\bprins\W*(?:reaction|cycl|add)",
        M324: r"\bpummerer\b",
        M326: r"\brauhut\W*currier\b",
        M327: r"\breformatsk",
        M334: r"\britter\W*(?:reaction|amid|cycl)",
        M341: r"\bsabatier\W*senderens\b",
        M357: r"\bshapiro\W*(?:reaction|olefin|elim)",
        M373: r"\bstetter\W*(?:reaction|add|cycl)",
        M377: r"\bstobbe\W*(?:condens|reaction)",
        M390: r"(?<!evans-)(?<!evans )\btish?chenko\b",
        M405: r"\bvicarious\W*nucleophilic|\bvns\b",
    }
)


def medium(a, b, text, t, common, new, lost_pi, found, explicit):
    """Level 3 ("3. Средние"): 32 new named reaction classifiers."""

    def has(pattern):
        return re.search(pattern, t) is not None

    def has_text(pattern):
        return re.search(pattern, text) is not None

    def halide(i):
        return any(a.near(i, x) for x in ("Cl", "Br", "I"))

    def leaving(i):
        return halide(i) or any(a.near(o, "S") for o in a.near(i, "O"))

    def aldehyde(g, i):
        return g.carbonyl(i) and g.h[i] == 1 and len(g.near(i, "C")) == 1

    def ket_or_ald(g, i):
        return g.carbonyl(i) and g.h[i] + len(g.near(i, "C")) == 2

    def ester(g, i):
        return g.carbonyl(i) and any(g.near(o, "C") - {i} for o in g.near(i, "O"))

    def acid(g, i):
        return g.carbonyl(i) and g.alcohol(i)

    def silyl_enol_ether(i):
        return any(a.near(o, "Si") for o in a.near(i, "O")) and bool(a.near(i, "C", 2))

    def tosylhydrazone(i):
        return any(
            any(a.near(n2, "S") for n2 in a.near(n1, "N"))
            for n1 in a.near(i, "N", 2)
        )

    def activated_alkene(g, i):
        return bool(g.near(i, "C", 2)) and any(
            g.carbonyl(c) or bool(g.near(c, "N", 3)) or bool(g.near(c, "S", 2))
            for c in g.near(i, "C")
        )

    def lewis_acid():
        return has(
            r"ticl4|ti\(o|bf3|sncl4|tmsotf|tbsotf|alcl3|sc\(otf\)|cu\(otf\)|yb\(otf\)|ln\(otf\)|incl3|fecl3|zncl2|znbr2|bi\(otf\)|mgbr2|phi\(oac\)2"
        )

    def metathesis_cat():
        return has(
            r"grubb|hoveyda|schrock|metathesis|(?<![a-z])ru(?:cl|ch|=|\(|\[|\b)|ruthenium"
        )

    # 1. Aldol Addition (non-dehydrated beta-hydroxy carbonyl)
    # 2. Mukaiyama Aldol Addition (silyl enol ether + carbonyl + Lewis acid)
    # 3. Reformatsky Reaction (alpha-haloester + carbonyl + Zn)
    # 4. Baylis-Hillman Reaction (aldehyde + activated alkene + DABCO/PR3)
    # 5. Benzoin Condensation (aldehyde + aldehyde -> alpha-hydroxyketone)
    # 6. Claisen-Schmidt Condensation (ArCHO + enolizable carbonyl -> enone)
    # 7. Hosomi-Sakurai Reaction (allylsilane + electrophile + Lewis acid)
    # 8. Prins Reaction (alkene + aldehyde/oxocarbenium + acid)
    # 9. Cross Metathesis (intermolecular alkene metathesis)
    # 10. Rauhut-Currier Reaction (two activated alkenes + PR3/DBU/DABCO)
    # 11. Stetter Reaction (aldehyde + Michael acceptor + NHC/CN-/DBU)
    # 12. Stobbe Condensation (succinate diester + carbonyl + base)
    # 13. Perkin Reaction (ArCHO + anhydride -> cinnamic acid)
    # 14. Evans-Tishchenko / Tishchenko
    # 15. Blaise Reaction (nitrile + alpha-haloester + Zn)
    # 16. Iwanow Reaction (arylacetic acid + iPrMgCl + carbonyl)
    # 17. Vicarious Nucleophilic Substitution (nitroarene + alpha-halocarbanion)
    for pair in new:
        for i, j in (pair, pair[::-1]):
            if a.el[i] != "C" or a.el[j] != "C":
                continue
            ord_ij = b.bond(i, j)
            if ord_ij == 2:
                if (
                    (i, j) not in b.ring_edges
                    and a.near(i, "C", 2)
                    and a.near(j, "C", 2)
                    and metathesis_cat()
                ):
                    found.add(M102)
                if (
                    aldehyde(a, i)
                    and (a.near(i, "C") & a.arom)
                    and any(
                        ket_or_ald(a, c) and ket_or_ald(b, c)
                        for c in a.near(j, "C")
                    )
                    and not has(r"phospho|ph3p|pph3|julia|peterson|tms|malonat|ac2o|anhydride|hν|(?<![a-z])hv(?![a-z])")
                ):
                    found.add(M81)
                if (
                    aldehyde(a, i)
                    and (a.near(i, "C") & a.arom)
                    and has(r"ac2o|acetic\s*anhydride|propionic\s*anhydride|anhydride")
                    and any(acid(b, c) for c in b.near(j, "C"))
                ):
                    found.add(M304)
                if (
                    ket_or_ald(a, i)
                    and has(r"succinat|meo2cch2ch2co2me|eto2cch2ch2co2et|c\(=o\)cc")
                    and any(ester(b, c) for c in b.near(j, "C"))
                    and any(
                        (acid(b, d) or ester(b, d))
                        for c in b.near(j, "C")
                        if c not in (i,)
                        for d in b.near(c, "C")
                    )
                ):
                    found.add(M377)
                continue
            if ord_ij != 1:
                continue

            # Aldol Addition (non-dehydrated beta-hydroxy carbonyl)
            if (
                ket_or_ald(a, i)
                and b.alcohol(i)
                and not b.carbonyl(i)
                and not any(a.near(j, x) for x in ("Br", "Cl", "I", "P", "Mg", "Zn", "Sn", "B", "Si"))
                and a.h[j] > b.h[j]
                and any(a.carbonyl(c) and b.carbonyl(c) for c in a.near(j, "C"))
                and not has(r"reformatsky|barbier|smi2|pinacol|mukaiyama")
            ):
                found.add(M10)

            # Mukaiyama Aldol Addition (silyl enol ether or ketene silyl acetal -> beta-OH/OR carbonyl)
            if (
                (ket_or_ald(a, i) or len(a.near(i, "O")) == 2)
                and (b.alcohol(i) or any(b.near(o, "Si") for o in b.near(i, "O")))
                and not b.carbonyl(i)
                and any(
                    silyl_enol_ether(c) and (b.carbonyl(c) or b.alcohol(c))
                    for c in a.near(j, "C", 2)
                )
                and lewis_acid()
            ):
                found.add(M266)

            # Reformatsky Reaction (alpha-haloester/ketone + aldehyde/ketone + Zn)
            if (
                ket_or_ald(a, i)
                and b.alcohol(i)
                and not b.carbonyl(i)
                and (halide(j) or has(r"reformatsky"))
                and has_text(r"\bzn\b|\bzinc\b|zn\(")
                and any(a.carbonyl(c) and b.carbonyl(c) for c in a.near(j, "C"))
            ):
                found.add(M327)

            # Iwanow Reaction (arylacetic acid + iPrMgCl/Mg + aldehyde/ketone)
            if (
                ket_or_ald(a, i)
                and b.alcohol(i)
                and any(acid(a, c) and acid(b, c) for c in a.near(j, "C"))
                and any(a.near(j, "C") & a.arom)
                and has(r"iprmg|i-prmg|mgcl|mgbr|grignard")
            ):
                found.add(M198)

            # Blaise Reaction (nitrile + alpha-haloester + Zn)
            if (
                a.near(i, "N", 3)
                and (b.carbonyl(i) or b.near(i, "N", 2) or b.near(i, "N"))
                and halide(j)
                and has_text(r"\bzn\b|\bzinc\b")
                and any(ester(a, c) for c in a.near(j, "C"))
            ):
                found.add(M43)

            # Baylis-Hillman / Morita-Baylis-Hillman Reaction
            if (
                aldehyde(a, i)
                and b.alcohol(i)
                and not b.carbonyl(i)
                and a.near(j, "C", 2)
                and b.near(j, "C", 2)
                and any(
                    a.carbonyl(c) or bool(a.near(c, "N", 3)) or bool(a.near(c, "S", 2))
                    for c in a.near(j, "C")
                )
                and has(r"dabco|dmap|dbu|pbu3|pme3|pph3|quinuclidine|imidazole|quinine")
            ):
                found.add(M32)

            # Benzoin Condensation (2 aldehydes -> alpha-hydroxyketone)
            if (
                aldehyde(a, i)
                and aldehyde(a, j)
                and b.carbonyl(i)
                and b.alcohol(j)
                and not b.carbonyl(j)
                and has(r"nacn|kcn|cyanide|nhc|thiazolium|imidazolium|thiamine|dbu")
            ):
                found.add(M36)

            # Stetter Reaction (aldehyde + Michael acceptor -> 1,4-dicarbonyl)
            if (
                aldehyde(a, i)
                and b.carbonyl(i)
                and not b.h[i]
                and any(
                    a.bond(j, k) == 2
                    and b.bond(j, k) == 1
                    and any(a.carbonyl(c) or bool(a.near(c, "N", 3)) for c in a.near(k, "C"))
                    for k in a.near(j, "C", 2)
                )
                and has(r"nhc|thiazolium|imidazolium|nacn|kcn|cyanide|thiamine|stetter")
            ):
                found.add(M373)

            # Hosomi-Sakurai Reaction (allylsilane -> new C-C bond, Si lost)
            if (
                (ket_or_ald(a, i) or a.carbonyl(i) or len(a.near(i, "O")) == 2 or (i in a.arom and a.alcohol(i)))
                and any(
                    (a.bond(j, k) == 2 or a.bond(k, m) == 2)
                    and (a.near(j, "Si") or a.near(m, "Si"))
                    for k in a.near(j, "C")
                    for m in a.near(k, "C")
                    if m != j
                )
                and lewis_acid()
                and not has(r"peterson")
            ):
                found.add(M192)
            # Direct allylsilane addition where j is the gamma-carbon of the allyl chain (C(m)(Si)-C(k)=C(j))
            if (
                (a.carbonyl(i) or len(a.near(i, "O")) == 2 or (i in a.arom and a.alcohol(i)))
                and any(
                    a.near(m, "Si") and not b.near(m, "Si")
                    for k in a.near(j, "C", 2)
                    for m in a.near(k, "C")
                )
                and lewis_acid()
            ):
                found.add(M192)

            # Prins Reaction (alkene + aldehyde/oxocarbenium + Lewis/Brønsted acid)
            if (
                (aldehyde(a, i) or (len(a.near(i, "O")) == 2 and not a.carbonyl(i)))
                and not b.carbonyl(i)
                and any(
                    a.bond(j, k) == 2
                    and b.bond(j, k) == 1
                    and not any(a.near(o, "Si") for z in (j, k) for o in a.near(z, "O"))
                    for k in a.near(j, "C", 2)
                )
                and (lewis_acid() or has(r"h2so4|tsoh|ptsa|tfa|acoh|h3po4|bf3|tmsotf|sncl4|ticl4"))
                and not any(a.near(m, "Si") for k in a.near(j, "C", 2) for m in a.near(k, "C"))
                and not has(r"mukaiyama|sakurai|sparteine|buli|mgbr|mgcl|grignard|boron|allylb")
            ):
                found.add(M321)

            # Rauhut-Currier Reaction (2 activated alkenes + PR3/nucleophile)
            if (
                activated_alkene(a, i)
                and activated_alkene(a, j)
                and has(r"pbu3|pme3|pph3|dbu|dabco|phosphine")
                and not has(r"baylis|hillman|pd|palladium|grubb|ru")
            ):
                found.add(M326)

            # Vicarious Nucleophilic Substitution (nitroarene + sp3 alpha-halocarbanion + base)
            if (
                i in a.arom
                and i in b.arom
                and a.h[i] > b.h[i]
                and j not in a.arom
                and not a.near(j, "C", 2)
                and halide(j)
                and not b.near(j, "Cl")
                and not b.near(j, "Br")
                and not b.near(j, "I")
                and any(a.near(n, "O", 2) and a.near(n, "O") for c in a.arom for n in a.near(c, "N"))
                and has(r"kotbu|t-?buok|naoh|koh|nah|lda|lhm?ds")
                and not has(r"cui|cubr|cucl|pd|palladium")
            ):
                found.add(M405)

    # Atom-local & elimination/rearrangement rules
    for i in common:
        if a.el[i] != "C":
            continue

        # Peterson Olefination (beta-hydroxysilane -> alkene)
        if any(
            a.alcohol(i)
            and b.bond(i, j) == 2
            and not a.bond(i, j) == 2
            and a.near(j, "Si")
            and not b.near(j, "Si")
            for j in a.near(i, "C") & common
        ):
            found.add(M307)
        if (
            a.carbonyl(i)
            and any(
                b.bond(i, j) == 2 and a.near(j, "Si") and not b.near(j, "Si")
                for j in b.near(i, "C", 2)
                if j in common
            )
        ):
            found.add(M307)

        # Barton Decarboxylation (thiohydroxamate / Barton ester -> C-H)
        if (
            any(
                a.carbonyl(c)
                and any(
                    a.near(n, "C")
                    and any(a.near(cs, "S", 2) for cs in a.near(n, "C"))
                    for o in a.near(c, "O")
                    for n in a.near(o, "N")
                )
                for c in a.near(i, "C")
                if c not in common or not b.bond(i, c)
            )
            and b.h[i] > a.h[i]
            and has(r"bu3snh|ttmss|snh|tbush|thiol|hν|hv|aibn|barton")
        ):
            found.add(M26)

        # Shapiro & Bamford-Stevens (tosylhydrazone -> alkene)
        if tosylhydrazone(i) and not b.near(i, "N"):
            if any(b.bond(i, j) == 2 and a.bond(i, j) == 1 for j in a.near(i, "C") & common):
                if has(r"n-?buli|s-?buli|t-?buli|meli|lda|tmeda") and not has(r"bamford"):
                    found.add(M357)
                elif has(r"naome|naoet|nah|na°|(?<![a-z])na(?![a-z])|koh|naoh|glycol|bamford"):
                    found.add(M23)

        # Bamford-Stevens one-pot from ketone + TsNHNH2 + Na/glycol
        if (
            a.carbonyl(i)
            and not b.near(i, "O")
            and any(b.bond(i, j) == 2 and a.bond(i, j) == 1 for j in a.near(i, "C") & common)
            and has(r"nh2nhts|tsnhnh2|tosylhydraz")
            and has(r"naome|naoet|nah|na°|(?<![a-z])na(?![a-z])|koh|naoh|glycol")
        ):
            found.add(M23)

        # Beckmann Rearrangement (oxime / nitrone -> amide/lactam)
        if (
            any(a.near(n, "O") for n in a.near(i, "N", 2))
            and b.carbonyl(i)
            and b.near(i, "N")
            and any(
                not b.bond(i, c) and b.bond(n, c) and not a.bond(n, c)
                for c in a.near(i, "C") & common
                for n in a.near(i, "N", 2) & b.near(i, "N")
            )
        ):
            found.add(M33)

        # Pummerer Rearrangement (sulfoxide -> alpha-acyloxy/hydroxy/halo sulfide)
        if (
            a.h[i] > b.h[i]
            and (b.near(i, "O") or b.near(i, "Cl") or b.near(i, "Br") or b.near(i, "S"))
            and not (a.near(i, "O") - b.near(i, "O") == set() and a.near(i, "O"))
            and any(
                (a.near(s, "O", 2) or a.near(s, "O"))
                and not b.near(s, "O", 2)
                and not b.near(s, "O")
                for s in a.near(i, "S") & b.near(i, "S")
            )
            and has(r"ac2o|tfaa|socl2|\(cocl\)2|oxalyl|anhydride|pummerer")
        ):
            found.add(M324)

        # Nicholas Reaction (propargyl alcohol/ether + Co2(CO)8 + acid -> propargylic substitution)
        if (
            a.near(i, "C", 3)
            and b.near(i, "C", 3)
            and a.near(i, "O")
            and not b.near(i, "O")
            and has(r"co2\(co\)8|dicobaltoctacarbonyl|nicholas")
            and any(not a.bond(i, j) for j in b.adj[i] if j in common and b.el[j] in ("C", "N", "O", "S"))
        ):
            found.add(M280)

        # Ester Pyrolysis (ester -> alkene at high temperature)
        if (
            not a.near(i, "C", 2)
            and any(
                not b.bond(i, o) and any(a.carbonyl(c) for c in a.near(o, "C"))
                for o in a.near(i, "O")
            )
            and any(b.bond(i, j) == 2 and a.bond(i, j) == 1 for j in a.near(i, "C") & common)
            and has(r"pyrolys|fvp|flash\s*vacuum|(?:^|[^\d])[3-8]\d\d°?c|thermolys")
            and not has(r"chugaev|xanthate|burgess|martin|cope")
        ):
            found.add(M135)

        # Ritter Reaction (nitrile + alcohol/alkene/halide + strong acid -> amide or oxazine)
        if (
            a.near(i, "N", 3)
            and (b.carbonyl(i) or any(b.bond(i, n) == 2 for n in a.near(i, "N", 3) & common))
            and has(r"h2so4|tfoh|msoh|ppa|h3po4|bf3|hno3|fecl3|ritter")
            and not has(r"oxime|nhoh")
        ):
            for n in a.near(i, "N", 3) & b.near(i, "N"):
                if any(not a.bond(n, c) and b.el[c] == "C" for c in b.near(n, "C")):
                    found.add(M334)

        # Cannizzaro Reaction (non-enolizable aldehyde + conc. base -> alcohol + acid/carboxylate)
        if (
            aldehyde(a, i)
            and ((b.alcohol(i) and not b.carbonyl(i)) or acid(b, i))
            and not any(a.h[c] > 0 for c in a.near(i, "C") if c not in a.arom)
            and has(r"naoh|koh")
            and (
                has(r"cannizzaro")
                or any(
                    k != i and aldehyde(a, k) and ((b.alcohol(k) and not b.carbonyl(k)) if acid(b, i) else acid(b, k))
                    for k in common
                )
            )
        ):
            found.add(M67)

        # Evans-Tishchenko / Tishchenko
        if (
            a.carbonyl(i)
            and b.alcohol(i)
            and not b.carbonyl(i)
            and any(
                b.carbonyl(c) and any(b.bond(c, o) == 1 for o in b.near(i, "O"))
                for o in b.near(i, "O")
                for c in b.near(o, "C")
                if c != i
            )
        ):
            if has(r"smi2|samarium"):
                found.add(M140)
            elif has(r"al\(o|tish?chenko"):
                found.add(M390)

    # Alkene-level rules (Mukaiyama Hydration, Kharasch, Sabatier-Senderens)
    for i, j in lost_pi:
        if a.bond(i, j) == 2 and b.bond(i, j) == 1:
            # Mukaiyama Hydration: alkene + Co/Mn/Fe + PhSiH3/silane + O2 -> Markovnikov alcohol
            if (
                (b.alcohol(i) or b.alcohol(j))
                and not (a.alcohol(i) or a.alcohol(j))
                and has(r"co\(acac|mn\(dpm|fe\(acac|fe\(pc|mukaiyama")
                and has(r"phsih3|et3sih|tmdso|silane|sih")
                and has(r"(?<![a-z0-9])o2(?![a-z0-9])|oxygen|air")
            ):
                found.add(M267)
            # Kharasch Radical Addition: alkene + HBr/CCl4/CBr4 + peroxide/AIBN/hv
            if (
                any(b.near(k, x) - a.near(k, x) for k in (i, j) for x in ("Br", "Cl"))
                and not has(r"nbs|bromosuccinimide|nco|ch3conhbr")
                and (
                    (has(r"hbr") and (b.h[i] > a.h[i] or b.h[j] > a.h[j]) and has(r"peroxide|benzoylperoxide|aibn|tbhp|h2o2|hν|(?<![a-z])hv(?![a-z])"))
                    or (
                        has(r"ccl4|cbr4|brccl3")
                        and has(r"peroxide|benzoylperoxide|aibn|tbhp|h2o2|hν|(?<![a-z])hv(?![a-z])|radical")
                        and any(len(b.near(c, "Cl")) + len(b.near(c, "Br")) >= 3 for k in (i, j) for c in b.near(k, "C"))
                    )
                )
            ):
                found.add(M212)
        # Sabatier-Senderens Hydrogenation: Ni + H2 reducing alkene/alkyne
        if (
            b.bond(i, j) < a.bond(i, j)
            and has_text(r"\bni\b|nickel")
            and has_text(r"\bh2\b|hydrogen")
            and not has_text(r"raney|ra-?ni|lindlar|\bpd\b|\bpt\b")
        ):
            found.add(M341)

    # Alkyne Metathesis (Mo/W carbyne / RCAM)
    if (
        has(r"alkynemetathesis|\brcam\b|mortreux|f[uü]rstner|carbyne|mo\(co\)6.*phenol|w\(=c")
        and any(b.bond(i, j) == 3 and not a.bond(i, j) for i, j in new)
    ):
        found.add(M12)
    # Intramolecular Ritter cyclization from diol/alkene + nitrile + strong acid
    if has(r"mecn|ch3cn|phcn|nitrile") and has(r"h2so4|tfoh|msoh|ppa|bf3|ritter") and not has(r"oxime|nhoh"):
        for ring in b.sixes + b.fives:
            for k, i in enumerate(ring):
                n = ring[(k + 1) % len(ring)]
                if (
                    b.el[i] == "C"
                    and b.el[n] == "N"
                    and b.bond(i, n) == 2
                    and any(b.el[o] == "O" for o in ring if o in common)
                    and not a.bond(n, ring[(k + 2) % len(ring)])
                ):
                    found.add(M334)



def extended(a, b, t, common, new, lost_pi, found):
    """Match ranks 46–75 by local bond changes and conditions."""

    def has(pattern):
        return re.search(pattern, t) is not None

    def unsaturated(g, i):
        return i in g.arom or bool(g.near(i, "C", 2))

    def leaving(i):
        return any(a.near(i, x) for x in ("Br", "Cl", "I")) or any(
            a.near(o, "S") for o in a.near(i, "O")
        )

    def allylic(i):
        return any(a.near(j, "C", 2) for j in a.near(i, "C"))

    def acyl(g, i):
        return g.carbonyl(i) and bool(g.near(i, "O") or g.near(i, "Cl"))

    pd = has("pd|palladium")
    cr = has("crcl[23]|chromous")
    peroxide = has(r"h2o2|(?<!c)ooh|acooh|peroxide|mcpba|m-cpba|peracid")
    for i, j in lost_pi:
        if b.bond(i, j) != a.bond(i, j) - 1:
            continue
        if has(r"cp2zr\(?h|cp2zrclh|cp2zrcl2.*dibal|schwartz"):
            found.add(SZ)
        if a.bond(i, j) == 2:
            if (
                has("oso4|osmiumtetroxide|k2oso")
                and has("nmo|morpholine[-n]*oxide")
                and not has("dhq|ad-mix")
                and b.alcohol(i)
                and b.alcohol(j)
            ):
                found.add(UP)
            if has("ch2i2|ich2i|ich2zn|chi2cl") and has("zn|alet3|et3al"):
                if any(
                    (b.h[k] == 2 or b.near(k, "Cl"))
                    and not (a.bond(i, k) and a.bond(j, k))
                    for k in b.near(i, "C") & b.near(j, "C")
                ):
                    found.add(SS)
    if len(new) >= 2 and has(r"co2\(co\)8|(?<![a-z])rh(?![a-z])|rhodium|rh\(|molybdenum|mo\(co\)|cobalt|co\(co\)"):
        for ring in b.fives:
            for k, i in enumerate(ring):
                if not b.carbonyl(i):
                    continue
                _, j, l, m, n = ring[k:] + ring[:k]
                if (a.bond(j, l), a.bond(m, n)) in ((3, 2), (2, 3)) and not a.bond(
                    l, m
                ):
                    found.add(PK)

    for i in common:
        if a.el[i] != "C":
            continue
        if a.alcohol(i) and a.h[i] and b.carbonyl(i) and has("dmso|dimethylsulfoxide"):
            if has("so3|sulfurtrioxide"):
                found.add(PD)
            if has("dcc|dicyclohexylcarbodiimide|edci"):
                found.add(PM)
        if a.near(i, "Si") and b.alcohol(i) and not b.near(i, "Si") and peroxide:
            found.add(FT)
        if a.h[i] and not unsaturated(a, i) and (allylic(i) or a.near(i, "C") & a.arom):
            if (
                a.h[i] > b.h[i]
                and not a.near(i, "O")
                and has("nbs|bromosuccinimide")
                and b.near(i, "Br")
                and not a.near(i, "Br")
            ):
                found.add(WZ)
        if not unsaturated(a, i) and not a.carbonyl(i) and leaving(i):
            if (
                b.near(i, "I") and not a.near(i, "I") and has("nai|ki|iodide|tbai")
            ) or (b.near(i, "Br") and a.near(i, "Cl") and has("nabr|libr|kbr")):
                found.add(FK)
        if (
            a.near(i, "C", 3)
            and b.carbonyl(i)
            and has("hgso4|hgcl2|hgbr2|hg\\(oac\\)2|hgo|hg\\(otf\\)2|mercur")
        ):
            if any(b.bond(i, j) == 1 for j in a.near(i, "C", 3)):
                found.add(KU)
        if (
            pd
            and allylic(i)
            and not unsaturated(a, i)
            and not a.carbonyl(i)
            and not has(r"(?:^|;)co(?:;|$)")
        ):
            if any(
                not b.bond(i, o) and (a.carbonyl(o2) or a.el[o2] in ("P", "S"))
                for o in a.near(i, "O")
                for o2 in a.adj[o]
                if o2 != i
            ):
                found.add(TT)
        if a.carbonyl(i):
            if (
                acyl(a, i)
                and b.carbonyl(i)
                and b.h[i]
                and pd
                and has("h2|hydrogen")
                and (a.near(i, "Cl") or has("socl2|oxalylchloride|\\(cocl\\)2"))
            ):
                found.add(RO)
            if a.h[i] and cr and has("chi3|chbr3|chcl3|chbpin|iodoform|bromoform"):
                if any(
                    any(b.near(j, x) for x in ("I", "Br", "Cl", "B"))
                    for j in b.near(i, "C", 2)
                ):
                    found.add(TA)
            if peroxide and a.h[i]:
                for j in a.near(i, "C") & a.arom:
                    if not b.bond(i, j) and (
                        b.alcohol(j) or b.near(j, "O") & b.near(i, "O")
                    ):
                        found.add(DK)
            if b.near(i, "N") and any(b.near(j, "N", 3) for j in b.near(i, "C")):
                if has(r"(?<![a-z0-9])cn(?![a-z0-9])|kcn|nacn|tmscn|hcn|cyanide") and not b.carbonyl(i):
                    found.add(ST)
        if (
            i in a.arom
            and b.alcohol(i)
            and peroxide
            and any(
                a.carbonyl(j) and a.h[j] and not b.bond(i, j) for j in a.near(i, "C")
            )
        ):
            found.add(DK)
        if a.near(i, "N") and b.near(i, "C", 2) and has("agi?2o|me[i]|ch3i|agoh"):
            if any(
                not b.bond(i, n) and len(a.near(n, "C")) >= 3 for n in a.near(i, "N")
            ):
                found.add(EL)
        if (
            a.carbonyl(i)
            and b.carbonyl(i)
            and has(r"naoh|koh|na2co3|nahco3")
            and has("h2o|aq|water")
        ):
            if a.near(i, "Cl") or has("bzcl|cbzcl|cocl|acylchloride|fmoccl"):
                if any(
                    not a.bond(i, j)
                    for j in b.near(i, "N") | b.near(i, "O")
                    if b.el[j] == "N" or not b.h[j]
                ):
                    found.add(SB)
        for j in a.near(i, "C"):
            if a.bond(i, j) == b.bond(i, j):
                continue
            if a.carbonyl(j) and not b.bond(i, j):
                if (
                    has(r"dppa|azide|nan3|(?<![a-z0-9])n3(?![a-z0-9])|ph2pon3")
                    or any(a.near(n, "N") or a.near(n, "N", 2) for n in a.near(j, "N"))
                ) and any(not a.bond(i, n) for n in b.near(i, "N")):
                    found.add(CU)
                if (
                    acyl(b, j)
                    and len(a.near(j, "C")) == 2
                    and any(
                        (leaving(k) or leaving(i) or has("br2"))
                        and b.bond(k, i)
                        and not a.bond(k, i)
                        for k in a.near(j, "C") - {i}
                    )
                ):
                    found.add(FR)

    for x, y in new:
        for i, j in ((x, y), (y, x)):
            if a.el[i] != "C" or a.el[j] != "C":
                continue
            if (
                pd
                and has("sn2me6|me6sn2|hexamethylditin")
                and leaving(i)
                and leaving(j)
            ):
                found.add(SL)
            if a.near(i, "Sn") and (leaving(j) or pd or has("cutc")):
                found.add(SL)
            if (
                leaving(i)
                and not a.carbonyl(i)
                and a.h[i] < 3
                and has(
                    "cuprate|cucl|cubr|cui|cu\\(cn\\)|cuprous|cu(cn)?li|cupric|cucn"
                )
            ):
                if (
                    a.near(j, "Cu")
                    or a.near(j, "Mg")
                    or has("mgbr|mgcl|culi|2cu\\b|2culi|cuprate")
                ) and not pd:
                    found.add(CH)
            if (
                a.carbonyl(i)
                and b.alcohol(i)
                and cr
                and (
                    leaving(j)
                    or allylic(j)
                    or any(
                        leaving(k) for l in a.near(j, "C", 3) for k in a.near(l, "C")
                    )
                )
            ):
                found.add(NH)
            if (
                a.near(i, "C", 3)
                and a.near(j, "C", 3)
                and b.near(i, "C", 3)
                and b.near(j, "C", 3)
            ):
                if has(r"cu(?:2o|br|cl|i|cn|o|so4|acac|oac|\(|,|;|$)|copper") and a.h[i] and a.h[j]:
                    found.add(GL)
            # A terminal allyl group can map in the reverse orientation.
            if (
                i in a.arom
                and allylic(j)
                and any(b.near(k, "C", 2) for k in b.near(j, "C"))
                and a.h[j] == 2
            ):
                for o in a.near(j, "O"):
                    if not b.bond(j, o) and any(
                        a.bond(m, i) == 1.5 and b.alcohol(m) for m in a.near(o, "C")
                    ):
                        found.add(CR)
            # [3,3] migration of an allyl vinyl ether or allylic ester.
            for k in a.near(i, "C", 2):
                for l in a.near(k, "C"):
                    if b.bond(l, k) != 2:
                        continue
                    # Johnson and Eschenmoser variants form the vinyl ether in situ.
                    if (
                        a.alcohol(l)
                        and not b.alcohol(l)
                        and b.bond(i, k) == 1
                        and any(
                            b.carbonyl(m) and len(a.near(m, "O")) >= 2 and a.bond(m, j)
                            for m in b.near(j, "C")
                        )
                    ):
                        found.add(CR)
                    for o in a.near(l, "O"):
                        if b.bond(l, o):
                            continue
                        for m in a.near(o, "C") - {l}:
                            if (
                                a.bond(m, j)
                                and (a.carbonyl(m) or unsaturated(a, m))
                                and (b.carbonyl(m) or (m in b.arom and b.alcohol(m)))
                            ):
                                found.add(CR)
            # Adjacent oxygenated carbons with migration of a C-C bond.
            for k in a.near(i, "C"):
                if (
                    b.carbonyl(k)
                    and not a.carbonyl(k)
                    and a.near(k, "O")
                    and a.near(i, "O")
                    and a.bond(k, j) == 1
                    and not b.bond(k, j)
                    and not b.near(i, "O")
                ):
                    found.add(PA)

    if len(new) >= 2:
        for ring in b.fives + b.sixes:
            if min(ring) < 1 or not any(b.el[i] == "N" for i in ring):
                continue
            edges = list(zip(ring, ring[1:] + ring[:1]))
            cuts = [k for k, (i, j) in enumerate(edges) if not a.bond(i, j)]
            if len(ring) == 5 and len(cuts) == 2:
                for k, u in enumerate(ring):
                    if (
                        b.el[u] == "N"
                        and a.carbonyl(ring[k - 1])
                        and a.carbonyl(ring[(k + 1) % 5])
                        and not a.bond(u, ring[k - 1])
                        and not a.bond(u, ring[(k + 1) % 5])
                        and set(ring) <= b.arom
                    ):
                        found.add(PN)
                for k in cuts:
                    if (k + 2) % 5 not in cuts:
                        continue
                    u, v, w, x, y = ring[k:] + ring[:k]
                    if a.bond(v, w) >= 2 and any(a.el[z] == "N" for z in (x, y, u)):
                        if a.bond(x, y) + a.bond(y, u) >= 3 and (
                            a.el[y] == "N" or (a.el[x] == "N" and a.el[u] == "N")
                        ):
                            found.add(HU)
            # A nitrone or azomethine ylide can form in situ from an aldehyde.
            if len(ring) == 5 and len(cuts) == 3:
                for k, y in enumerate(ring):
                    if a.el[y] != "N":
                        continue
                    _, x, v, w, u = ring[k:] + ring[:k]
                    if (
                        a.bond(v, w) == 2
                        and not a.bond(x, v)
                        and not a.bond(w, u)
                        and (
                            (a.carbonyl(x) and a.bond(y, u))
                            or (a.carbonyl(u) and a.bond(y, x))
                        )
                        and (
                            a.near(y, "O")
                            or any(acyl(a, z) for r in (u, x) for z in a.near(r, "C"))
                        )
                    ):
                        found.add(HU)
            if len(ring) == 6 and set(ring) <= b.arom:
                if len(cuts) == 3 and sum(a.bond(i, j) == 3 for i, j in edges) == 3:
                    found.add(BO)
                if len(cuts) == 2:
                    for k, i in enumerate(ring):
                        if (
                            a.el[i] == "C"
                            and len(a.near(i, "N") | a.near(i, "N", 2)) >= 2
                            and a.el[ring[k - 1]] == a.el[ring[(k + 1) % 6]] == "N"
                            and a.carbonyl(ring[(k + 2) % 6])
                            and a.carbonyl(ring[k - 2])
                        ):
                            found.add(PI)

    # The expelled dienophile is often absent from product SMILES.
    for ring in a.sixes:
        for k in range(6):
            i, j, l, m, n, o = ring[k:] + ring[:k]
            if (
                a.bond(j, l) == 2
                and a.bond(i, j) == a.bond(l, m) == a.bond(m, n) == a.bond(o, i) == 1
                and a.bond(n, o) in (1, 2)
                and b.bond(i, j) == b.bond(l, m) == 2
                and b.bond(j, l) == 1
                and not b.bond(m, n)
                and not b.bond(o, i)
                and (
                    (n not in common and o not in common)
                    or b.bond(n, o) == a.bond(n, o) + 1
                )
            ):
                found.add(RA)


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
        self.fives = [
            tuple(ids[i] for i in ring)
            for ring in mol.GetRingInfo().AtomRings()
            if len(ring) == 5
        ]
        self.sixes = [
            tuple(ids[i] for i in ring)
            for ring in mol.GetRingInfo().AtomRings()
            if len(ring) == 6
        ]

    def bond(self, i, j):
        return self.adj.get(i, {}).get(j, 0)

    def near(self, i, element, order=1):
        return {
            j
            for j, b in self.adj.get(i, {}).items()
            if b == order and self.el[j] == element
        }

    def carbonyl(self, i):
        return self.el.get(i) == "C" and bool(self.near(i, "O", 2))

    def alcohol(self, i):
        return any(self.h[o] for o in self.near(i, "O"))


def terminal_pi(a, b, center, end):
    # Mapping can exchange a methyl and a terminal methylene. Only allow
    # the swap if the other carbon has exactly the complementary H change.
    return a.bond(center, end) == 2 or (
        a.bond(center, end) == 1
        and a.h[end] == 3
        and b.h[end] == 2
        and any(
            a.h[v] == 2 and b.h.get(v) == 3 and b.bond(center, v) == 1
            for v in a.near(center, "C", 2)
        )
    )


def cycloaddition(a, b):
    # Consecutive diene/dienophile atoms in either direction around the new ring.
    for ring in b.sixes:
        if min(ring) <= 0:
            continue
        for offset in range(6):
            i, j, k, l, m, n = ring[offset:] + ring[:offset]
            if a.bond(i, n) or a.bond(l, m):
                continue
            if (
                terminal_pi(a, b, j, i)
                and terminal_pi(a, b, k, l)
                and (terminal_pi(a, b, m, n) or terminal_pi(a, b, n, m))
                and a.bond(j, k) == 1
                and b.bond(j, k) == 2
                and b.bond(i, n)
                == b.bond(l, m)
                == b.bond(m, n)
                == b.bond(i, j)
                == b.bond(k, l)
                == 1
            ):
                return True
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


def aldol_addition(a, b, i, j):
    # The olympiad category includes isolable beta-hydroxy products (Evans,
    # Mukaiyama) as well as dehydrated enones. Exclude Reformatsky donors.
    if not (a.carbonyl(i) and b.alcohol(i) and a.h[i] + len(a.near(i, "C")) == 2):
        return False
    if any(a.near(j, x) for x in ("Br", "Cl", "I", "P", "Mg", "Zn", "Sn", "B", "Si")):
        return False
    if a.h[j] > b.h[j] and any(a.carbonyl(c) and b.carbonyl(c) for c in a.near(j, "C")):
        return True
    return any(
        b.carbonyl(c) and a.near(c, "O") and b.bond(j, c) == 1
        for c in a.near(j, "C", 2)
    )


def michael_addition(a, b, i, j, t):
    # Require consumption of a conjugated C=C and retention of an acceptor.
    def activated(c):
        return (
            (a.carbonyl(c) and b.carbonyl(c))
            or (a.near(c, "N", 3) and b.near(c, "N", 3))
            or (a.el[c] in ("S", "N") and a.near(c, "O", 2) and b.near(c, "O", 2))
        )

    if not any(
        b.bond(i, k) == 1
        and any(v != i and order == 1 and activated(v) for v, order in a.adj[k].items())
        for k in a.near(i, "C", 2)
    ):
        return False
    if a.el[j] in ("O", "N", "S"):
        return (
            a.h[j] > b.h[j]
            and bool(a.near(j, "C"))
            and not any(a.carbonyl(v) for v in a.near(j, "C"))
            and not (a.el[j] == "N" and a.near(j, "O", 2))
        )
    if a.el[j] != "C":
        return False
    # Reject vinylic donors in Heck and photochemical [2+2] products.
    if j in a.arom or a.near(j, "C", 2) or a.near(j, "C", 3):
        return bool(a.near(j, "Cu") or (a.near(j, "Mg") and "cu" in t))
    # Robinson annulation consumes the donor carbonyl in the subsequent aldol.
    if any(
        a.carbonyl(c)
        and b.near(c, "C", 2)
        and (i, j) in b.ring_edges
        and any(
            not a.bond(c, v) and any(b.carbonyl(w) for w in b.near(v, "C"))
            for v in b.near(c, "C", 2)
        )
        for c in a.near(j, "C")
    ):
        return True
    if a.h[j] > b.h[j] and any(activated(c) for c in a.adj[j] if a.bond(j, c) == 1):
        return True
    return bool(
        a.near(j, "Cu")
        or (a.near(j, "Mg") and "cu" in t)
        or re.search(r"2culi|2cu\(cn\)li2", t)
        and len(a.adj[j]) <= 1
    )


def classify(lhs, rhs, description):
    text = description.lower().replace("−", "-").replace("–", "-")
    explicit = {name for name, pat in NAMES.items() if re.search(pat, text)}
    if "retro" in text:
        explicit.difference_update((DA, MI, AL))
    if HW in explicit:
        explicit.discard(WI)
    for specific, general in [(S92, S161), (S16, HU), (S167, GL)]:
        if specific in explicit:
            explicit.discard(general)
    found = set(explicit)
    if lhs is None or rhs is None:
        return found, explicit
    a, b = Graph(lhs), Graph(rhs)
    t = re.sub(r"\s+", "", text)
    common = {i for i in b.el if i > 0 and b.el[i] == a.el.get(i)}
    new = [
        (i, j)
        for i in common
        for j in b.adj[i]
        if j in common and j > i and not a.bond(i, j)
    ]
    lost_pi = [
        (i, j)
        for i in common
        if a.el[i] == "C"
        for j, order in a.adj[i].items()
        if order in (2, 3)
        and a.el[j] == "C"
        and j > i
        and j in common
        and b.bond(i, j) < order
    ]
    # Several "Stille-Kelly" annotations describe only preparation of the
    # organotin partner. Require C-C formation if the product gains a C-Sn bond.
    if SL in explicit and any(
        b.near(i, "Sn") and not a.near(i, "Sn") for i in common if b.el[i] == "C"
    ):
        if not any(a.el[i] == a.el[j] == "C" for i, j in new):
            explicit.remove(SL)
            found.remove(SL)
    # Catalysts also occur in ozone workups, azide reductions, etc.
    if LI in explicit and not any(
        a.bond(i, j) == 3 and b.bond(i, j) == 2 for i, j in lost_pi
    ):
        explicit.discard(LI)
        found.discard(LI)
    if len(new) >= 2 and cycloaddition(a, b):
        found.add(DA)

    if (
        re.search(r"dmso|dimethylsulfoxide|me2so|\(ch3\)2so", t)
        and re.search(
            r"oxalylchloride|\(cocl\)2|clcococl|c2o2cl2|\(clco\)2|tfaa|trifluoroaceticanhydride|cocl2|cloc-cocl",
            t,
        )
        and any(
            a.el[i] == "C" and a.h[i] and a.alcohol(i) and b.carbonyl(i) for i in common
        )
    ):
        found.add(SW)

    if re.search(r"\bo3\b|\bozone\b", text) and any(
        a.el[i] == "C"
        and a.el[j] == "C"
        and order in (1.5, 2, 3)
        and (
            j not in common
            or not b.bond(i, j)
            or (
                order == 2
                and a.h[j] == 2
                and b.h[j] == 3
                and b.carbonyl(i)
                and any(k not in common and a.h[k] == 3 for k in a.near(i, "C"))
            )
        )
        and (b.carbonyl(i) or b.alcohol(i) or len(b.near(i, "O")) >= 2)
        for i in common
        for j, order in a.adj[i].items()
    ):
        found.add(OZ)

    peracid = re.search(
        r"cpba|peracetic|perbenzoic|peroxyacid|peroxybenzoic|co3h|coooh|acooh|mcpb|peracid",
        t,
    )
    # Symmetric polyenes can map onto a different Kekulé arrangement.
    if peracid and any(
        b.bond(i, j) == 1
        and a.bond(i, j) == 1
        and a.near(i, "C", 2)
        and a.near(j, "C", 2)
        and any(
            not a.bond(i, o) and not a.bond(j, o)
            for o in b.near(i, "O") & b.near(j, "O")
        )
        for i in common
        if a.el[i] == "C"
        for j in a.near(i, "C")
        if j in common
    ):
        found.add(PR)
    for i, j in lost_pi:
        if (
            a.bond(i, j) == 3
            and b.bond(i, j) == 2
            and re.search(r"pd[-/·]?(?:caco3|baso4)", t)
            and re.search("quinoline|pb|lindlar", t)
        ):
            found.add(LI)
        if a.bond(i, j) != 2 or b.bond(i, j) != 1:
            continue
        if (
            any(
                not a.bond(i, o) and not a.bond(j, o)
                for o in b.near(i, "O") & b.near(j, "O")
            )
            and peracid
        ):
            found.add(PR)
        if (
            (
                re.search(
                    r"(?<!na)bh3(?!cn)|b2h6|9-?bbn|sia2bh|thexylborane|ipc2bh|borane|bhcat|hbpin|disiamyl",
                    t,
                )
                or ("nabh4" in t and "bf3" in t)
            )
            and re.search(r"h2o2|peroxide|nabo[34]|naobo3|perborate|me3no|na2cr2o7", t)
            and any(
                (b.alcohol(c) and not a.alcohol(c))
                or (b.carbonyl(c) and re.search("pdc|cro3|jones|na2cr2o7|dess", t))
                or any(
                    (c, o) in b.ring_edges
                    and not a.bond(c, o)
                    and any(b.carbonyl(v) for v in b.near(o, "C"))
                    for o in b.near(c, "O")
                )
                for c in (i, j)
            )
        ):
            found.add(BR)

    for edge in new:
        for i, j in (edge, edge[::-1]):
            if b.el[i] != "C":
                continue
            order = b.bond(i, j)
            if order == 1 and michael_addition(a, b, i, j, t):
                found.add(MI)
            if b.el[j] == "O" and order == 1:
                if b.carbonyl(i) and a.carbonyl(i):
                    continue
                # A phenolate or alkoxide attacks an sp3 C-X / C-OSO2R.
                leaving = any(a.near(i, x) for x in ("Br", "Cl", "I")) or any(
                    a.near(o, "S") for o in a.near(i, "O")
                )
                if (
                    leaving
                    and i not in a.arom
                    and not a.near(i, "C", 2)
                    and not a.near(i, "C", 3)
                    and i not in b.arom
                    and a.h[i]
                    and not a.carbonyl(i)
                    and len(b.near(j, "C")) == 2
                    and not any(b.carbonyl(c) for c in b.near(j, "C"))
                    and a.near(j, "C")
                    and (len(a.adj[j]) == 1 or a.near(j, "Na") or a.near(j, "K"))
                    and re.search(
                        r"nah(?!(?:co|so|po))|koh|naoh|k3po4|kotbu|lioh|ag2co3|tbaoh|csf|nanh2|n-?buli|lda|tmg|tbaf|k2co3|cs2co3|na2co3|bu[ln]i|kh\b|hm[dt]s|ag2o|naome|naoet|t-?buok|kotu?bu|proton.sponge|et3n|dipea|dbu",
                        t,
                    )
                ):
                    found.add(WE)
            if b.el[j] != "C":
                continue
            if (
                order == 2
                and (a.carbonyl(i) or len(a.near(i, "O")) == 2)
                and not b.carbonyl(i)
            ):
                phosphorus = a.near(j, "P") | a.near(j, "P", 2)
                if (
                    HW in found
                    or any(
                        len(a.near(p, "O")) >= 2 and a.near(p, "O", 2)
                        for p in phosphorus
                    )
                    or re.search(
                        r"phosphonate|\((?:me|et|ipr)o\)2p|po\(o(?:me|et)\)2|still.gennari",
                        t,
                    )
                ):
                    found.add(HW)
                elif (
                    any(len(a.near(p, "C")) >= 3 for p in phosphorus)
                    or any(
                        a.el[p] == "P"
                        and a.near(p, "C", 2)
                        and len(a.near(p, "C")) >= 3
                        for p in a.el
                    )
                    or re.search(
                        r"ph3p(?:=|ch)|pph3(?:br|cl|i|\+)|ph3p\+|phosphoranylidene|phosphoniumylide",
                        t,
                    )
                ):
                    found.add(WI)
                elif (
                    (
                        any(
                            a.carbonyl(c)
                            and b.carbonyl(c)
                            and a.h[c] + len(a.near(c, "C")) == 2
                            for c in a.near(j, "C")
                        )
                        and not phosphorus
                        and not re.search(
                            r"phospho|ph3p|pph3|julia|so2ph|tmsch|peterson", t
                        )
                    )
                    and a.carbonyl(i)
                    and a.h[j] >= 2
                    and len(a.near(j, "C")) <= 2
                    and a.h[i] + len(a.near(i, "C")) == 2
                ):
                    found.add(AL)
            if order != 1:
                continue
            if aldol_addition(a, b, i, j) and not re.search(
                r"reformatsky|barbier|smi2|pinacol", t
            ):
                found.add(AL)
            if (
                a.near(j, "Mg") or re.search(r"mg(?:br|cl|i)\b|grignard", t)
            ) and not re.search(
                r"cu[i(]|cucl|cubr|cucn|cu\(cn\)|ipc2?bome|b\(ome\)3", t
            ):
                if (
                    (a.carbonyl(i) and b.alcohol(i))
                    or (
                        b.carbonyl(i)
                        and (
                            a.near(i, "N", 3)
                            or a.carbonyl(i)
                            and (a.near(i, "N") or a.near(i, "Cl") or a.near(i, "O"))
                        )
                    )
                    or any(
                        a.near(i, "O") & a.near(k, "O")
                        and b.alcohol(k)
                        and not b.near(i, "O")
                        for k in a.near(i, "C")
                    )
                ):
                    found.add(GR)
            if (
                a.near(i, "C", 3)
                and b.near(i, "C", 3)
                and (
                    a.h[i] or (a.near(i, "Si") and re.search("tba[f]|csf|kf|k2co3", t))
                )
                and (j in a.arom or a.near(j, "C", 2))
                and re.search(r"pd|palladium", t)
                and (
                    any(a.near(j, x) for x in ("I", "Br", "Cl"))
                    or any(a.near(o, "S") or a.near(o, "P") for o in a.near(j, "O"))
                )
            ):
                found.add(SO)
            if (
                i in a.arom
                and i in b.arom
                and a.h[i]
                and j not in b.arom
                and all(v == 1 for v in b.adj[j].values())
                and (
                    any(a.near(j, x) for x in ("Br", "Cl", "I", "O"))
                    or a.near(j, "C", 2)
                )
                and re.search(
                    r"alcl3|albr3|bf3|sncl4|ticl4|febr3|fecl3|h2so4|tfoh|cf3so3h|zncl2|inotf|msoh|ptsa|tsoh|h3po4",
                    t,
                )
            ):
                found.add(FC)

    # Esterification may map either acid or alcohol O to the ester O.
    if re.search(
        r"h2so4|(?<![a-z])hcl(?![a-z0-9])|tsoh|sulfuric\s*acid|p-tsa|ptsa|me?so3h|accl|acetyl chloride|h\+",
        text,
    ) and not re.search(r"socl2|cocl|edc|dcc|diazo|ch2n2|chn2", t):
        for i in common:
            if not (a.carbonyl(i) and a.alcohol(i) and b.carbonyl(i)):
                continue
            for o in b.near(i, "O"):
                for c in b.near(o, "C") - {i}:
                    if b.carbonyl(c) or (a.bond(o, c) and a.bond(i, o)):
                        continue
                    if a.alcohol(c) or (
                        (c not in common or b.h[c] == 3 and "meoh" in t)
                        and re.search(
                            r"meoh|etoh|proh|buoh|methanol|ethanol|alcohol", t
                        )
                    ):
                        found.add(FI)

    # A cycloaddition may contain the same local motif as a conjugate addition.
    if DA in found and MI not in explicit:
        found.discard(MI)
    if {WI, HW} & found and AL not in explicit:
        found.discard(AL)
    additional(a, b, t, common, new, lost_pi, found)
    extended(a, b, t, common, new, lost_pi, found)
    easy(a, b, t, common, new, found)
    simple(a, b, t, common, new, lost_pi, found)
    remaining_simple(a, b, t, common, new, lost_pi, found)
    medium(a, b, text, t, common, new, lost_pi, found, explicit)
    # Disambiguate specific vs overlapping general rules unless explicitly named.
    if DK in found and L19 not in explicit:
        found.discard(L19)
    if L342 in found and WA not in explicit:
        found.discard(WA)
    if L227 in found and GR not in explicit:
        found.discard(GR)
    if L277 in found and HE not in explicit:
        found.discard(HE)
    if S346 in found and CO not in explicit:
        found.discard(CO)
    if HU in found:
        if MN not in explicit:
            found.discard(MN)
        if MI not in explicit:
            found.discard(MI)
    if FA in found and FC not in explicit:
        found.discard(FC)
    if M102 in found and L332 not in explicit:
        found.discard(L332)
    if M357 in found and M23 not in explicit:
        found.discard(M23)
    if M266 in found and AL not in explicit:
        found.discard(AL)
    if M307 in found and WI not in explicit:
        found.discard(WI)
    if (M192 in found or M266 in found) and M321 not in explicit:
        found.discard(M321)
    if M327 in found and GR not in explicit:
        found.discard(GR)
    if M140 in found and M390 not in explicit:
        found.discard(M390)
    if M373 in found and MI not in explicit:
        found.discard(MI)
    if M377 in found and KN not in explicit:
        found.discard(KN)
    advanced(a, b, text, t, common, new, lost_pi, found, explicit)
    # Remove Williamson Ether Synthesis completely per user request
    found.discard(WE)
    explicit.discard(WE)
    return found | explicit, explicit


NAMES.update(ADV_NAMES)
NAMES.pop(WE, None)
