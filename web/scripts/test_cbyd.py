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
    def test_confusable_names(self):
        for text in [
            "Fischer indole synthesis",
            "Brown allylation",
            "Wittig-Still; rearrangement",
        ]:
            self.assertFalse(rx.classify(None, None, text)[0], text)

    def test_related_names(self):
        for label, expected in [
            ("Favorskii rearrangement", rx.FR),
            ("Claisen rearrangement", rx.CR),
            ("Claisen condensation", rx.CL),
            ("retro-Diels-Alder", rx.RA),
            ("Hofmann elimination", rx.EL),
            ("Hofmann rearrangement", rx.HO),
            ("Moffatt–Swern oxidation", rx.SW),
        ]:
            self.assertEqual(rx.classify(None, None, label)[0], {expected})
        for label in ["Trost ligand", "pinacol borane", "Pinner reaction", "Takai-Lombardo"]:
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
        ranking = sorted(counts, key=lambda n: (-counts[n], -len(tasks[n])))[:75]
        meta = (DATA.parents[2] / "src/data/top75Reactions.ts").read_text(encoding="utf-8")
        options = re.findall(r"\{ id: '([^']+)'.*?statsCount: (\d+)", meta)
        self.assertEqual(options, [(name, str(counts[name])) for name in ranking])
        self.assertEqual(set(ranking), set(rx.NAMES))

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
