#!/usr/bin/env bash
# Class Attendance — manual APK build (no Gradle/AndroidX).
# Pipeline: [patch HTML] -> aapt2 compile/link -> javac -> d8 ->
#           zipalign -> apksigner (if signing env vars are set).
#
# Usage: ./build.sh [source.html]
#   DEFAULT (canonical, reproducible): no argument assembles the
#   web-src/ parts (tools/assemble-web.py, manifest order) into the
#   packaged index.html. web-src/ is the source of truth on this
#   branch; the committed asset must match it (--check in gate).
#   LEGACY OPTIONAL IMPORT PATH ONLY: with a web export argument,
#   patch_html.py adapts it into the build dir (the repo asset is
#   never overwritten). patch_html.py refuses a stale export whose
#   APP_VERSION is not the current release version; do not use this
#   path to produce a release from an old export.
#
# Environment:
#   JAVA_HOME           JDK 17 home (default: java from PATH)
#   ANDROID_SDK_ROOT    Android SDK (or ANDROID_HOME; default ~/Android/Sdk)
#   ANDROID_PLATFORM    default android-34
#   BUILD_TOOLS_VERSION default 34.0.0
#   OUTPUT_APK          default dist/Class-Attendance-v3.0.11.apk
#   KEYSTORE_PATH, KEY_ALIAS, KEYSTORE_PASSWORD, KEY_PASSWORD
#                       set all four to sign; unset = unsigned APK.
#                       Never commit a keystore or passwords.
set -euo pipefail

PROJECT="$(cd "$(dirname "$0")" && pwd)"
SRC_HTML="${1:-}"
ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
ANDROID_PLATFORM="${ANDROID_PLATFORM:-android-34}"
BUILD_TOOLS_VERSION="${BUILD_TOOLS_VERSION:-34.0.0}"
ANDROID_JAR="$ANDROID_SDK_ROOT/platforms/$ANDROID_PLATFORM/android.jar"
BT="$ANDROID_SDK_ROOT/build-tools/$BUILD_TOOLS_VERSION"
OUT_APK="${OUTPUT_APK:-$PROJECT/dist/Class-Attendance-v3.0.11.apk}"
BUILD="$PROJECT/build"

if [ -n "${JAVA_HOME:-}" ]; then
  JAVAC="$JAVA_HOME/bin/javac"
  export PATH="$JAVA_HOME/bin:$PATH"  # d8/apksigner launchers call java from PATH
else
  JAVAC="$(command -v javac || true)"
fi
for tool in "$JAVAC" "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner"; do
  if [ -z "$tool" ] || [ ! -x "$tool" ]; then
    echo "Missing build tool: ${tool:-javac}. Set JAVA_HOME (JDK 17) and ANDROID_SDK_ROOT." >&2
    exit 1
  fi
done
if [ ! -f "$ANDROID_JAR" ]; then
  echo "Missing $ANDROID_JAR — install platform $ANDROID_PLATFORM or set ANDROID_PLATFORM." >&2
  exit 1
fi

rm -rf "$BUILD"
mkdir -p "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$BUILD/assets" "$(dirname "$OUT_APK")"

# 1. Asset: canonical bundled asset as-is (default), or the legacy
#    optional patch_html.py import path for a fresh web export.
if [ -n "$SRC_HTML" ]; then
  echo "WARNING: legacy optional import path (patch_html.py on $SRC_HTML)." >&2
  echo "Canonical release builds package app/src/main/assets/index.html as-is." >&2
  python3 "$PROJECT/patch_html.py" "$SRC_HTML" "$BUILD/assets/index.html"
else
  python3 "$PROJECT/tools/assemble-web.py" --output "$BUILD/assets/index.html"
fi

# 1b. Asset guards (both paths): no preview dummy seed may ship, and
#     the asset APP_VERSION must equal the manifest versionName, so a
#     stale asset/export can never silently ride into a release.
for marker in "previewSeed" "name:'Dummy Student '+n" \
              "for(var n=401;n<=460;n++)" "/* Preview seed"; do
  if grep -Fq "$marker" "$BUILD/assets/index.html"; then
    echo "FAIL: dummy seed marker in packaged asset: $marker" >&2
    exit 1
  fi
