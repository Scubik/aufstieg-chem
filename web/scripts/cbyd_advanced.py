"""Level 4 ("4. Сложные") named reactions: names and chemical rules.

Loaded by cbyd_reactions.py so the existing rules stay readable.
Covers all remaining non-synonym Level 4 entries from the VsOSH spreadsheet.
"""

import re

# Constants for every distinct Level 4 rule
ADV_NAMES = {
    "[1,2]-Wittig Rearrangement": r"1,2\W*wittig\W*rearr",
    "[2,3]-Wittig Rearrangement": r"(?:2,3\W*)?wittig\W*rearr",
    "Achmatowicz Reaction": r"\bachmatowicz\b",
    "Babler-Dauben Oxidation": r"\bbabler\b|\bdauben\W*oxid",
    "Baker-Venkataraman Rearrangement": r"baker\W*venkataraman",
    "Bamberger Rearrangement": r"\bbamberger\b",
    "Bargellini Reaction": r"\bbargellini\b",
    "Bartoli Indole Synthesis": r"\bbartoli\b",
    "Barton Reaction": r"\bbarton\W*(?:reaction|nitrite)\b",
    "Barton-Kellogg Reaction": r"barton\W*kellogg",
    "Barton-Zard Reaction": r"barton\W*zard",
    "Benzidine Rearrangement": r"benzidine\W*rearr",
    "Benzilic Acid Rearrangement": r"benzilic\W*acid\W*rearr",
    "Bergman Cyclization": r"bergman\W*cycl",
    "Betti Reaction": r"\bbetti\W*reaction\b",
    "Biginelli Reaction": r"\bbiginelli\b",
    "Bischler-Napieralski Reaction": r"bischler\W*napieralski",
    "Boekelheide rearrangement": r"\bboekelheide\b",
    "Boger Pyridine Synthesis": r"boger\W*pyridine",
    "Bogert-Cook Synthesis": r"bogert\W*cook",
    "Bohlmann-Rahtz Pyridine Synthesis": r"bohlmann\W*rahtz",
    "Bradsher Cyclization": r"\bbradsher\b",
    "Brook Rearrangement": r"\bbrook\W*rearr",
    "Brown Asymmetric Allylation": r"brown\W*(?:asymmetric\W*)?allyl",
    "Bucherer-Bergs Reaction": r"bucherer\W*bergs",
    "Buchner Ring Expansion": r"buchner\W*(?:ring|expans|reaction)",
    "Büchner-Curtius-Schlotterbeck Reaction": r"schlotterbeck",
    "Cadogan-Sundberg Indole Synthesis": r"cadogan\W*sundberg|\bcadogan\W*indole",
    "Chan Rearrangement": r"\bchan\W*rearr",
    "Charette Asymmetric Cyclopropanation": r"\bcharette\b",
    "Chichibabin Pyridine Synthesis": r"chichibabin\W*pyridine",
    "Conia-Ene Reaction": r"conia\W*ene",
    "Conrad-Limpach Synthesis": r"conrad\W*limpach",
    "Cope Rearrangement": r"(?<!oxy-)(?<!oxy )\bcope\W*rearr",
    "Corey-Bakshi-Shibata Reduction": r"corey\W*bakshi\W*shibata|\bcbs\W*(?:reduc|cat)",
    "Dakin-West Reaction": r"dakin\W*west",
    "Danheiser Annulation": r"danheiser\W*annul",
    "Danheiser Benzannulation": r"danheiser\W*benzannul",
    "De Kimpe Aziridine Synthesis": r"de\W*kimpe",
    "De Mayo Reaction": r"de\W*mayo",
    "Delépine Reaction": r"del[eé]pine",
    "Demjanov Rearrangement": r"(?<!tiffeneau-)(?<!tiffeneau )\bdemjanov\b",
    "Doebner-Miller Reaction": r"doebner\W*miller",
    "Doering-LaFlamme Allene Synthesis": r"doering\W*laflamme",
    "Ene Reaction": r"(?<!conia-)(?<!conia )\b(?:alder\W*)?ene\W*(?:reaction|cycl)",
    "Enyne Metathesis": r"enyne\W*metathesis",
    "Eschenmoser Fragmentation": r"eschenmoser\W*frag",
    "Eschenmoser Sulfide Contraction": r"eschenmoser\W*sulfide|sulfide\W*contract",
    "Eschenmoser-Claisen Rearrangement": r"eschenmoser\W*claisen",
    "Evans Asymmetric Aldol Addition": r"evans\W*(?:asym\w*\W*)?aldol",
    "Evans-Mislow Rearrangement": r"evans\W*mislow|mislow\W*evans",
    "Evans-Saksena Reduction": r"evans\W*saksena",
    "Feist-Bénary Synthesis": r"feist\W*b[eé]nary",
    "Fischer Indole Synthesis": r"fischer\W*indol",
    "Forster-Decker Amine Synthesis": r"forster\W*decker",
    "Friedländer Quinoline Synthesis": r"friedl[aä]e?nder",
    "Fries Rearrangement": r"\bfries\W*rearr",
    "Fritsch-Buttenberg-Wiechell Rearrangement": r"fritsch\W*buttenberg|\bfbw\W*rearr",
    "Fujimoto-Belleau Reaction": r"fujimoto\W*belleau",
    "Fukuyama Indole Synthesis": r"fukuyama\W*indol",
    "Gabriel Synthesis": r"\bgabriel\W*(?:synth|amine)",
    "Gassman Indole Synthesis": r"\bgassman\b",
    "Gewald Reaction": r"\bgewald\b",
    "Grieco Dehydration": r"\bgrieco\b",
    "Griesbaum Coozonolysis": r"\bgriesbaum\b",
    "Grob Fragmentation": r"\bgrob\W*frag",
    "Hanessian-Hullar Reaction": r"hanessian\W*hullar",
    "Hantzsch Dihydropyridine Synthesis (Pyridine Synthesis)": r"hantzsch\W*(?:dihydro)?pyridine",
    "Hantzsch Thiazole Synthesis": r"hantzsch\W*thiazole",
    "Hemetsberger-Knittel Indole Synthesis": r"hemetsberger|knittel",
    "Hofmann-Löffler-Freytag Reaction": r"l[oö]ffler\W*freytag|\bhlf\b",
    "Ireland-Claisen Rearrangement": r"ireland\W*claisen",
    "Jacobsen-Katsuki Epoxidation": r"jacobsen\W*(?:katsuki\W*)?epox",
    "Japp-Klingemann Reaction": r"japp\W*klingemann",
    "Jocic Reaction": r"\bjocic\b",
    "Johnson-Claisen Rearrangement": r"johnson\W*claisen",
    "Julia Olefination": r"\bjulia\W*(?:lythgoe\W*)?olefin",
    "Keck Asymmetric Allylation": r"\bkeck\W*(?:asym\w*\W*)?allyl",
    "Kindler Reaction": r"(?<!willgerodt-)(?<!willgerodt )\bkindler\W*reaction\b",
    "Knorr Pyrrole Synthesis": r"knorr\W*pyrrol",
    "Knorr Quinoline Synthesis": r"knorr\W*quinolin",
    "Kowalski Ester Homologation": r"\bkowalski\b",
    "Larock Indole Synthesis": r"\blarock\b",
    "Leimgruber-Batcho Indole Synthesis": r"leimgruber|batcho",
    "Leuckart Thiophenol Reaction": r"leuckart\W*thiophenol",
    "Madelung Indole Synthesis": r"\bmadelung\b",
    "Maitland-Japp Reaction": r"maitland\W*japp",
    "Mallory Reaction": r"\bmallory\W*(?:reaction|cycl|photocycl)",
    "Malonic Ester Synthesis": r"malonic\W*ester",
    "Markó-Lam Deoxygenation": r"mark[oó]\W*lam",
    "Meisenheimer Rearrangement": r"\bmeisenheimer\b",
    "Meyer-Schuster Rearrangement": r"meyer\W*schuster",
    "Myers Asymmetric Alkylation": r"myers\W*(?:asym\w*\W*)?alkyl",
    "Myers-Saito Cyclization": r"myers\W*saito",
    "Nametkin Rearrangement": r"\bnametkin\b",
    "Narasaka-Prasad Reduction": r"narasaka\W*prasad",
    "Nazarov Cyclization": r"\bnazarov\b",
    "Neber Rearrangement": r"\bneber\b",
    "Nenitzescu Indole Synthesis": r"\bnenitzescu\b",
    "Newman-Kwart Rearrangement": r"newman\W*kwart",
    "Noyori Asymmetric Hydrogenation": r"\bnoyori\b",
    "O'Donnell Amino Acid Synthesis": r"o'?donnell",
    "Olefin Metathesis": r"\bolefin\W*metathesis\b|\bgrubbs\W*reaction\b",
    "Overman Rearrangement": r"overman\W*rearr",
    "Oxy-Cope Rearrangement": r"oxy\W*cope",
    "Passerini Reaction": r"\bpasserini\b",
    "Payne Rearrangement": r"payne\W*rearr",
    "Pechmann Condensation": r"\bpechmann\b",
    "Petasis Reaction": r"(?<!tebbe-)(?<!tebbe )\bpetasis\W*(?:reaction|boron|olefin|methylen|mannich)",
    "Petasis-Ferrier Rearrangement": r"petasis\W*ferrier",
    "Petrenko-Kritschenko Piperidone Synthesis": r"petrenko\W*kritschenko",
    "Pfitzinger Reaction": r"\bpfitzinger\b",
    "Piancatelli Rearrangement": r"\bpiancatelli\b",
    "Pictet-Spengler Reaction": r"pictet\W*spengler",
    "Polonovski-Potier Reaction": r"polonovsk[iy]\W*(?:potier)?",
    "Pomeranz-Fritsch Reaction": r"pomeranz\W*fritsch",
    "Prévost Reaction": r"\bpr[eé]vost\b",
    "Pschorr Reaction": r"\bpschorr\b",
    "Ramberg-Bäcklund Reaction": r"ramberg\W*b[aä]cklund",
    "Retro-Aldol Reaction": r"retro\W*aldol",
    "Robinson-Gabriel Synthesis": r"robinson\W*gabriel",
    "Rupe Rearrangement": r"\brupe\W*rearr",
    "Sandmeyer Isatin Synthesis": r"sandmeyer\W*isatin",
    "Schlosser Modification": r"\bschlosser\b",
    "Schmidt Reaction": r"\bschmidt\W*(?:reaction|rearr)",
    "Scholl Reaction": r"\bscholl\W*(?:reaction|oxid|cycl)",
    "Semi-Pinacol Rearrangement": r"semi\W*pinacol",
    "Semmler-Wolff Reaction": r"semmler\W*wolff",
    "Sharpless Aminohydroxylation": r"sharpless\W*(?:asym\w*\W*)?aminohydrox",
    "Sharpless Asymmetric Dihydroxylation": r"sharpless\W*(?:asym\w*\W*)?dihydrox|\bad\W*mix",
    "Sharpless Epoxidation": r"sharpless\W*(?:asym\w*\W*)?epox",
    "Shi Epoxidation": r"\bshi\W*(?:asym\w*\W*)?epox|\bshi\W*cat",
    "Skraup Quinoline Synthesis": r"\bskraup\b",
    "Smiles Rearrangement": r"\bsmiles\W*rearr",
    "Staudinger Reaction": r"staudinger\W*(?:ligation|reaction)",
    "Stevens Rearrangement": r"\bstevens\W*rearr",
    "Stollé Synthesis": r"\bstoll[eé]\b",
    "Stork Enamine Reaction": r"stork\W*enamine",
    "Stork-Danheiser transposition": r"stork\W*danheiser",
    "Thorpe-Ziegler Reaction": r"thorpe\W*ziegler",
    "Tiffeneau-Demjanov Rearrangement": r"tiffeneau\W*demjanov",
    "Ugi Reaction": r"\bugi\W*(?:reaction|coupling|4cr|four)",
    "Van Leusen Imidazole Synthesis": r"van\W*leusen\W*imidazol",
    "Van Leusen Oxazole Synthesis": r"van\W*leusen\W*oxazol",
    "Van Leusen Reaction": r"van\W*leusen(?!\W*(?:imidazol|oxazol))",
    "Weiss-Cook Condensation": r"weiss\W*cook",
    "Wharton Reaction": r"\bwharton\b",
    "Willgerodt-Kindler Reaction": r"willgerodt\W*kindler",
    "Wolff Rearrangement": r"\bwolff\W*rearr",
    "Woodward cis -Hydroxylation": r"woodward\W*(?:cis\W*)?hydrox",
    "Woodward Reaction": r"\bwoodward\W*reaction\b",
    "Wulff-Dötz Reaction": r"wulff\W*d[oö]tz|\bd[oö]tz\b",
    "Zincke Reaction": r"\bzincke\b",
    # Level 5 ("5. Очень сложные") remaining 16 distinct entries (+5 synonyms in namedReactions.ts)
    "Arndt-Eistert Synthesis": r"arndt\W*eistert",
    "Butlerov Formose Reaction": r"butlerov|formose",
    "Catellani Reaction": r"\bcatellani\b",
    "Corey-Seebach Reaction": r"corey\W*seebach",
    "Directed ortho Metalation": r"directed\W*ortho\W*metal|\bdom\b",
    "Gattermann Reaction": r"\bgattermann\b(?!\W*koch)",
    "Lebedev Synthesis": r"\blebedev\b",
    "Lobry-de Bruyn-van Ekenstein Rearrangement": r"lobry\W*de\W*bruyn|ekenstein",
    "Markovnikov's Rule": r"markovnikov",
    "Norrish Reaction": r"\bnorrish\b",
    "Nucleophilic Substitution (S N 1 / S N 2)": r"\bsn[12]\b.*substit|nucleophilic\W*substitution",
    "Ring Opening Metathesis (Polymerization)": r"\bromp\b|ring\W*opening\W*metathesis",
    "Robinson Annulation": r"robinson\W*annul",
    "Saytzeff's Rule": r"saytzeff|zaitsev",
    "Seebach Umpolung": r"seebach\W*umpolung",
    "Torgov Synthesis": r"\btorgov\b",
}

