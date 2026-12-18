$ErrorActionPreference='Stop'
$sdk=(Resolve-Path 'artifacts/rtx/sdk').Path
$dst=[IO.Path]::GetFullPath((Join-Path (Get-Location).Path 'artifacts\rtx\live'))
$bin=Join-Path $dst 'bin'
$files=Get-Content -LiteralPath "$PSScriptRoot/../rtx/sdk-hashes.json" -Raw|ConvertFrom-Json
foreach($file in $files){
  $p=Join-Path $sdk $file.path
  if((Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -ne $file.sha256){throw "SDK mismatch $p"}
  if($p.EndsWith('.dll')){
    $sig=Get-AuthenticodeSignature -LiteralPath $p
    if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'NVIDIA Corporation'){throw "NVIDIA signature failed $p"}
  }
}
cmake -S $PSScriptRoot -B "$dst/build" -G "Visual Studio 17 2022" -A x64 "-DDLSS_DIR=$sdk/dlss" "-DSL_DIR=$sdk/sl"
if($LASTEXITCODE){throw 'Configuration failed'}
cmake --build "$dst/build" --config Release --target XiangLive --parallel 4
if($LASTEXITCODE){throw 'Live build failed'}
New-Item -ItemType Directory -Path $bin -Force |Out-Null
Copy-Item -LiteralPath "$dst/build/Release/XiangLive.exe","$dst/build/lab/Release/XiangNGX.dll","$sdk/sl/bin/x64/nvngx_dlss.dll","$sdk/sl/bin/x64/nvngx_dlss.license.txt" -Destination $bin -Force
$dxc=Get-ChildItem -Path "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\dxc.exe" -File | Sort-Object {[version]$_.Directory.Parent.Name} -Descending|Select-Object -First 1
if(!$dxc){ throw 'Install the Windows SDK with dxc' }
foreach($shader in 'mesh','shade'){
    & $dxc.FullName -T cs_6_5 -E $shader -O3 -Fo "$bin/$shader.dxil" "$PSScriptRoot/transport.hlsl"
    if($LASTEXITCODE){throw "DXR $shader shader failed"}
}
node tools/live/geometry.mjs $bin
if($LASTEXITCODE){throw 'City geometry failed'}
