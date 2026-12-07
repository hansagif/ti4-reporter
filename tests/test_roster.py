import csv
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]


class RosterTests(unittest.TestCase):
    def test_season_rosters_and_game_lineups(self):
        for season in ("season2", "season2-simulation"):
            with self.subTest(season=season):
                with (ROOT / season / "data/players.csv").open(newline="") as file:
                    players = list(csv.DictReader(file))
                with (ROOT / season / "data/games.csv").open(newline="") as file:
                    games = list(csv.DictReader(file))
                names = [row["player_name"] for row in players]
                self.assertEqual(len(names), 13)
                self.assertEqual(len(set(names)), 13)
                self.assertIn("Quacky->Stefan", names)
                self.assertIn("Adrim", names)
                self.assertNotIn("Quacky", names)
                self.assertNotIn("vRaul", names)
                for name in names:
                    self.assertEqual(sum(row["player_name"] == name for row in games), 6)
                self.assertEqual(len(games), 78)
                marked = [row for row in games if row.get("played_by")]
                self.assertEqual([(r["game_id"], r["player_name"], r["played_by"]) for r in marked],
                                 [("G12", "Adrim", "vRaul")])
                if season == "season2":
                    self.assertEqual((marked[0]["status"], marked[0]["ranking"]), ("finished", "6"))


if __name__ == "__main__":
    unittest.main()