done
MANIFEST_VERSION="$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' \
  "$PROJECT/app/src/main/AndroidManifest.xml" | head -1)"
ASSET_VERSION="$(sed -n "s/.*window\.APP_VERSION='\([^']*\)'.*/\1/p" \
  "$BUILD/assets/index.html" | head -1)"
if [ -z "$MANIFEST_VERSION" ] || [ -z "$ASSET_VERSION" ]; then
  echo "FAIL: could not read manifest versionName / asset APP_VERSION." >&2
  exit 1
fi
if [ "$MANIFEST_VERSION" != "$ASSET_VERSION" ]; then
  echo "FAIL: version mismatch manifest=$MANIFEST_VERSION asset APP_VERSION=$ASSET_VERSION" >&2
  echo "Bump the canonical asset APP_VERSION (or manifest) so they match; refusing to package a stale asset." >&2
  exit 1
fi
echo "Asset guards OK: no dummy seed, APP_VERSION=$ASSET_VERSION matches manifest."

# 2. Launcher icons: the repo carries vector/adaptive XML only
#    (drawable/ic_launcher_foreground.xml + mipmap-anydpi-v26), no
#    binary PNGs. Pre-API-26 launchers need mipmap PNGs, generated
#    here into the build-dir res overlay (never into the repo) by a
#    pure-stdlib Python PNG writer (zlib/struct only, no PIL), same
#    black squircle + white clipboard-check geometry as the vector.
python3 - "$BUILD/gen-res" <<'PYEOF'
import binascii, math, os, struct, sys, zlib

def clamp01(v):
    return 0.0 if v < 0.0 else (1.0 if v > 1.0 else v)

def rrect_sdf(x, y, cx, cy, hx, hy, r):
    qx = abs(x - cx) - (hx - r)
    qy = abs(y - cy) - (hy - r)
    ax, ay = max(qx, 0.0), max(qy, 0.0)
    return math.hypot(ax, ay) + min(max(qx, qy), 0.0) - r

def seg_dist(x, y, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)
    t = 0.0 if t < 0.0 else (1.0 if t > 1.0 else t)
    return math.hypot(x - (x1 + t * dx), y - (y1 + t * dy))

def render(size, round_icon):
    scale = size / 108.0  # pixels per canvas unit
    rows = []
    for py in range(size):
        y = (py + 0.5) / scale
        row = bytearray()
        for px in range(size):
            x = (px + 0.5) / scale
            if round_icon:
                bg_d = math.hypot(x - 54, y - 54) - 50
            else:  # squircle: rounded rect 4..104, radius 20
                bg_d = rrect_sdf(x, y, 54, 54, 50, 50, 20)
            bg_cov = clamp01(0.5 - bg_d * scale)
            if bg_cov <= 0.0:
                row += b"\x00\x00\x00\x00"
                continue
            glyph_d = min(
                abs(rrect_sdf(x, y, 54, 54, 16, 24, 4)) - 2.5,   # clipboard
                rrect_sdf(x, y, 54, 28.5, 10, 5.5, 3),           # clip
                seg_dist(x, y, 46, 56, 52, 62) - 2.5,            # check
                seg_dist(x, y, 52, 62, 64, 49) - 2.5)
            glyph_cov = clamp01(0.5 - glyph_d * scale)
            v = int(round(255 * clamp01(glyph_cov / bg_cov)))
            row += bytes((v, v, v, int(round(255 * bg_cov))))
        rows.append(b"\x00" + bytes(row))
    raw = b"".join(rows)
    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", binascii.crc32(tag + data) & 0xffffffff)
    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(raw, 9))
           + chunk(b"IEND", b""))
    return png

out = sys.argv[1]
for density, size in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96),
                      ("xxhdpi", 144), ("xxxhdpi", 192)):
    d = os.path.join(out, "mipmap-" + density)
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "ic_launcher.png"), "wb") as f:
        f.write(render(size, False))
    with open(os.path.join(d, "ic_launcher_round.png"), "wb") as f:
        f.write(render(size, True))
print("generated pre-API26 launcher PNGs into", out)
PYEOF

