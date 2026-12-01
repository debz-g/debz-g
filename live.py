"""Refresh the live "Apps" table in README.md from public GitHub data.

For each app in apps.json it reads the last push and the latest release, then rewrites the block
between the LIVE markers. Standard library only.

    python3 live.py            # rewrite README.md in place
    python3 live.py --check    # exit 1 if README.md is out of date (no write)

Set GITHUB_TOKEN to raise the API rate limit; it is optional for a handful of repos.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Callable

ROOT = Path(__file__).resolve().parent
START = "<!-- LIVE:START -->"
END = "<!-- LIVE:END -->"

Fetch = Callable[[str], Any]


@dataclass(frozen=True)
class App:
    name: str
    repo: str
    org: str
    role: str
    what: str


@dataclass(frozen=True)
class RepoFacts:
    pushed_at: datetime
    release_tag: str | None
    release_url: str | None
    has_ci: bool


def load_apps(path: Path = ROOT / "apps.json") -> list[App]:
    return [App(**raw) for raw in json.loads(path.read_text(encoding="utf-8"))]


def github_fetch(url: str) -> Any:
    """GET a GitHub API URL and return parsed JSON, or None on 404."""
    req = urllib.request.Request(url, headers={
        "Accept": "application/vnd.github+json",
        "User-Agent": "profile-readme-live",
        "X-GitHub-Api-Version": "2022-11-28",
    })
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.load(resp)
    except urllib.error.HTTPError as err:
        if err.code == 404:
            return None
        raise


def repo_facts(repo: str, fetch: Fetch = github_fetch) -> RepoFacts:
    api = f"https://api.github.com/repos/{repo}"
    meta = fetch(api)
    if meta is None:
        raise LookupError(f"{repo} not found or not public")
    release = fetch(f"{api}/releases/latest")
    workflows = fetch(f"{api}/actions/workflows") or {}
    has_ci = any(w.get("path", "").endswith("/ci.yml") and w.get("state") == "active"
                 for w in workflows.get("workflows", []))
    return RepoFacts(
        pushed_at=parse_time(meta["pushed_at"]),
        release_tag=release.get("tag_name") if release else None,
        release_url=release.get("html_url") if release else None,
        has_ci=has_ci,
    )


def parse_time(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def format_day(when: datetime) -> str:
    """'1 Dec 2026', with non-breaking spaces so a narrow table cell never splits the date."""
    return f"{when.day}\u00a0{when.strftime('%b')}\u00a0{when.year}"


def render_row(app: App, facts: RepoFacts) -> str:
    url = f"https://github.com/{app.repo}"
    name = f"[**{app.name}**]({url})<br><sub>{app.org} · {app.role}</sub>"
    release = f"[{facts.release_tag}]({facts.release_url})" if facts.release_tag else "source only"
    latest = f"{release}<br><sub>updated\u00a0{format_day(facts.pushed_at)}</sub>"
    return f"| {name} | {app.what} | {latest} |"


def join_names(names: list[str]) -> str:
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]


def render_table(rows: list[tuple[App, RepoFacts]]) -> str:
    newest = max(facts.pushed_at for _, facts in rows)
    latest_day = [app.name for app, facts in rows if facts.pushed_at.date() == newest.date()]
    lines = [
        f"<sub>Last push: **{join_names(latest_day)}** on {format_day(newest)}. "
        f"Refreshed every Monday by [live.py](live.py).</sub>",
        "",
        "| App | What it is | Latest |",
        "|---|---|---|",
    ]
    lines += [render_row(app, facts) for app, facts in rows]
    badges = [ci_badge(app) for app, facts in rows if facts.has_ci]
    if badges:
        lines += ["", "<sub>Build, unit tests and lint on every push:</sub><br>", " ".join(badges)]
    return "\n".join(lines)


def ci_badge(app: App) -> str:
    workflow = f"https://github.com/{app.repo}/actions/workflows/ci.yml"
    label = urllib.parse.quote(app.name)
    badge = (f"https://img.shields.io/github/actions/workflow/status/{app.repo}/ci.yml"
             f"?branch=main&label={label}&logo=github")
    return f"[![{app.name} CI]({badge})]({workflow})"


def replace_section(readme: str, body: str) -> str:
    start, end = readme.find(START), readme.find(END)
    if start == -1 or end == -1 or end < start:
        raise ValueError("README.md is missing the LIVE markers")
    return readme[: start + len(START)] + "\n" + body + "\n" + readme[end:]


def main(argv: list[str]) -> int:
    apps = load_apps()
    rows = [(app, repo_facts(app.repo)) for app in apps]
    readme_path = ROOT / "README.md"
    old = readme_path.read_text(encoding="utf-8")
    new = replace_section(old, render_table(rows))
    if "--check" in argv:
        return 0 if new == old else 1
    if new != old:
        readme_path.write_text(new, encoding="utf-8")
        print("README.md updated")
    else:
        print("README.md already up to date")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
