param([string]$SdkRoot="artifacts/rtx/sdk",[string]$Target="artifacts/rtx/native")
$ErrorActionPreference='Stop'
$sdk=(Resolve-Path -LiteralPath $SdkRoot).Path
$dst=[IO.Path]::GetFullPath($Target)
$build=Join-Path $dst 'build'
$bin=Join-Path $dst 'bin'
$files=Get-Content -LiteralPath "$PSScriptRoot/sdk-hashes.json" -Raw|ConvertFrom-Json
foreach($file in $files){
  $p=Join-Path $sdk $file.path
  if((Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -ne $file.sha256){throw "SDK digest mismatch $p"}
  if($p.EndsWith('.dll')){
    $sig=Get-AuthenticodeSignature -LiteralPath $p
    if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'NVIDIA Corporation'){throw "NVIDIA signature verification failed $p"}
  }
}
cmake -S "$PSScriptRoot" -B "$build" -G "Visual Studio 17 2022" -A x64 "-DDLSS_DIR=$sdk/dlss" "-DSL_DIR=$sdk/sl"
if($LASTEXITCODE){throw "CMake configure failed"}
cmake --build "$build" --config Release --parallel 3
if($LASTEXITCODE){throw "Build failed"}
New-Item -Path $bin -ItemType Directory -Force |Out-Null
foreach($file in $files){
  if($file.path.EndsWith('.dll')){Copy-Item -LiteralPath (Join-Path $sdk $file.path) -Destination $bin -Force}
}
Copy-Item -Path "$sdk/sl/bin/x64/*.license.txt" -Destination $bin -Force
Copy-Item -LiteralPath "$sdk/sl/license.txt" -Destination "$bin/Streamline-LICENSE.txt" -Force
foreach($name in 'XiangStreamline.exe','XiangRTX.exe','XiangNGX.dll'){Copy-Item -LiteralPath "$build/Release/$name" -Destination $bin -Force}
& "$bin/XiangStreamline.exe"
if($LASTEXITCODE){throw 'Streamline probe failed'}
& "$bin/XiangRTX.exe"
if($LASTEXITCODE){throw 'NGX probe failed'}
