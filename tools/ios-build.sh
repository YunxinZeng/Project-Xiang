#!/bin/bash
# Run from the transfer directory on macOS, or from a checkout. Never copy signing data to the host.
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
export LC_ALL=C
transfer="$PWD"
umask 077
if [ -f Xiang.tar.gz ]; then
  shasum -a 256 -c Xiang.sha256
  root="$(mktemp -d "$HOME/XiangBuild.XXXXXXXX")"
  tar -xzf Xiang.tar.gz -C "$root"
  cd "$root"
fi
test -f ios/App/App/public/index.html
sw_vers
uname -m
date
df -h . | tail -1
if [ -d /Applications/Xcode.app/Contents/Developer ]; then
  export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
xcodebuild -version
xcodebuild -showsdks
device_info="$(mktemp)"
trap 'rm -f "$device_info"' EXIT
xcrun devicectl list devices --timeout 20 --json-output "$device_info" >/dev/null
python3 - "$device_info" <<'PY'
import json, sys
for d in json.load(open(sys.argv[1]))["result"]["devices"]:
    hw, sw, conn = (d[k] for k in ['hardwareProperties', 'deviceProperties', 'connectionProperties'])
    if hw.get('productType')=='iPhone18,1':
        print('iPhone 17 Pro',sw.get('osVersionNumber'),conn.get('pairingState'),conn.get('tunnelState'),sw.get('developerModeStatus'))
PY
security find-identity -v -p codesigning | tail -1
if nc -zw1 127.0.0.1 22; then echo 'SSH listener up'; else echo 'SSH listener unavailable'; fi
base=(-project ios/App/App.xcodeproj -scheme App -configuration Debug -derivedDataPath "$HOME/Library/Developer/XiangBuild/DerivedData" -jobs 3 -skipPackageUpdates)
if [ -z "${XIANG_TEAM:-}" ]; then
  xcodebuild "${base[@]}" -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
fi
# Never infer authorization from the presence of an account or a device.
team="${XIANG_TEAM:-}"
device="${XIANG_DEVICE:-}"
if [ "$team" = personal ]; then
  team=$(defaults export com.apple.dt.Xcode - | python3 -c '
import plistlib,re,sys
teams = plistlib.loads(sys.stdin.buffer.read()).get("IDEProvisioningTeamByIdentifier", {})
ids = {t["teamID"] for ts in teams.values() for t in ts if t.get("isFreeProvisioningTeam") and re.fullmatch("[A-Z0-9]{10}", t.get("teamID",""))}
if len(ids) != 1: sys.exit("Select a single Xcode development team via XIANG_TEAM")
print(next(iter(ids)))')
fi
if [ -z "$team" ]; then
  [ -z "$device" ] || { echo "XIANG_TEAM is required for installation"; exit 1; }
  echo "Unsigned build only"
  exit 0
fi
destination=generic/platform=iOS
if [ -n "$device" ]; then
  device=$(python3 - "$device_info" "$device" <<'PY'
import json, sys
devices=json.load(open(sys.argv[1]))["result"]["devices"]
found=[]
for d in devices:
    hw, conn, sw = d["hardwareProperties"], d["connectionProperties"], d["deviceProperties"]
    if hw.get("productType")!="iPhone18,1" or conn.get("pairingState")!="paired": continue
    if sys.argv[2]=="wired":
        if conn.get("transportType")!="wired": continue
    elif sys.argv[2] not in (d["identifier"],hw.get("udid")): continue
    if sw.get("developerModeStatus")=="enabled" and hw.get("udid"): found.append(hw["udid"])
if len(found)!=1: sys.exit("Expected one paired iPhone 17 Pro with Developer Mode enabled")
print(found[0])
PY
)
  xcrun devicectl device info details --device "$device" --timeout 25 >/dev/null
  xcrun devicectl device info ddiServices --device "$device" --timeout 25 >/dev/null
  destination="platform=iOS,id=$device"
fi
flags=()
if [ "${XIANG_PROVISION:-0}" = 1 ]; then
  flags+=(-allowProvisioningUpdates)
  if [ -n "$device" ]; then flags+=(-allowProvisioningDeviceRegistration); fi
fi
xcodebuild "${base[@]}" -destination "$destination" ${flags[@]+"${flags[@]}"} DEVELOPMENT_TEAM="$team" build
app="$HOME/Library/Developer/XiangBuild/DerivedData/Build/Products/Debug-iphoneos/App.app"
codesign --verify --deep --strict "$app"
test "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")" = local.xiang.game
python3 - "$app" <<'PY'
from pathlib import Path
import sys
html=Path("ios/App/App/public")
files=[f for f in html.rglob("*") if f.is_file()]
for f in files:
    if (Path(sys.argv[1])/"public"/f.relative_to(html)).read_bytes()!=f.read_bytes():
        sys.exit("Stale web content: "+str(f))
print("Verified web assets:",len(files))
PY
if [ "${XIANG_IPA:-0}" = 1 ]; then
  # A private, development-signed package for the registered test device only.
  staging=$(mktemp -d "$transfer/Export.XXXXXXXX")
  mkdir "$staging/Payload"
  ditto "$app" "$staging/Payload/App.app"
  (cd "$staging" && ditto -c -k --norsrc --keepParent Payload Xiang-dev.ipa &&
    unzip -q Xiang-dev.ipa -d check && codesign --verify --deep --strict check/Payload/App.app)
  echo "Development IPA verified: $staging/Xiang-dev.ipa"
fi
if [ -n "$device" ] && [ "${XIANG_PACKAGE_ONLY:-0}" != 1 ]; then
  xcrun devicectl device install app --device "$device" --timeout 90 "$app"
  if [ "${XIANG_CHECK:-0}" = 1 ]; then
    xcrun devicectl device process launch --device "$device" --timeout 30 --terminate-existing --environment-variables '{"XIANG_DEVICE_CHECK":"1"}' local.xiang.game
  else
    xcrun devicectl device process launch --device "$device" --timeout 30 local.xiang.game
  fi
fi
