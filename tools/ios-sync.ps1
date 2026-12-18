param(
  [Parameter(Mandatory)][string]$Directory,
  [string]$Remote,
  [ValidateRange(1,65535)][int]$Port=22,
  [string]$KnownHostsFile,
  [switch]$PersonalDevice,
  [switch]$Provision,
  [switch]$DeviceCheck,
  [switch]$PackageOnly,
  [switch]$DeveloperIPA
)
$ErrorActionPreference = 'Stop'
if (($Provision -or $DeviceCheck -or $DeveloperIPA) -and !$PersonalDevice) {throw 'Specify -PersonalDevice for a signed build'}
if ($PersonalDevice -and !$Remote) {throw 'Supply an SSH target for device operations'}
if ($PackageOnly -and (!$DeveloperIPA -or $DeviceCheck)) {throw 'PackageOnly requires DeveloperIPA and skips DeviceCheck'}
$Directory=[IO.Path]::GetFullPath($Directory, (Get-Location).Path)
Set-Location -LiteralPath "$PSScriptRoot\.."
if (!(Test-Path ios\App\App.xcodeproj\project.pbxproj)) {throw 'Existing iOS project required'}
if (!(Test-Path dist\index.html)) {throw 'Run npm run build first'}
& .\node_modules\.bin\cap.cmd copy ios
if ($LASTEXITCODE) {throw 'Capacitor copy failed'}
[void][IO.Directory]::CreateDirectory($Directory)
$archive=Join-Path $Directory 'Xiang.tar.gz'
& "$env:SystemRoot\System32\tar.exe" --exclude='xcuserdata' --exclude='*.xcuserstate' --exclude='*.mobileprovision' --exclude='*.p12' --exclude='*.pem' --exclude='*.key' --exclude='.build' --exclude='DerivedData' -czf $archive ios/App ios/debug.xcconfig node_modules/@capacitor/app/ios node_modules/@capacitor/app/Package.swift node_modules/@capacitor/preferences/ios node_modules/@capacitor/preferences/Package.swift
if ($LASTEXITCODE) {throw 'Archive failed'}
[IO.File]::WriteAllText((Join-Path $Directory 'Xiang.sha256'),(Get-FileHash $archive).Hash.ToLower()+"  Xiang.tar.gz"+[char]10,[Text.Encoding]::ASCII)
Copy-Item tools/ios-build.sh $Directory
if ($Remote) {
  if ($Remote -notmatch '^[A-Za-z0-9_][a-zA-Z0-9_@.-]+$') {throw 'SSH host must be an existing host or alias'}
  $job='Xiang-'+[Guid]::NewGuid().ToString('N')
  $options=@('-o','BatchMode=yes','-o','ConnectTimeout=12','-o','StrictHostKeyChecking=yes')
  if ($KnownHostsFile) {
    $known=(Resolve-Path -LiteralPath $KnownHostsFile).Path.Replace('\','/')
    $options+=@('-o',('UserKnownHostsFile="' + $known + '"'))
  }
  $ssh=(Get-Command ssh.exe -CommandType Application | Select-Object -First 1).Source
  $scp=Join-Path (Split-Path $ssh) 'scp.exe'
  & $ssh @options -p $Port $Remote "mkdir -m 700 $job"
  if ($LASTEXITCODE) {throw 'SSH connection unsuccessful'}
  $files=@($archive, "$Directory\Xiang.sha256", "$Directory\ios-build.sh")
  if ($PersonalDevice) {
    $flags="XIANG_TEAM=personal XIANG_DEVICE=wired XIANG_PROVISION=$([int]$Provision.IsPresent) XIANG_CHECK=$([int]$DeviceCheck.IsPresent) XIANG_IPA=$([int]$DeveloperIPA.IsPresent) XIANG_PACKAGE_ONLY=$([int]$PackageOnly.IsPresent)"
    $lines=@('#!/bin/bash','set -eu','cd "$(dirname "$0")"','umask 077','exec > build.log 2>&1', 'trap ''echo $? > build.result'' EXIT', "export $flags",'/bin/bash ios-build.sh')
    $entry=Join-Path $Directory 'device.command'
    [IO.File]::WriteAllText($entry,($lines -join [char]10)+[char]10,[Text.Encoding]::ASCII)
    $files+=$entry
  }
  $names=$files | ForEach-Object {Split-Path -Leaf $_}
  Push-Location -LiteralPath $Directory
  try { & $scp @options -P $Port @names "$($Remote):$job/" }
  finally { Pop-Location }
  if ($LASTEXITCODE) {throw 'Transfer failed'}
  Write-Output "Mac build directory: ~/$job"
  if ($PersonalDevice) {
    # Interactive keychain access belongs to the logged-in macOS desktop, never to Windows.
    $run='cd ' + $job + ' && chmod 700 device.command && open -g -a Terminal "$PWD/device.command" || exit 1; for i in {1..600}; do if test -s build.result; then grep -E "^Verified web assets|^Development IPA verified|^App installed|^Launched application|BUILD (SUCCEEDED|FAILED)" build.log; exit "$(cat build.result)"; fi; sleep 2; done; exit 124'
    & $ssh @options -p $Port $Remote $run
  } else {
    & $ssh @options -p $Port $Remote "cd $job && /bin/bash ios-build.sh"
  }
  if ($LASTEXITCODE) {throw "Inspect the build on the Mac in ~/$job (exit $LASTEXITCODE)"}
}
