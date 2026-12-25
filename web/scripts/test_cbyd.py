"""Run with 'uv run --with rdkit python scripts/test_cbyd.py' after refreshing data."""

import json
import re
import unittest
from collections import Counter

import cbyd_reactions as rx
from cbyd_depict import DATA, OUT, depict
from rdkit import Chem


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


class ReactionTests(unittest.TestCase):
    def test_simple_name_disambiguation(self):
        for label, name in [
            ("Glaser-Hay Coupling", rx.S167),
            ("Corey-Gilman-; Ganem oxidation", rx.S92),
            ("Azide-Alkyne 1,3-Dipolar Cycloaddition", rx.S16),
            ("Tebbe-Petasis Olefination", rx.E386),
            ("Darzens Reaction", rx.L109),
        ]:
            self.assertEqual(rx.classify(None, None, label)[0], {name})
        nitro = Chem.MolFromSmiles("[c:1]1([N+:2](=O)[O-])ccccc1")
        amine = Chem.MolFromSmiles("[c:1]1([NH2:2])ccccc1")
        self.assertIn(rx.S430, rx.classify(nitro, amine, "Na2S")[0])
        self.assertNotIn(rx.S430, rx.classify(nitro, amine, "Na2S2O4")[0])

    def test_remaining_simple(self):
        for name, left, right, conditions, control in [
            (rx.S101, "C[CH:1](O)[CH:2](O)C", "C[CH:1]=O.O=[CH:2]C", "Pb(OAc)4", "NaIO4"),
            (rx.S161, "c1ccccc1[CH2:1]Br", "c1ccccc1[CH:1]=O", "NMO", "HMTA"),
            (rx.S365, "c1ccccc1[CH2:1]Br", "c1ccccc1[CH:1]=O", "HMTA", "NMO"),
            (rx.S301, "[CH2:1]=[CH2:2]", "[CH2:1]1[CH2:2]O1", "H2O2; MeCN", "mCPBA"),
            (rx.S346, "C[CH2:1]O", "C[CH:1]=O", "CrO3; pyridine", "CrO3; pyridine; DCM"),
            (rx.S290, "C[CH:1](O)C", "C[C:1](=O)C", "Al(OiPr)3; acetone", "Al(OiPr)3"),
            (rx.S74, "[c:1]1(B(O)O)ccccc1.[NH2:2]C", "[c:1]1([NH:2]C)ccccc1", "Cu(OAc)2", "PdCl2"),
        ]:
            with self.subTest(name=name):
                a, b = Chem.MolFromSmiles(left), Chem.MolFromSmiles(right)
                self.assertIn(name, rx.classify(a, b, conditions)[0])
                self.assertNotIn(name, rx.classify(a, b, control)[0])
                self.assertNotIn(name, rx.classify(a, a, conditions)[0])

    def test_simple_transformations(self):
        for name, left, right, conditions in [
            (rx.L409, "C[C:1](=O)N(OC)C.[CH3:2][Mg]Br", "C[C:1](=O)[CH3:2]", ""),
            (rx.L236, "[CH2:1]=C", "[CH2:1]=O", "OsO4; NaIO4"),
            (rx.L19, "[CH3:1][C:2](=O)C", "[CH3:1]O[C:2](=O)C", "mCPBA"),
            (rx.L408, "[CH2:1]=[CH2:2]", "O[CH2:1][CH2:2]O", "KMnO4"),
            (rx.L294, "O=[CH:1][CH2:2][CH2:3][CH:4]=O", "o1[cH:1][cH:2][cH:3][cH:4]1", ""),
            (rx.L294, "O[CH:1]=[CH:2][CH2:3][CH:4]=O", "o1[cH:1][cH:2][cH:3][cH:4]1", ""),
        ]:
            with self.subTest(name=name):
                a, b = Chem.MolFromSmiles(left), Chem.MolFromSmiles(right)
                self.assertIn(name, rx.classify(a, b, conditions)[0])
                self.assertNotIn(name, rx.classify(a, a, conditions)[0])
                self.assertNotIn(name, rx.classify(b, b, conditions)[0])
        alkene = Chem.MolFromSmiles("[CH2:1]=C")
        aldehyde = Chem.MolFromSmiles("[CH2:1]=O")
        self.assertNotIn(rx.L236, rx.classify(alkene, aldehyde, "OsO4; NMO")[0])

    def test_easy_transformations(self):
        for name,left,right,conditions in [
            (rx.E21, "[c:1]1([N+]#N)ccccc1", "[c:1]1(F)ccccc1", "BF4"),
            (rx.E431, "[CH3:1]c1ccccc1", "[CH:1](=O)c1ccccc1", "CrO2Cl2"),
            (rx.E195, "[CH3:1]C(=O)O", "[CH3:1]Br", "Br2; HgO"),
            (rx.E317, "C[CH:1]=O", "C[C:1](=O)O", "NaClO2"),
            (rx.E233, "C[C:1](=O)C", "C[C:1](=S)C", "Lawesson reagent"),
            (rx.E238, "C[CH2:1]O", "C[CH:1]=O", "TPAP; NMO"),
            (rx.E369, "C[CH2:1][N:2]=[N+]=[N-]", "C[CH2:1][NH2:2]", "PPh3; water"),
        ]:
            with self.subTest(name=name):
                a,b=Chem.MolFromSmiles(left),Chem.MolFromSmiles(right)
                self.assertIn(name,rx.classify(a,b,conditions)[0])
                self.assertNotIn(name,rx.classify(a,a,conditions)[0])

    def test_confusable_names(self):
        for text, wrong in [
            ("Fischer indole synthesis", rx.FI),
            ("Brown allylation", rx.BR),
            ("Wittig-Still; rearrangement", rx.WI),
        ]:
            self.assertNotIn(wrong, rx.classify(None, None, text)[0], text)

    def test_related_names(self):
        for label, expected in [
            ("Pinner reaction", rx.S316),
            ("Corey-Posner, Whitesides-House Reaction", rx.CH),
            ("Favorskii rearrangement", rx.FR),
            ("Claisen rearrangement", rx.CR),
            ("Claisen condensation", rx.CL),
            ("retro-Diels-Alder", rx.RA),
            ("Hofmann elimination", rx.EL),
            ("Hofmann rearrangement", rx.HO),
            ("Moffatt–Swern oxidation", rx.SW),
        ]:
            self.assertEqual(rx.classify(None, None, label)[0], {expected})
        for label in ["Trost ligand", "pinacol borane", "Takai-Lombardo"]:
            self.assertFalse(rx.classify(None, None, label)[0])

    def test_new_reactions_without_labels(self):
        def detect(left, right, reagents):
            return rx.classify(Chem.MolFromSmiles(left), Chem.MolFromSmiles(right), reagents)[0]

        olefin = "[CH2:1]=[CH2:2]"
        diol = "O[CH2:1][CH2:2]O"
        self.assertIn(rx.UP, detect(olefin, diol, "OsO4, NMO"))
        self.assertNotIn(rx.UP, detect(olefin, diol, "OsO4, NMO, (DHQ)2PHAL"))
        self.assertIn(rx.SS, detect(olefin, "[CH2:1]1[CH2:2]C1", "Et2Zn, CH2I2"))
        self.assertIn(rx.FK, detect("[CH3:1]Br", "[CH3:1]I", "NaI, acetone"))
        self.assertNotIn(rx.FK, detect("[CH3:1]Br", "[CH3:1]Br", "NaI, acetone"))
        bromide = "[CH2:1]=[CH:2][CH2:3]Br"
        self.assertIn(rx.WZ, detect("[CH2:1]=[CH:2][CH3:3]", bromide, "NBS, AIBN"))
        self.assertNotIn(rx.WZ, detect("[CH2:1]=[CH:2][CH2:3]O", bromide, "NBS, PPh3"))
        diene = "[CH2:1]=[CH:2][CH:3]=[CH2:4]"
        ring = "[CH2:1]1[CH:2]=[CH:3][CH2:4]CC1"
        self.assertIn(rx.RA, detect(ring, diene, "heat"))

    def test_different_friedel_crafts_reactions(self):
        for label, expected in [("acylation", rx.FA), ("alkylation", rx.FC)]:
            self.assertEqual(rx.classify(None, None, "Friedel-Crafts " + label)[0], {expected})

    def test_reagent_alone_is_not_evidence(self):
        alcohol = Chem.MolFromSmiles("[CH3:1][CH2:2][OH:3]")
        carbonyl = Chem.MolFromSmiles("[CH3:1][CH:2]=[O:3]")
        reagents = "(COCl)2; DMSO; Et3N"
        self.assertFalse(rx.classify(alcohol, alcohol, reagents)[0])
        self.assertEqual(rx.classify(alcohol, carbonyl, reagents), ({rx.SW}, set()))
        self.assertEqual(rx.classify(alcohol, carbonyl, "DMSO; SO3·py")[0], {rx.PD})
        self.assertEqual(rx.classify(alcohol, carbonyl, "DMSO; DCC")[0], {rx.PM})

    def test_top15_by_structure(self):
        # No eponyms in descriptions. Each control either changes the
        # chemistry or keeps the starting material unchanged.
        alkene = "[CH2:1]=[CH2:2]"
        alcohol = "[CH3:1][CH2:2][OH:3]"
        aldehyde = "[CH3:1][CH:2]=[O:3]"
        acetylene = "[CH:1]#[CH:2]"
        aryl = "[cH:4]1ccccc1"
        phenyl = "[c:4]1ccccc1"
        alkylated = "[CH3:1]" + phenyl
        olefination = "[CH3:1][CH:2]=[CH2:4]"
        positives = [
            (rx.DA, "[CH2:1]=[CH:2][CH:3]=[CH2:4].[CH2:5]=[CH2:6]",
             "[CH2:1]1[CH:2]=[CH:3][CH2:4][CH2:5][CH2:6]1", "heat"),
            (rx.GR, aldehyde + ".[CH3:4][Mg]Br", "[CH3:1][CH:2]([OH:3])[CH3:4]", "THF"),
            (rx.AL, aldehyde + ".[CH3:4][CH:5]=[O:6]",
             "[CH3:1][CH:2]([OH:3])[CH2:4][CH:5]=[O:6]", "NaOH"),
            (rx.WI, aldehyde + ".[CH2:4]=P(c1ccccc1)(c1ccccc1)c1ccccc1", olefination, "THF"),
            (rx.MI, "[CH2:1]=[CH:2][C:3]#N.[CH3:4][CH:5]=O", "[CH:5](=O)[CH2:4][CH2:1][CH2:2][C:3]#N", "base"),
            (rx.FI, "[CH3:1][C:2](=O)O.[CH3:4][OH:3]", "[CH3:1][C:2](=O)[O:3][CH3:4]", "H2SO4"),
            (rx.LI, acetylene, alkene, "H2, Pd-CaCO3, Pb(OAc)2"),
            (rx.SO, acetylene + ".I" + phenyl, "[CH:1]#[C:2]" + phenyl, "Pd(PPh3)4; CuI"),
            (rx.BR, alkene, alcohol, "9-BBN; NaBO4"),
            (rx.SW, alcohol, aldehyde, "(COCl)2; Me2SO; Et3N"),
            (rx.FC, "[CH3:1]Cl." + aryl, alkylated, "AlCl3"),
            (rx.OZ, alkene, "[CH2:1]=O", "O3; Me2S"),
            (rx.PR, alkene, "[CH2:1]1[CH2:2]O1", "AcOOH"),
            (rx.HW, aldehyde + ".[CH3:4]P(=O)(OC)OC", olefination, "NaH"),
        ]
        top = set(list(rx.NAMES)[:14])
        self.assertEqual({name for name, *_ in positives}, top)
        for name, left, right, conditions in positives:
            with self.subTest(name=name):
                a, b = Chem.MolFromSmiles(left), Chem.MolFromSmiles(right)
                self.assertIsNotNone(a)
                self.assertIsNotNone(b)
                self.assertEqual(rx.classify(a, b, conditions)[0] & top, {name})
                self.assertNotIn(name, rx.classify(a, a, conditions)[0])

    def test_top15_controls(self):
        for name, left, right, text in [
            (rx.LI, "[CH2:1]=[CH2:2]", "[CH2:1]=O", "O3 then Lindlar, H2"),
            (rx.PR, "[CH2:1]=[CH2:2]", "[CH2:1]1[CH2:2]O1", "DMDO"),
            (rx.BR, "[CH2:1]=[CH2:2]", "[CH3:1][CH2:2]O", "H2O2"),
            (rx.GR, "C[CH:1]=O.[CH2:2]([Mg]Br)C=C", "C[CH:1](O)[CH2:2]C=C", "Ipc2BOMe; allylMgBr"),
            (rx.AL, "C[CH:1]=O.Br[CH2:2][C:3](=O)OC", "C[CH:1](O)[CH2:2][C:3](=O)OC", "Zn"),
            (rx.FI, "[CH3:1][C:2](=O)O.[CH3:4][OH:3]", "[CH3:1][C:2](=O)[O:3][CH3:4]", "DCC, DMAP"),
        ]:
            with self.subTest(name=name):
                self.assertNotIn(name, rx.classify(Chem.MolFromSmiles(left), Chem.MolFromSmiles(right), text)[0])

    def test_condition_substring_boundaries(self):
        # NaHCO3 must not match NaH (Williamson base)
        self.assertNotIn(
            rx.WE,
            rx.classify(
                Chem.MolFromSmiles("[CH3:1][CH2:2][OH:3].[CH3:4]I"),
                Chem.MolFromSmiles("[CH3:1][CH2:2][O:3][CH3:4]"),
                "NaHCO3, DMF",
            )[0],
        )
        # PhCOOH must not match peroxide (OOH) in Dakin oxidation
        self.assertNotIn(
            rx.DK,
            rx.classify(
                Chem.MolFromSmiles("[CH:2](=O)[c:1]1ccccc1"),
                Chem.MolFromSmiles("O[c:1]1ccccc1"),
                "PhCOOH, DCM",
            )[0],
        )
        # MeCN must not match CN (Strecker)
        self.assertNotIn(
            rx.ST,
            rx.classify(
                Chem.MolFromSmiles("C[CH:1]=O"),
                Chem.MolFromSmiles("C[CH:1](N)C#N"),
                "NH3, MeCN",
            )[0],
        )
        # SiO2 / H2O2 must not trigger Wacker via O2 substring
        self.assertNotIn(
            rx.WA,
            rx.classify(
                Chem.MolFromSmiles("[CH2:1]=[CH2:2]"),
                Chem.MolFromSmiles("[CH3:1][CH:2]=O"),
                "PdCl2, SiO2, H2O2",
            )[0],
        )
        # Williamson Ether Synthesis must be completely removed
        self.assertNotIn(
            rx.WE,
            rx.classify(
                Chem.MolFromSmiles("[CH3:1][CH2:2][OH:3].[CH3:4]I"),
                Chem.MolFromSmiles("[CH3:1][CH2:2][O:3][CH3:4]"),
                "NaH, THF",
            )[0],
        )
        self.assertIn(
            rx.DK,
            rx.classify(
                Chem.MolFromSmiles("[CH:2](=O)[c:1]1ccccc1"),
                Chem.MolFromSmiles("O[c:1]1ccccc1"),
                "AcOOH, DCM",
            )[0],
        )

    def test_geometry_retains_stereo(self):
        a, b = [depict(s) for s in ["C[C@H](O)C1CCCCC1", "C[C@@H](O)C1CCCCC1"]]
        self.assertNotEqual(bool(a[3]), bool(b[3]))
        self.assertTrue(a[4] and b[4])


class CatalogTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = read(DATA / "index.json")
        cls.items = {i["id"]: i for i in cls.index["items"]}

    def test_ranking(self):
        steps = read(DATA.parent / "vsosh_organic_stats.json")["steps"]
        counts = Counter(s["reaction"] for s in steps)
        tasks = {n: {s["taskKey"] for s in steps if s["reaction"] == n} for n in counts}
        ranking = [n for n in sorted(counts, key=lambda n: (-counts[n], -len(tasks[n])))[:75] if n != rx.WE]
        meta = (DATA.parents[2] / "src/data/namedReactions.ts").read_text(encoding="utf-8")
        options = re.findall(r"\{ id: '([^']+)'.*?statsCount: (\d+)", meta)
        self.assertEqual(options, [(name, str(counts[name])) for name in ranking])
        self.assertTrue(set(ranking) <= set(rx.NAMES))
        self.assertNotIn(rx.WE, rx.NAMES)
        levels = json.loads(meta.split("export const LEVELS = ")[1].split(" as Record")[0])
        self.assertEqual(set(levels), set(rx.NAMES))
        self.assertEqual(sum(v == 1 for v in levels.values()), 40)
        self.assertEqual(sum(v == 2 for v in levels.values()), 111)
        self.assertEqual(sum(v == 3 for v in levels.values()), 46)
        self.assertEqual(sum(v == 4 for v in levels.values()), 168)
        self.assertEqual(sum(v == 5 for v in levels.values()), 16)
        self.assertEqual(len(levels), 381)

    def test_branched_routes_and_examples(self):
        self.assertEqual(self.items["Strychnine_2011_MacMillan"]["target"], 12)
        self.assertEqual(self.items["Morphine_1952_Gates"]["target"], 27)
        self.assertEqual(self.items["Taxol_1994_Nicolaou"]["target"], 37)
        self.assertEqual(self.items["Oseltamivir_2006_Corey"]["rx"][rx.DA], [1])
        self.assertEqual(self.items["Strychnine_2011_MacMillan"]["rx"][rx.HW], [3])
        self.assertEqual(self.items["Taxol_1994_Nicolaou"]["rx"][rx.DA], [5, 45])
        self.assertNotIn(30, self.items["Pre-schisanartanin_C_2020_Yang"]["rx"].get(rx.WI, []))

    def test_mapped_examples(self):
        for route, number, name in [
            ("Serotobenine_2008_Kan", 5, rx.CR),
            ("Silphinene_1986_Crimmins", 16, rx.WZ),
        ]:
            self.assertIn(number, self.items[route]["rx"][name])
        self.assertNotIn(11, self.items["SNF4435_D_2004_Parker"]["rx"].get(rx.SL, []))

    def test_top15_catalog_regressions(self):
        for name, route, step in [
            (rx.DA, "Fawcettimine_2012_Williams", 1),
            (rx.GR, "18-epi-latrunculol_A_2013_Smith", 4),
            (rx.AL, "Berkazaphilone_C_2012_Sugawara", 2),
            (rx.WI, "Aberrarone_2022_Carreira", 22),
            (rx.MI, "(R)-Rolipram_2008_Dixon", 3),
            (rx.FI, "Brevianamide_E_2012_Perrin", 3),
            (rx.LI, "Caribenol_A_2016_Luo", 5),
            (rx.SO, "Callyspongiolide_2016_Ye", 46),
            (rx.BR, "5-Ladderdanoic_acid_2020_Brown", 17),
            (rx.SW, "15N5-Cylindrospermopsin_2018_Zakarian", 2),
            (rx.FC, "Adapalene_1986_Galderma", 1),
            (rx.OZ, "(9S)-Dihydroerythronolide_A_1987_Stork", 50),
            (rx.PR, "Beilcyclone_A_2020_Fallon", 1),
            (rx.HW, "Asteriscunolide_D_2012_Trost", 1),
        ]:
            with self.subTest(name=name):
                self.assertIn(step, self.items[route]["rx"].get(name, []))
        for name, route, step in [
            (rx.LI, "Halaven_mesylate_2010_Eisai", 35),
            (rx.GR, "18-epi-latrunculol_A_2013_Smith", 11),
            (rx.MI, "Lomaiviticin_2011_Herzon", 8),
            (rx.SW, "Brassicicene_A_2024_Renata", 18),
            (rx.OZ, "Lactacystin_1994_Baldwin", 6),
            (rx.HW, "Elaeokanine_A_1980_Weinreb", 2),
        ]:
            with self.subTest(name=name):
                self.assertNotIn(step, self.items[route]["rx"].get(name, []))

    def test_simple_overlaps(self):
        for route, step, expected, excluded in [
            ("Cavicularin_2014_Beaudry", 26, rx.L109, rx.L90),
            ("Malagashanine_2017_Blakey", 4, rx.L277, rx.L230),
        ]:
            with self.subTest(route=route):
                hits = self.items[route]["rx"]
                self.assertIn(step, hits[expected])
                self.assertNotIn(step, hits.get(excluded, []))

    def test_medium_and_bugfix_rules(self):
        # Verify bug fixes and new Level 3 ("3. Средние") rules on real CbyD entries
        for route, step, expected in [
            ("alpha-Kainic_Acid_2007_Cohen", 9, rx.JO),  # TBS ether one-pot Jones
            ("Callystatin_A_2002_Marshall", 28, rx.L375),  # Still-Gennari via SMILES
            ("Azithromycin_2009_Kang", 16, rx.L427),  # Yamaguchi 2,4,6-TCBC
            ("Diepoxin_sigma_2000_Wipf", 4, rx.S398),  # Cu2O Ullmann condensation
            ("Amphidinolide_F_2022_Ferrie", 49, rx.S239),  # Liebeskind-Srogl cross-coupling
            ("Branimycin_2010_Mulzer", 4, rx.M26),  # Barton Decarboxylation
            ("Mikanokryptin_2017_Maimone", 13, rx.M32),  # Baylis-Hillman
            ("Sparteine_2002_Aube", 16, rx.M33),  # Photo-Beckmann
            ("ent-Seragakinone_A_2011_Suzuki", 8, rx.M36),  # Benzoin
            ("Echinosporin_1989_Smith", 6, rx.M23),  # Bamford-Stevens
            ("Compactin_1985_Heathcock", 7, rx.M357),  # Shapiro
            ("Englerin_A_2013_Metz", 3, rx.M327),  # Reformatsky
            ("Nortrilobolide_2017_Evans", 16, rx.M267),  # Mukaiyama Hydration
            ("Amphidinolide_F_2022_Ferrie", 27, rx.M266),  # Mukaiyama Aldol
            ("beta-Gorgonene_1975_Boeckman", 7, rx.M307),  # Peterson Olefination
            ("ent-Hyperforin_2010_Shibasaki", 49, rx.M324),  # Pummerer
            ("Ambiguine_P_2019_Sarpong", 4, rx.M280),  # Nicholas
            ("Propylure_1971_Meyers", 7, rx.M334),  # Ritter
            ("Brefeldin_A_2002_Romo", 6, rx.M102),  # Cross Metathesis
        ]:
            with self.subTest(route=route, step=step, expected=expected):
                self.assertIn(step, self.items[route]["rx"].get(expected, []))

        # Verify false positives caught during audit remain excluded
        for route, step, excluded in [
            ("Peganumine_A_2016_Zhu", 7, rx.M334),  # MeNHOH·HCl is not Ritter
            ("Ambiguine_P_2019_Sarpong", 8, rx.M334),  # aldoxime is not Ritter
            ("Oseltamivir_2006_Corey", 6, rx.M212),  # NBS/AIBN is Wohl-Ziegler, not Kharasch
            ("Dictyodendrin_B_2013_Jia", 1, rx.M405),  # CuI arylation is not VNS
            ("Discodermolide_2005_Smith", 33, rx.M321),  # Mukaiyama aldol is not Prins
            ("Discodermolide_2007_Ardisson", 4, rx.M321),  # sparteine/Ti homoaldol is not Prins
        ]:
            with self.subTest(route=route, step=step, excluded=excluded):
                self.assertNotIn(step, self.items[route]["rx"].get(excluded, []))

        # Verify Sarett/Collins, Dakin/Baeyer-Villiger, and Saegusa/Wacker collisions are separated
        # (unless the general name is explicitly annotated by the curator)
        shards_cache = {}
        for item in self.items.values():
            rx_map = item["rx"]
            ov_dbv = set(rx_map.get(rx.DK, [])) & set(rx_map.get(rx.L19, []))
            if ov_dbv:
                sh = item["sh"]
                if sh not in shards_cache:
                    shards_cache[sh] = read(DATA / "shards" / f"{sh:02d}.json")
                steps = shards_cache[sh][item["id"]]["steps"]
                for snum in ov_dbv:
                    self.assertIn(rx.L19, steps[snum - 1].get("explicit", []))
            self.assertFalse(set(rx_map.get(rx.L342, [])) & set(rx_map.get(rx.WA, [])))
            self.assertFalse(set(rx_map.get(rx.S346, [])) & set(rx_map.get(rx.CO, [])))

    def test_test2_projection(self):
        index = read(DATA.parent / "test2_named_reactions_index.json")
        for chain in index["chains"].values():
            visible = {name for names in chain["steps"].values() for name in names}
            self.assertEqual(sorted(visible), chain["rxns"])
            self.assertTrue(visible <= self.items[chain["ghId"]]["rx"].keys())
            self.assertTrue(all(0 <= int(k) < chain["ourSteps"] for k in chain["steps"]))

    def test_all_shards(self):
        self.assertEqual(self.index["count"], len(self.items))
        self.assertEqual(self.index["steps"], sum(i["s"] for i in self.items.values()))
        targets = read(OUT / "targets.json")
        conditions = read(OUT / "conditions.json")
        for shard in range(self.index["shards"]):
            filename = f"{shard:02d}.json"
            routes = read(DATA / "shards" / filename)
            drawings = read(OUT / filename)
            self.assertEqual(set(routes), {i["id"] for i in self.items.values() if i["sh"] == shard})
            for name, route in routes.items():
                item = self.items[name]
                steps = route["steps"]
                self.assertEqual(item["s"], len(steps))
                self.assertEqual(item["t"], steps[item["target"] - 1]["p"])
                self.assertEqual(targets[item["t"]], drawings[item["t"]])
                for numbers in item["rx"].values():
                    self.assertTrue(numbers and 1 <= min(numbers) <= max(numbers) <= len(steps))
                    self.assertEqual(numbers, sorted(set(numbers)))
                for num, step in enumerate(steps, 1):
                    self.assertTrue(step["r"] and step["p"] and step["smiles"], step["k"])
                    for smi in [*step["r"], step["p"]]:
                        w, h, strokes, wedges, glyphs = drawings[smi]
                        self.assertTrue(w > 0 and h > 0 and (strokes or wedges or glyphs), step["k"])
                    for field in ("cat", "lig", "reag", "solv"):
                        for pair in step.get(field, []):
                            if len(pair) == 2:
                                self.assertTrue(conditions.get(pair[1]), step["k"])
                    for reaction in [*step.get("explicit", []), *step.get("reviewed", {})]:
                        self.assertIn(num, item["rx"][reaction])


if __name__ == "__main__":
    unittest.main()
