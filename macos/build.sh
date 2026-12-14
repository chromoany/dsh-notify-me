#!/bin/bash
# Build "DSH Notify.app" next to this script (macOS only, needs Xcode CLT).
# The binary is universal (arm64 + x86_64) because the built bundle is shipped
# inside the npm package; the bundled icon.icns is the fallback when DSH Desktop
# is not installed at the default location (CI has no /Applications copy).
set -euo pipefail
cd "$(dirname "$0")"
APP="DSH Notify.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
BIN="$APP/Contents/MacOS/dsh-notify"
swiftc -O -target arm64-apple-macos11.0 -o "$BIN-arm64" DSHNotify.swift
swiftc -O -target x86_64-apple-macos11.0 -o "$BIN-x86_64" DSHNotify.swift
lipo -create "$BIN-arm64" "$BIN-x86_64" -output "$BIN"
rm -f "$BIN-arm64" "$BIN-x86_64"
chmod 755 "$BIN"
ICON_SRC="/Applications/DeepSeek Harness.app/Contents/Resources/icon.icns"
if [ ! -f "$ICON_SRC" ] && [ -f "icon.icns" ]; then
  ICON_SRC="icon.icns"
fi
ICON_KEY=""
if [ -f "$ICON_SRC" ]; then
  cp "$ICON_SRC" "$APP/Contents/Resources/icon.icns"
  ICON_KEY="<key>CFBundleIconFile</key><string>icon</string>"
fi
cat > "$APP/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>local.dsh.notify-me</string>
<key>CFBundleName</key><string>DSH Notify</string>
<key>CFBundleDisplayName</key><string>DSH Notify</string>
<key>CFBundleExecutable</key><string>dsh-notify</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSUIElement</key><true/>
<key>LSMinimumSystemVersion</key><string>11.0</string>
$ICON_KEY
</dict></plist>
EOF
codesign --force --deep --sign - "$APP"
echo "built: $(pwd)/$APP"
