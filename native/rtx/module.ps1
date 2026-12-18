# Desktop lab only. Never enumerate a web folder or load a community pack.
param(
  [ValidateSet('install','check','probe','run','remove')][string]$Action='check',
  [string]$SdkRoot='artifacts/rtx/sdk',
  [string]$AdapterRoot='artifacts/rtx/native/bin',
  [string]$Sequence='artifacts/rtx/probe'
)
$ErrorActionPreference='Stop'
$descriptor=Get-Content -Raw -LiteralPath "$PSScriptRoot/adapter.json" | ConvertFrom-Json
if($descriptor.abi -ne 1 -or $descriptor.id -ne 'xiang.ngx' -or $descriptor.version -notmatch '^\d+\.\d+\.\d+$'){throw 'Unknown ABI'}
$base=Join-Path (Get-Location).Path 'artifacts\rtx\modules\xiang.ngx'
$slot=Join-Path $base $descriptor.version
$vendor=Get-Content -Raw -LiteralPath "$PSScriptRoot/sdk-hashes.json"|ConvertFrom-Json|Where-Object { $_.path.EndsWith('.dll') }
function Test-XiangModule([string]$dir) {
  $expected=@{}
  foreach ($entry in @($descriptor.binaries)+@($vendor)){
    $name=Split-Path $entry.path -Leaf
    $expected[$name]=$true
    $file=Join-Path $dir $name
    if((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $entry.sha256){throw "Binary mismatch $name"}
    if($entry.path.StartsWith('sl/')){
      $sig=Get-AuthenticodeSignature -LiteralPath $file
      if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'NVIDIA Corporation'){throw "Invalid NVIDIA signature $name"}
    }
  }
  foreach ($item in Get-ChildItem -LiteralPath $dir -File -Force) {
    if($item.Extension -in '.exe','.dll' -and !$expected[$item.Name]){throw "Unexpected module $($item.Name)"}
  }
}
if($Action -eq 'install' -and !(Test-Path -LiteralPath $slot)){
  $incoming=Join-Path $base ([guid]::NewGuid().ToString() + '.pending')
  New-Item -ItemType Directory -Path $incoming -Force|Out-Null
  foreach ($entry in $descriptor.binaries){Copy-Item -LiteralPath (Join-Path $AdapterRoot $entry.path) -Destination $incoming}
  foreach ($entry in $vendor){Copy-Item -LiteralPath (Join-Path $SdkRoot $entry.path) -Destination $incoming}
  Copy-Item -LiteralPath "$SdkRoot/sl/license.txt" -Destination "$incoming/Streamline-LICENSE.txt"
  Copy-Item -Path "$SdkRoot/sl/bin/x64/*.license.txt" -Destination $incoming
  Test-XiangModule $incoming
  Rename-Item -LiteralPath $incoming -NewName $descriptor.version
}
if(!(Test-Path -LiteralPath $slot -PathType Container)){throw 'No installed module. Run install first.'}
Test-XiangModule $slot
Write-Output "xiang.ngx $($descriptor.version) ABI 1 - $slot"
switch ($Action) {
  'remove' {
    $archive=$descriptor.version + '-' + [guid]::NewGuid().ToString() + '.disabled'
    Rename-Item -LiteralPath $slot -NewName $archive
    Write-Output "Offline archive: $archive"
  }
  'probe' {
    & "$slot/XiangStreamline.exe"
    if($LASTEXITCODE){throw 'SL probe failed'}
    & "$slot/XiangRTX.exe"
    if($LASTEXITCODE){throw 'NGX probe failed'}
  }
  'run' {
    $source=(Resolve-Path -LiteralPath $Sequence).Path
    & "$slot/XiangRTX.exe" $source --probe-swap
    if($LASTEXITCODE){throw 'NGX evaluation failed'}
  }
}