# 3. Compile + link resources (generates R.java and the base APK).
#    Repo res (vector/adaptive XML) + generated PNG overlay.
"$BT/aapt2" compile --dir "$PROJECT/app/src/main/res" -o "$BUILD/res.zip"
"$BT/aapt2" compile --dir "$BUILD/gen-res" -o "$BUILD/gen-res.zip"
"$BT/aapt2" link \
  -I "$ANDROID_JAR" \
  --manifest "$PROJECT/app/src/main/AndroidManifest.xml" \
  -A "$BUILD/assets" \
  --java "$BUILD/gen" \
  -o "$BUILD/base.apk" \
  "$BUILD/res.zip" "$BUILD/gen-res.zip"

# 4. Compile Java sources
find "$PROJECT/app/src/main/java" "$BUILD/gen" -name '*.java' > "$BUILD/sources.txt"
"$JAVAC" -encoding UTF-8 -source 17 -target 17 \
  -cp "$ANDROID_JAR" -d "$BUILD/classes" @"$BUILD/sources.txt"

# 5. Dex
mapfile -t CLASS_FILES < <(find "$BUILD/classes" -name '*.class')
"$BT/d8" --lib "$ANDROID_JAR" --min-api 21 \
  --output "$BUILD/dex" "${CLASS_FILES[@]}"

# 6. Add classes.dex to the APK and align
python3 - "$BUILD/base.apk" "$BUILD/dex/classes.dex" <<'PY'
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, "a", zipfile.ZIP_DEFLATED) as z:
    z.write(dex, "classes.dex")
PY
"$BT/zipalign" -f -p 4 "$BUILD/base.apk" "$BUILD/aligned.apk"

# 7. Sign if signing env vars are provided; otherwise ship unsigned
if [ -n "${KEYSTORE_PATH:-}" ]; then
  : "${KEY_ALIAS:?set KEY_ALIAS}" "${KEYSTORE_PASSWORD:?set KEYSTORE_PASSWORD}" "${KEY_PASSWORD:?set KEY_PASSWORD}"
  "$BT/apksigner" sign \
    --ks "$KEYSTORE_PATH" \
    --ks-key-alias "$KEY_ALIAS" \
    --ks-pass "pass:$KEYSTORE_PASSWORD" \
    --key-pass "pass:$KEY_PASSWORD" \
    --v1-signing-enabled true \
    --v2-signing-enabled true \
    --v3-signing-enabled true \
    --out "$OUT_APK" "$BUILD/aligned.apk"
  "$BT/apksigner" verify --verbose "$OUT_APK" | head -5
else
  cp "$BUILD/aligned.apk" "$OUT_APK"
  echo "WARNING: unsigned APK (set KEYSTORE_PATH/KEY_ALIAS/KEYSTORE_PASSWORD/KEY_PASSWORD to sign)." >&2
  echo "An unsigned APK cannot update an existing signed install." >&2
fi

echo "Built: $OUT_APK"
ls -lh "$OUT_APK"
BADGING="$("$BT/aapt2" dump badging "$OUT_APK")"
echo "$BADGING" | grep -E "package:|application-label:|sdkVersion|targetSdkVersion" || true
# Updater permission contract: exactly these five, nothing else.
PERMISSIONS="$(echo "$BADGING" | sed -n "s/.*uses-permission: name='\([^']*\)'.*/\1/p" | sort)"
EXPECTED_PERMISSIONS="$(printf '%s\n' \
  android.permission.ACCESS_NETWORK_STATE \
  android.permission.INTERNET \
  android.permission.POST_NOTIFICATIONS \
  android.permission.RECEIVE_BOOT_COMPLETED \
  android.permission.REQUEST_INSTALL_PACKAGES | sort)"
if [ "$PERMISSIONS" != "$EXPECTED_PERMISSIONS" ]; then
  echo "FAIL: APK permissions differ from the updater allowlist." >&2
  echo "Declared:" >&2; echo "$PERMISSIONS" >&2
  echo "Expected:" >&2; echo "$EXPECTED_PERMISSIONS" >&2
  exit 1
fi
echo "Updater permission allowlist verified (5)."
