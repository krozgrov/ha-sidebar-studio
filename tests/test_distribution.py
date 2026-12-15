"""Check the files that HACS installs from a release."""

import json
import struct
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COMPONENT = ROOT / "custom_components" / "sidebar_studio"


class Distribution(unittest.TestCase):
    def test_distribution(self):
        manifest = json.loads((COMPONENT / "manifest.json").read_text())
        hacs = json.loads((ROOT / "hacs.json").read_text())
        self.assertEqual(manifest["name"], hacs["name"])
        self.assertEqual(manifest["domain"], COMPONENT.name)
        self.assertIn(
            f'?v={manifest["version"]}"', (COMPONENT / "__init__.py").read_text()
        )
        self.assertTrue((COMPONENT / "panel.js").is_file())
        self.assertTrue((COMPONENT / "translations/en.json").is_file())

    def test_brand_icons(self):
        for name, size in (("icon.png", 256), ("icon@2x.png", 512)):
            with self.subTest(name=name):
                header = (COMPONENT / "brand" / name).read_bytes()[:24]
                self.assertTrue(header.startswith(b"\x89PNG\r\n\x1a\n"))
                self.assertEqual(struct.unpack(">II", header[16:24]), (size, size))