A_SHAD = "Sharpless Asymmetric Dihydroxylation"
A_SHEP = "Sharpless Epoxidation"
A_SHAM = "Sharpless Aminohydroxylation"
A_SHI = "Shi Epoxidation"
A_JAC = "Jacobsen-Katsuki Epoxidation"
A_CBS = "Corey-Bakshi-Shibata Reduction"
A_NOY = "Noyori Asymmetric Hydrogenation"
A_JC = "Johnson-Claisen Rearrangement"
A_IC = "Ireland-Claisen Rearrangement"
A_EC = "Eschenmoser-Claisen Rearrangement"
A_PS = "Pictet-Spengler Reaction"
A_BN = "Bischler-Napieralski Reaction"
A_GRD = "Grieco Dehydration"
A_VL = "Van Leusen Reaction"
A_ACH = "Achmatowicz Reaction"
A_BA = "Brown Asymmetric Allylation"
A_KA = "Keck Asymmetric Allylation"
A_MY = "Myers Asymmetric Alkylation"
A_EA = "Evans Asymmetric Aldol Addition"
A_NP = "Narasaka-Prasad Reduction"
A_JUL = "Julia Olefination"
A_NAZ = "Nazarov Cyclization"
A_FI = "Fischer Indole Synthesis"
A_WOL = "Wolff Rearrangement"
A_GAB = "Gabriel Synthesis"
A_FRI = "Fries Rearrangement"
A_MS = "Meyer-Schuster Rearrangement"
A_RB = "Ramberg-Bäcklund Reaction"
A_PAS = "Passerini Reaction"
A_UGI = "Ugi Reaction"
A_BIG = "Biginelli Reaction"
A_PEC = "Pechmann Condensation"
A_MAL = "Malonic Ester Synthesis"
A_OM = "Olefin Metathesis"
A_EM = "Enyne Metathesis"
A_OVE = "Overman Rearrangement"
A_HLF = "Hofmann-Löffler-Freytag Reaction"
A_PET = "Petasis Reaction"
A_OXC = "Oxy-Cope Rearrangement"
A_COP = "Cope Rearrangement"


