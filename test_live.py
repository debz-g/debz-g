"""Unit tests for live.py. No network: GitHub responses are faked."""

from __future__ import annotations

import json
import unittest
from datetime import datetime, timezone
from pathlib import Path

import live

APP = live.App(name="LookPe", repo="debz-g/LookPe", org="Personal", role="Creator", what="Widget.")


def fake_fetch(responses: dict[str, object]) -> live.Fetch:
    def fetch(url: str) -> object:
        return responses.get(url)
    return fetch


API = "https://api.github.com/repos/debz-g/LookPe"


class RepoFactsTest(unittest.TestCase):
    def test_reads_push_release_and_ci(self) -> None:
        facts = live.repo_facts("debz-g/LookPe", fake_fetch({
            API: {"pushed_at": "2026-11-30T05:32:19Z"},
            f"{API}/releases/latest": {"tag_name": "v1.2.4", "html_url": "https://x/v1.2.4"},
            f"{API}/actions/workflows": {"workflows": [{"path": ".github/workflows/ci.yml", "state": "active"}]},
        }))
        self.assertEqual(facts.release_tag, "v1.2.4")
        self.assertTrue(facts.has_ci)
        self.assertEqual(facts.pushed_at, datetime(2026, 11, 30, 5, 32, 19, tzinfo=timezone.utc))

    def test_no_release_and_disabled_ci(self) -> None:
        facts = live.repo_facts("debz-g/LookPe", fake_fetch({
            API: {"pushed_at": "2026-11-30T05:32:19Z"},
            f"{API}/actions/workflows": {"workflows": [{"path": ".github/workflows/ci.yml", "state": "disabled_manually"}]},
        }))
        self.assertIsNone(facts.release_tag)
        self.assertFalse(facts.has_ci)

    def test_missing_repo_raises(self) -> None:
        with self.assertRaises(LookupError):
            live.repo_facts("debz-g/LookPe", fake_fetch({}))


class RenderTest(unittest.TestCase):
    def facts(self, pushed: str, tag: str | None = "v1.0") -> live.RepoFacts:
        return live.RepoFacts(live.parse_time(pushed), tag, f"https://x/{tag}" if tag else None, True)

    def test_row_has_release_and_date(self) -> None:
        row = live.render_row(APP, self.facts("2026-11-30T00:00:00Z"))
        self.assertIn("[v1.0](https://x/v1.0)", row)
        self.assertIn("updated\u00a030\u00a0Nov\u00a02026", row)
        self.assertEqual(row.count(" | "), 2, "three columns")

    def test_row_without_release(self) -> None:
        self.assertIn("source only", live.render_row(APP, self.facts("2026-10-01T00:00:00Z", tag=None)))

    def test_table_names_every_app_pushed_on_the_newest_day(self) -> None:
        morsel = live.App("Morsel", "debz-g/Morsel", "Personal", "Creator", "Calories.")
        timer = live.App("Exercise Timer", "debz-g/Exercise-Timer", "Personal", "Creator", "Beeps.")
        table = live.render_table([
            (APP, self.facts("2026-11-20T00:00:00Z")),
            (morsel, self.facts("2026-11-29T05:00:00Z")),
            (timer, self.facts("2026-11-29T09:00:00Z")),
        ])
        self.assertIn("Last push: **Morsel and Exercise Timer** on 29\u00a0Nov\u00a02026", table)
        self.assertEqual(table.count("\n| ["), 3)
        self.assertEqual(table.count("workflow/status/"), 3, "one CI badge per app with CI")
        self.assertIn("label=Exercise%20Timer", table)

    def test_join_names(self) -> None:
        self.assertEqual(live.join_names(["A"]), "A")
        self.assertEqual(live.join_names(["A", "B", "C"]), "A, B and C")


class ReplaceSectionTest(unittest.TestCase):
    def test_replaces_only_between_markers(self) -> None:
        readme = f"top\n{live.START}\nold\n{live.END}\nbottom\n"
        self.assertEqual(live.replace_section(readme, "new"), f"top\n{live.START}\nnew\n{live.END}\nbottom\n")

    def test_is_idempotent(self) -> None:
        readme = f"{live.START}\nx\n{live.END}"
        once = live.replace_section(readme, "body")
        self.assertEqual(live.replace_section(once, "body"), once)

    def test_missing_markers_raise(self) -> None:
        with self.assertRaises(ValueError):
            live.replace_section("no markers", "body")


class AppsFileTest(unittest.TestCase):
    def test_apps_json_is_valid(self) -> None:
        apps = live.load_apps()
        self.assertGreaterEqual(len(apps), 4)
        self.assertEqual(len({a.repo for a in apps}), len(apps), "duplicate repo")
        for app in apps:
            self.assertRegex(app.repo, r"^[\w.-]+/[\w.-]+$")

    def test_shelf_images_exist(self) -> None:
        readme = (Path(live.ROOT) / "README.md").read_text(encoding="utf-8")
        for name in ("messages", "alarmzy", "lookpe", "morsel", "documents", "exercise"):
            self.assertIn(f"assets/apps/{name}.webp", readme)
            self.assertTrue((Path(live.ROOT) / "assets" / "apps" / f"{name}.webp").exists())


if __name__ == "__main__":
    unittest.main()
