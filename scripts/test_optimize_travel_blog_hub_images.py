"""Regression coverage for dynamic travel blog photo manifest validation."""
import copy
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image
from optimize_travel_blog_hub_images import (
    SHARED_DIRECTORY_VARIANTS,
    QUALITY_FLOOR,
    read_rgb,
    reuse_shared_variants,
    validate_manifest,
)


def manifest_for(size):
    return {
        "directorySize": size,
        "topicCounts": {"all": size, "tips": size - 1, "empty": 0},
        "sources": [
            {"src": f"/images/guide-{i}.webp", "guideIds": [f"guide-{i}"],
             "views": ["all"] + (["tips"] if i else [])}
            for i in range(size)
        ],
    }


class ManifestValidationTests(unittest.TestCase):
    def test_changing_directory_sizes(self):
        for size in (1, 7, 35, 42, 49, 60):
            with self.subTest(size=size):
                self.assertEqual(len(validate_manifest(manifest_for(size))), size)

    def test_rejects_incomplete_or_inconsistent_manifest(self):
        original = manifest_for(3)
        for name, mutate in (
            ("missing_photo", lambda m: m["sources"].pop()),
            ("duplicate_photo", lambda m: m["sources"][1].update(src=m["sources"][0]["src"])),
            ("duplicate_guide", lambda m: m["sources"][1].update(guideIds=m["sources"][0]["guideIds"])),
            ("wrong_all_count", lambda m: m["topicCounts"].update(all=4)),
            ("wrong_topic_count", lambda m: m["topicCounts"].update(tips=1)),
            ("unknown_topic", lambda m: m["sources"][0]["views"].append("unknown")),
            ("duplicate_topic", lambda m: m["sources"][0]["views"].append("all")),
            ("missing_all", lambda m: m["sources"][0]["views"].remove("all")),
        ):
            with self.subTest(name=name):
                candidate = copy.deepcopy(original)
                mutate(candidate)
                with self.assertRaises(ValueError):
                    validate_manifest(candidate)


class SharedVariantTests(unittest.TestCase):
    def setUp(self):
        self.source = "/src/assets/guides/bethlehem/nativity-courtyard.jpg"
        self.original = read_rgb(self.source)
        self.variants = SHARED_DIRECTORY_VARIANTS[self.source]

    def test_existing_variants_keep_expected_sizes_and_quality(self):
        rows = reuse_shared_variants(self.source, self.original, self.variants)
        self.assertEqual([row["width"] for row in rows], [384, 768, 1152])
        self.assertEqual([row["path"] for row in rows], [path for _, path in self.variants])
        self.assertTrue(all(row["reused"] and row["psnrDb"] >= QUALITY_FLOOR for row in rows))

    def test_rejects_missing_wrong_size_and_low_fidelity_variants(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "variant.webp"
            with self.assertRaisesRegex(ValueError, "Missing or invalid"):
                reuse_shared_variants(self.source, self.original, [(384, str(path))])
            Image.new("RGB", (10, 10)).save(path, "WEBP")
            with self.assertRaisesRegex(ValueError, "format or dimensions"):
                reuse_shared_variants(self.source, self.original, [(384, str(path))])
            height = round(self.original.height * 384 / self.original.width)
            Image.new("RGB", (384, height), "black").save(path, "WEBP")
            with self.assertRaisesRegex(ValueError, "fidelity"):
                reuse_shared_variants(self.source, self.original, [(384, str(path))])


if __name__ == "__main__":
    unittest.main()
