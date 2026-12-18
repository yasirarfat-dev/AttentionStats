import importlib.util
import io
from pathlib import Path
import struct
import unittest
import zipfile

SPEC = importlib.util.spec_from_file_location("release_candidate_abis", Path(__file__).parents[1] / "release_candidate.py")
release = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(release)


def elf(abi, align):
    """A minimal ELF header with one loadable segment, enough for the alignment audit."""
    wide = abi in release.WIDE_ABIS
    header = bytearray(64 if wide else 52)
    header[:6] = b"\x7fELF" + bytes([2 if wide else 1, 1])
    struct.pack_into("<H", header, 18, release.ELF_MACHINE[abi])
    if wide:
        struct.pack_into("<Q", header, 32, 64)
        struct.pack_into("<HH", header, 54, 56, 1)
        segment = struct.pack("<IIQQQQQQ", 1, 5, 0, 0, 0, 0, 0, align)
    else:
        struct.pack_into("<I", header, 28, 52)
        struct.pack_into("<HH", header, 42, 32, 1)
        segment = struct.pack("<IIIIIIII", 1, 0, 0, 0, 0, 0, 5, align)
    return bytes(header) + segment


def archive(prefix, abis, *, names=("libapp.so", "libhermes.so"), align=None):
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as z:
        for abi in abis:
            for name in names:
                z.writestr(f"{prefix}{abi}/{name}", elf(abi, align or (16_384 if abi in release.WIDE_ABIS else 4_096)) + name.encode())
    return zipfile.ZipFile(io.BytesIO(data.getvalue()))


class ReleaseAbis(unittest.TestCase):
    def test_bundle_carries_every_cpu_type_and_each_apk_one(self):
        bundle = release.native_alignment(archive("base/lib/", release.RELEASE_ABIS), "base/lib/")
        for abi in release.APK_ABIS:
            apk = release.native_alignment(archive("lib/", [abi]), "lib/")
            self.assertEqual(release.match_native(bundle, apk), abi)

    def test_arm64_only_bundle_is_rejected(self):
        bundle = release.native_alignment(archive("base/lib/", ["arm64-v8a"]), "base/lib/")
        apk = release.native_alignment(archive("lib/", ["arm64-v8a"]), "lib/")
        with self.assertRaisesRegex(ValueError, "every release CPU type"):
            release.match_native(bundle, apk)

    def test_bundle_missing_app_libraries_on_one_cpu_type_is_rejected(self):
        # The 1.2.0 candidate built split APKs in the same Gradle run: x86 lost the app's own libraries.
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as z:
            for abi in release.RELEASE_ABIS:
                names = ("libhermes.so",) if abi.startswith("x86") else ("libhermes.so", "libappmodules.so")
                for name in names:
                    z.writestr(f"base/lib/{abi}/{name}", elf(abi, 16_384 if abi in release.WIDE_ABIS else 4_096) + name.encode())
        bundle = release.native_alignment(zipfile.ZipFile(io.BytesIO(data.getvalue())), "base/lib/")
        apk = release.native_alignment(archive("lib/", ["arm64-v8a"], names=("libhermes.so", "libappmodules.so")), "lib/")
        with self.assertRaisesRegex(ValueError, "differ between CPU types"):
            release.match_native(bundle, apk)

    def test_universal_or_mismatched_apk_is_rejected(self):
        bundle = release.native_alignment(archive("base/lib/", release.RELEASE_ABIS), "base/lib/")
        both = release.native_alignment(archive("lib/", release.APK_ABIS), "lib/")
        with self.assertRaisesRegex(ValueError, "exactly one"):
            release.match_native(bundle, both)
        partial = release.native_alignment(archive("lib/", ["armeabi-v7a"], names=("libapp.so",)), "lib/")
        with self.assertRaisesRegex(ValueError, "differ"):
            release.match_native(bundle, partial)

    def test_alignment_rules_follow_cpu_width(self):
        # 32-bit libraries keep 4 KiB pages; 64-bit libraries need 16 KiB.
        release.native_alignment(archive("lib/", ["armeabi-v7a", "x86"]), "lib/")
        with self.assertRaisesRegex(ValueError, "16-KiB"):
            release.native_alignment(archive("lib/", ["x86_64"], align=4_096), "lib/")

    def test_wrong_elf_class_or_unknown_abi_is_rejected(self):
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as z:
            z.writestr("lib/arm64-v8a/libapp.so", elf("armeabi-v7a", 4_096))
        with self.assertRaisesRegex(ValueError, "native format"):
            release.native_alignment(zipfile.ZipFile(io.BytesIO(data.getvalue())), "lib/")
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as z:
            z.writestr("lib/mips/libapp.so", elf("x86", 4_096))
        with self.assertRaisesRegex(ValueError, "ABI"):
            release.native_alignment(zipfile.ZipFile(io.BytesIO(data.getvalue())), "lib/")


if __name__ == "__main__":
    unittest.main()
