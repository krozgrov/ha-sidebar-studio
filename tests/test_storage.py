import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from custom_components.sidebar_studio.storage import Invalid, process


class Files(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.path = self.root / "custom-sidebar-config.yaml"
        self.original = (
            b"# original\norder:\n  - item: /home\n    match: href\n    exact: true\n"
        )
        self.path.write_bytes(self.original)
        self.start = process(self.root, {"action": "load"})

    def save(self, config):
        return process(
            self.root,
            {"action": "save", "revision": self.start["revision"], "config": config},
        )

    def test_roundtrip(self):
        result = self.save(
            {
                "title": "New",
                "order": [
                    {
                        "item": "Backups",
                        "new_item": True,
                        "icon": "mdi:backup-restore",
                        "href": "/config/backup",
                    }
                ],
            }
        )
        self.assertEqual(result["config"]["title"], "New")
        process(
            self.root,
            {
                "action": "restore",
                "revision": result["revision"],
                "backup": result["backups"][0],
            },
        )
        self.assertEqual(self.original, self.path.read_bytes())

    def test_external_change(self):
        self.path.write_text("title: Elsewhere")
        with self.assertRaises(Invalid):
            self.save({"title": "Conflict"})
        self.assertEqual(self.path.read_text(), "title: Elsewhere")

    def test_bad_input(self):
        for value in [
            {},
            {"order": [{"item": "A"}, {"item": "A"}]},
            {"order": [{"item": "x", "new_item": True}]},
        ]:
            with self.assertRaises(Invalid):
                self.save(value)
        with self.assertRaises(Invalid):
            process(
                self.root,
                {
                    "action": "restore",
                    "backup": "../some.yaml",
                    "revision": self.start["revision"],
                },
            )
        self.assertEqual(self.original, self.path.read_bytes())

    def test_backup_failure(self):
        with patch("os.replace", side_effect=OSError), self.assertRaises(OSError):
            self.save({"title": "Should fail"})
        self.assertEqual(self.original, self.path.read_bytes())

    def test_retention(self):
        for i in range(23):
            self.start = self.save({"title": str(i)})
        self.assertEqual(len(self.start["backups"]), 20)

    def test_no_links(self):
        other = self.path.rename(self.root / "other")
        self.path.symlink_to(other)
        with self.assertRaises(Invalid):
            self.save({"title": "Rejected"})
        self.assertEqual(other.read_bytes(), self.original)
