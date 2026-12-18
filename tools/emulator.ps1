param([string]$Avd = 'Medium_Phone_API_37.0', [string]$Gpu = 'host')
$ErrorActionPreference = 'Stop'
$adb = Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'
$emu = Join-Path $env:ANDROID_HOME 'emulator\emulator.exe'
$serial = 'emulator-5580'
$apk = (Resolve-Path 'android/app/build/outputs/apk/debug/app-debug.apk').Path
if ($Avd -notmatch '^[A-Za-z0-9_.-]+$' -or $Gpu -notin @('host','auto','swiftshader','software')) {throw 'Invalid test configuration'}
if ((& $adb devices | Out-String).Contains($serial) -or (Get-NetTCPConnection -State Listen -LocalPort 5580,5581 -ErrorAction SilentlyContinue)) {throw 'Emulator slot in use'}
$proc = Start-Process -WindowStyle Hidden -FilePath $emu -ArgumentList "-avd $Avd -read-only -no-window -no-snapshot -no-audio -no-boot-anim -port 5580 -gpu $Gpu" -PassThru -RedirectStandardOutput artifacts/emu.log -RedirectStandardError artifacts/emu-err.log
try {
  for($i=0;$i -lt 100;$i++){
    Start-Sleep -Seconds 2
    if($proc.HasExited){Get-Content artifacts/emu-err.log -Tail 10;throw 'Emulator exited'}
    if((& $adb -s $serial shell getprop sys.boot_completed 2>$null) -eq '1'){break}
  }
  if($i -eq 100){throw 'boot timeout'}
  & $adb -s $serial shell input keyevent KEYCODE_WAKEUP
  & $adb -s $serial shell wm dismiss-keyguard
  & $adb -s $serial install -r $apk
  if($LASTEXITCODE -ne 0){throw 'install failed'}
  & $adb -s $serial shell am start -W -n local.xiang.game/.MainActivity
  Start-Sleep -Seconds 11
  & $adb -s $serial shell uiautomator dump /sdcard/xiang-ui.xml | Out-Null
  $ui = (& $adb -s $serial shell cat /sdcard/xiang-ui.xml | Out-String)
  if ($ui -match 'text="Got it"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"') {
    $tx = [int](([int]$Matches[1] + [int]$Matches[3])/2)
    $ty = [int](([int]$Matches[2] + [int]$Matches[4])/2)
    & $adb -s $serial shell input tap $tx $ty
    Start-Sleep -Seconds 1
  }
  $appPid = (& $adb -s $serial shell pidof local.xiang.game)
  & $adb -s $serial shell screencap -p /sdcard/xiang.png
  & $adb -s $serial pull /sdcard/xiang.png artifacts/android-home.png
  if(!$appPid){throw 'not running'}
  $port = (& $adb -s $serial forward tcp:0 "localabstract:webview_devtools_remote_$appPid")
  node tools/webview.mjs $port
  if ($LASTEXITCODE -ne 0){throw 'WebView test failed'}
  & $adb -s $serial shell screencap -p /sdcard/xiang.png
  & $adb -s $serial pull /sdcard/xiang.png artifacts/android-game.png
}finally {
  if($port){& $adb -s $serial forward --remove "tcp:$port"}
  if($appPid){& $adb -s $serial logcat --pid=$appPid -d -t 500 | Select-String -Pattern 'CONSOLE|AndroidRuntime|Capacitor/Console|WebGL|WebGPU' | Set-Content artifacts/webview.log}
  if(!$proc.HasExited){& $adb -s $serial emu kill}
}