def advanced(a, b, text, t, common, new, lost_pi, found, explicit):
    """Chemical rules for Level 4 ("4. Сложные") reactions."""

    def has(pattern):
        return re.search(pattern, t) is not None

    def has_text(pattern):
        return re.search(pattern, text) is not None

    def halide(i):
        return any(a.near(i, x) for x in ("Cl", "Br", "I"))

    def leaving(i):
        return halide(i) or any(a.near(o, "S") for o in a.near(i, "O"))

    def ket_or_ald(g, i):
        return g.carbonyl(i) and g.h[i] + len(g.near(i, "C")) == 2

    def aldehyde(g, i):
        return g.carbonyl(i) and g.h[i] == 1 and len(g.near(i, "C")) == 1

    # 1. Alkene oxidations & reductions
    for i, j in lost_pi:
        if a.bond(i, j) == 2 and b.bond(i, j) == 1:
            # Sharpless Asymmetric Dihydroxylation
            if b.alcohol(i) and b.alcohol(j) and (
                has(r"ad-?mix|dhqd|dhq\)2|\(dhq|k2oso4.*(?:dhq|quin)|oso4.*(?:dhq|quin)")
            ):
                found.add(A_SHAD)
            # Sharpless Aminohydroxylation
            if (
                ((b.alcohol(i) and b.near(j, "N")) or (b.alcohol(j) and b.near(i, "N")))
                and has(r"oso4|k2oso")
                and has(r"chloramine|tsncl|bocncl|cbzncl|dhq|dhqd|ad-?mix")
            ):
                found.add(A_SHAM)
            # Epoxidations: Sharpless / Shi / Jacobsen-Katsuki
            if b.near(i, "O") & b.near(j, "O"):
                if has(r"dipt|\(\+\)-?det|\(-\)-?det|tartrate") and has(r"ti\(oi-?pr\)|tioipr") and has(r"tbhp|t-?buooh|chp|cumenehydroperoxide|phc\(me\)2ooh|ooh"):
                    found.add(A_SHEP)
                if has(r"shicat|shiepox|fructose.*oxone|oxone.*shicat"):
                    found.add(A_SHI)
                if has(r"jacobsen|mn-?salen|mnsalen|katsuki|salen.*mn"):
                    found.add(A_JAC)

    # 2. Carbonyl asymmetric reductions & olefinations
    # Guard Nazarov against firing on unrelated acid-catalyzed carbonyls unless structural match holds
    # Also guard Malonic Ester against non-alkene substitution with K2CO3 if already matched by another alkylation
    for i in common:
        if a.el[i] != "C":
            continue
        # CBS Reduction (oxazaborolidine + borane)
        if (
            ket_or_ald(a, i)
            and b.alcohol(i)
            and not b.carbonyl(i)
            and has(r"(?<![a-z])cbs(?![a-z])|oxazaborolidin|me-?cbs")
            and has(r"bh3|b2h6|borane|catecholborane|hbcat")
        ):
            found.add(A_CBS)
        # Noyori Asymmetric Hydrogenation (Ru-BINAP/TsDPEN + H2 or HCO2H)
        if (
            (a.carbonyl(i) and b.alcohol(i) and not b.carbonyl(i))
            and has(r"noyori|ru.*binap|ru.*tsdpen|tsdpen.*ru")
            and has_text(r"\bh2\b|hydrogen|hco2h|hcooh|formic")
        ):
            found.add(A_NOY)
        # Grieco Dehydration (alcohol -> alkene via ArSeCN + PBu3 + H2O2)
        if (
            a.alcohol(i)
            and not b.near(i, "O")
            and b.near(i, "C", 2) - a.near(i, "C", 2)
            and has(r"secn|o-?no2phsecn|ono2phsecn|grieco")
            and has(r"pbu3|bu3p|pph3|ph3p")
        ):
            found.add(A_GRD)
        # Achmatowicz Reaction (furfuryl alcohol -> dihydropyranone)
        if (
            i in a.arom
            and any(a.el[o] == "O" for o in a.adj[i])
            and not (i in b.arom)
            and any(a.alcohol(c) for c in a.near(i, "C"))
            and has(r"mcpba|m-cpba|br2|nbs|peracid|vo\(acac")
            and any(b.carbonyl(k) for k in common if b.el[k] == "C" and k in a.arom)
        ):
            found.add(A_ACH)
        # Van Leusen (TosMIC + carbonyl -> nitrile)
        if (
            a.carbonyl(i)
            and not b.carbonyl(i)
            and any(b.near(c, "N", 3) for c in b.near(i, "C"))
            and has(r"tosmic|tosc?h2nc|van\W*leusen")
        ):
            found.add(A_VL)
        # Narasaka-Prasad syn-1,3-diol reduction
        if (
            ket_or_ald(a, i)
            and b.alcohol(i)
            and not b.carbonyl(i)
            and has(r"et2bome|bu2bome|narasaka|prasad")
            and has(r"nabh4|borohydride")
        ):
            found.add(A_NP)
        # Petasis methylenation (Cp2TiMe2)
        if (
            a.carbonyl(i)
            and any(b.h[j] == 2 for j in b.near(i, "C", 2))
            and has(r"cp2time2|cp2ti\(ch3\)2|petasis")
        ):
            found.add(A_PET)
        # Wolff Rearrangement (alpha-diazoketone -> carboxylic acid/ester/amide)
        if (
            a.carbonyl(i)
            and any(a.near(c, "N", 2) for c in a.near(i, "C"))
            and not b.carbonyl(i)
            and any(b.carbonyl(c) and (b.near(c, "O") or b.near(c, "N")) for c in a.near(i, "C"))
            and has(r"ag2o|agbz|ag\(o|hν|(?<![a-z])hv(?![a-z])|rh2|wolff")
        ):
            found.add(A_WOL)
        # Meyer-Schuster (propargyl alcohol -> enone/enal)
        if (
            a.near(i, "C", 3)
            and b.carbonyl(i)
            and any(a.alcohol(c) and b.bond(c, j) == 2 for c in a.near(i, "C", 3) for j in b.near(c, "C", 2))
            and has(r"h2so4|tsoh|ptsa|tfa|vo\(|mo\(|re\(|au\(|ag\(|meyer")
        ):
            found.add(A_MS)

    # 3. Bond-forming Level 4 reactions
    for pair in new:
        for i, j in (pair, pair[::-1]):
            if a.el[i] != "C":
                continue
            # Gabriel Synthesis (phthalimide + R-X -> R-N)
            if (
                a.el[j] == "N"
                and leaving(i)
                and has(r"phthalimid|gabriel")
            ):
                found.add(A_GAB)
                continue
            if a.el[j] != "C":
                continue
            ord_ij = b.bond(i, j)
            if ord_ij == 2:
                # Classic Julia olefination (phenyl sulfone, NOT BT/PT Julia-Kociensky)
                if (
                    a.carbonyl(i)
                    and any(len(a.near(s, "O", 2)) == 2 for s in a.near(j, "S"))
                    and not any(
                        c in a.arom and any(a.el[z] == "N" for z in a.adj[c])
                        for s in a.near(j, "S")
                        for c in a.near(s, "C")
                    )
                ):
                    found.add(A_JUL)
                # Ramberg-Bäcklund (alpha-halosulfone -> alkene)
                if (
                    halide(i)
                    and any(len(a.near(s, "O", 2)) == 2 and a.bond(s, j) for s in a.near(i, "S"))
                    and has(r"kotbu|t-?buok|naoh|koh|nah|dbu")
                ):
                    found.add(A_RB)
                continue
            if ord_ij != 1:
                continue
            # Brown Asymmetric Allylation (Ipc2BOMe / Ipc2B-allyl)
            if (
                ket_or_ald(a, i)
                and b.alcohol(i)
                and has(r"ipc2b|ipc2?bome|brown.*allyl")
            ):
                found.add(A_BA)
            # Keck Asymmetric Allylation (allylstannane + BINOL + Ti)
            if (
                ket_or_ald(a, i)
                and b.alcohol(i)
                and has(r"binol")
                and has(r"ti\(o|tioipr")
                and (has(r"sn|stann") or any(a.near(m, "Sn") for k in a.near(j, "C", 2) for m in a.near(k, "C")))
            ):
                found.add(A_KA)
            # Evans Asymmetric Aldol
            if (
                ket_or_ald(a, i)
                and b.alcohol(i)
                and has(r"bu2botf|bbot|n-bu2botf")
                and has(r"evans|oxazolidin")
            ):
                found.add(A_EA)
            # Myers Asymmetric Alkylation
            if (
                leaving(i)
                and any(a.carbonyl(c) and a.near(c, "N") for c in a.near(j, "C"))
                and has(r"myers|pseudoephedrin")
            ):
                found.add(A_MY)
            # Fries Rearrangement (aryl ester -> ortho/para acylphenol)
            if (
                i in a.arom
                and a.h[i]
                and b.carbonyl(j)
                and any(a.bond(o, j) and a.bond(o, m) and m in a.arom and b.alcohol(m) for o in a.near(j, "O") for m in a.near(o, "C"))
                and has(r"alcl3|bf3|ticl4|sncl4|tfoh|fries|hν|(?<![a-z])hv(?![a-z])")
            ):
                found.add(A_FRI)
            # Enyne Metathesis
            if (
                a.near(i, "C", 3)
                and a.near(j, "C", 2)
                and has(r"grubb|hoveyda|schrock|metathesis")
                and b.near(i, "C", 2)
                and b.near(j, "C", 2)
            ):
                found.add(A_EM)
            # Malonic Ester Synthesis
            if (
                i not in a.arom
                and not a.near(i, "C", 2)
                and leaving(i)
                and sum(a.carbonyl(c) and bool(a.near(c, "O")) for c in a.near(j, "C")) >= 2
                and has(r"naoe?t|naome|nah|k2co3|cs2co3|t-?buok|kotbu|malonat")
            ):
                found.add(A_MAL)

    # 4. Claisen variants (Johnson / Ireland / Eschenmoser)
    if "Claisen Rearrangement" in found:
        if has(r"\(eto\)3c|triethylorthoacetate|orthoacetate|johnson"):
            found.add(A_JC)
        if has(r"ireland|lda.*t[bm]scl|lh?mds.*t[bm]scl|t[bm]scl.*lda"):
            found.add(A_IC)
        if has(r"mec\(ome\)2nme2|eschenmoser|dimethylacetamide.*acetal"):
            found.add(A_EC)

    # 5. Pictet-Spengler & Bischler-Napieralski (ring-forming tetrahydro/dihydroisoquinoline or beta-carboline)
    if has(r"tfa|hcl|ppts|tsoh|ptsa|bf3|h2so4|acoh|pictet"):
        for ring in b.sixes:
            if any(b.el[x] == "N" for x in ring) and sum(x in b.arom for x in ring) == 2:
                if any(not a.bond(x, y) for x, y in zip(ring, ring[1:] + ring[:1])):
                    if has(r"pocl3|p2o5|tf2o|socl2|bischler"):
                        found.add(A_BN)
                    elif has(r"pictet"):
                        found.add(A_PS)

    # 6. Nazarov cyclization (divinyl ketone -> cyclopentenone)
    if (
        has(r"bf3|ticl4|sncl4|fecl3|alcl3|sc\(otf\)|cu\(otf\)|tfoh|tfa|h2so4|ppa|msoh|p2o5")
        and any(
            a.carbonyl(ring[k])
            and b.carbonyl(ring[k])
            and not a.bond(ring[(k + 2) % 5], ring[(k + 3) % 5])
            and b.bond(ring[(k + 2) % 5], ring[(k + 3) % 5]) == 1
            and (a.near(ring[(k + 1) % 5], "C", 2) and a.near(ring[(k + 4) % 5], "C", 2))
            for ring in b.fives
            for k in range(5)
            if ring[k] in common and all(b.el[x] == "C" for x in ring)
        )
    ):
        found.add(A_NAZ)

    # 7. Disambiguation: specific variants suppress generic parent unless explicit
    if (A_SHAD in found or A_SHAM in found) and "Upjohn Dihydroxylation" not in explicit:
        found.discard("Upjohn Dihydroxylation")
    if (A_SHEP in found or A_SHI in found or A_JAC in found) and "Prilezhaev Reaction" not in explicit:
        found.discard("Prilezhaev Reaction")
    if A_CBS in found and "Luche Reduction" not in explicit:
        found.discard("Luche Reduction")
    if A_JC in found or A_IC in found or A_EC in found:
        if "Claisen Rearrangement" not in explicit:
            found.discard("Claisen Rearrangement")
    if A_EM in found:
        if "Ring Closing Metathesis" not in explicit:
            found.discard("Ring Closing Metathesis")
        if "Cross Metathesis" not in explicit:
            found.discard("Cross Metathesis")
    if A_OXC in found and A_COP not in explicit:
        found.discard(A_COP)
    # Level 5 structural: Robinson Annulation (tandem Michael + Aldol forming cyclohexenone)
    if (
        "Michael Addition" in found
        and "Aldol Condensation" in found
        and any(
            len(ring) == 6
            and any(b.carbonyl(x) for x in ring)
            and any(b.bond(ring[k], ring[(k + 1) % 6]) == 2 for k in range(6))
            for ring in b.sixes
            if all(b.el[x] == "C" for x in ring)
        )
    ):
        found.add("Robinson Annulation")
    # Arndt-Eistert homologation (acid chloride/acid + CH2N2 + Ag/hv/H2O)
    if (
        has(r"ch2n2|diazomethane|tmschn2")
        and has(r"ag2o|agbz|ag\(o|arndt")
        and any(a.carbonyl(i) and (a.near(i, "Cl") or a.near(i, "O")) for i in common if a.el[i] == "C")
        and any(b.carbonyl(j) and (b.near(j, "O") or b.near(j, "N")) for j in common if b.el[j] == "C")
    ):
        found.add("Arndt-Eistert Synthesis")
    # Corey-Seebach dithiane umpolung alkylation
    if (
        has(r"dithian|n-?buli|buli")
        and any(
            len(a.near(i, "S")) == 2 and a.h[i] > b.h[i]
            and any(b.bond(i, j) == 1 and not a.bond(i, j) for j in b.near(i, "C") & common)
            for i in common if a.el[i] == "C"
        )
    ):
        found.add("Corey-Seebach Reaction")
    # Catellani reaction (Pd + norbornene)
    if has(r"pd|palladium") and has(r"norbornen|\bnbe\b"):
        found.add("Catellani Reaction")
