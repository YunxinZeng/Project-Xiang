param([string]$SdkRoot='', [string]$Model='', [string]$ElectronZip='', [switch]$NoModel)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath "$PSScriptRoot/../..").Path
$hostDir=Join-Path $root 'artifacts\rtx\live'
$bin=Join-Path $hostDir 'bin'
$runtime=Join-Path $hostDir 'runtime'
$zipHash='7af18e85a1537b832924ae3b0e5146602f2f4f4b0c77c74e4ae0dc251ca338f9'
$nrHash='2bc19bc09a7b89dd44f73e2ac0108fcc586e2154bdd0830f242f4f040e28789f'
$srHash='d00b5b0ab29c3ca101b70c3a5ecb3a01b7ef33766a3383a28a18623083e6123e'
if (!$SdkRoot) {
    $SdkRoot=Join-Path $root 'artifacts\rtx\sdk'
    if(!(Test-Path -LiteralPath "$SdkRoot/sl/bin/x64/nvngx_dlss.dll")) {
        $project=-join [char[]](0x6570,0x5b57,0x957f,0x6c99)
        $SdkRoot=Join-Path $env:USERPROFILE "Downloads\$project\artifacts\rtx\sdk"
    }
}
if(!$ElectronZip){
    $ElectronZip=Get-ChildItem -LiteralPath "$env:LOCALAPPDATA\electron\Cache" -Recurse -File -Filter 'electron-v44.10.2-win32-x64.zip'|Where-Object {(Get-FileHash -LiteralPath $_.FullName).Hash -eq $zipHash}|Select-Object -First 1 -ExpandProperty FullName
}
if(!$ElectronZip -or (Get-FileHash -LiteralPath $ElectronZip).Hash -ne $zipHash){throw 'Require the official Electron 44.10.2 win32 x64 zip (-ElectronZip).'}
function Test-XiangVendor([string]$p, [string]$expected) {
    $signature=Get-AuthenticodeSignature -LiteralPath $p
    if((Get-FileHash -LiteralPath $p).Hash -ne $expected -or $signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'NVIDIA Corporation'){
        throw "Expected signed NVIDIA 310.9.16: $p"
    }
}
$sr=Join-Path $SdkRoot 'sl\bin\x64\nvngx_dlss.dll'
Test-XiangVendor $sr $srHash
if(!$Model){$Model=Join-Path $env:LOCALAPPDATA 'RHI\DLSS-NR\310.9.16\nvngx_dlssnr.dll'}
$nr=Join-Path $bin 'nvngx_dlssnr.dll'
$withNR= !$NoModel -and (Test-Path -LiteralPath $Model -PathType Leaf)
if($withNR){Test-XiangVendor $Model $nrHash}
if(!$withNR -and (Test-Path -LiteralPath $nr)){Test-XiangVendor $nr $nrHash;Rename-Item -LiteralPath $nr -NewName ("disabled-"+[guid]::NewGuid().ToString()+".bak")}
foreach($f in 'XiangLive.exe','XiangNGX.dll'){
    if(!(Test-Path -LiteralPath "$bin/$f" -PathType Leaf)){throw 'Build the x64 target first using native/live/build.ps1'}
}
New-Item -ItemType Directory -Path $runtime -Force |Out-Null
tar.exe -xf "$ElectronZip" -C "$runtime"
if($LASTEXITCODE){throw 'Runtime extraction failed'}
Copy-Item -LiteralPath $sr,"$SdkRoot/sl/bin/x64/nvngx_dlss.license.txt" -Destination $bin -Force
if($withNR){Copy-Item -LiteralPath $Model -Destination $bin -Force}
$files=@('bin/mesh.dxil','bin/shade.dxil','bin/city.tri','bin/XiangLive.exe','bin/XiangNGX.dll','bin/nvngx_dlss.dll','runtime/electron.exe','runtime/resources/default_app.asar')
if($withNR){$files+='bin/nvngx_dlssnr.dll'}
$moduleFiles = Get-Content -LiteralPath "$root/native/rtx/sdk-hashes.json" -Raw | ConvertFrom-Json
foreach($dll in 'sl.interposer.dll','sl.common.dll','sl.pcl.dll','sl.reflex.dll','nvngx_dlssg.dll','nvngx_dlssd.dll'){
    $sub="sl/bin/x64/$dll"
    $entry=$moduleFiles|Where-Object { $_.path -eq $sub }
    if(!$entry){throw "No digest for $sub"}
    Test-XiangVendor "$SdkRoot/$sub" $entry.sha256
    Copy-Item -LiteralPath "$SdkRoot/$sub" -Destination $bin -Force
    $files+="bin/$dll"
}
Copy-Item -LiteralPath "$SdkRoot/sl/bin/x64/reflex.license.txt" -Destination $bin -Force
Copy-Item -LiteralPath "$SdkRoot/sl/license.txt" -Destination "$bin/Streamline.license.txt" -Force
$catalog=[ordered]@{}
foreach($f in $files){$catalog[$f]=(Get-FileHash -LiteralPath "$hostDir/$f").Hash.ToLowerInvariant()}
$catalog|ConvertTo-Json|Set-Content -LiteralPath "$hostDir/installed.json" -Encoding ascii
Write-Output "Project Xiang Desktop ready. NGX SR: True, local DLSS-NR: $withNR"
