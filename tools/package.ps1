# Run in the project root after building dist and optionally the synchronized Android package.
$ErrorActionPreference = 'Stop'
$version = (Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json).version
$prefix = "Project-Xiang-$version"
$folder = Join-Path 'artifacts' ("stage-" + [System.Guid]::NewGuid().ToString('N'))
$target = Join-Path 'releases' $prefix
New-Item -ItemType Directory -Path "$folder/tools", $target -Force | Out-Null
if (-not (Test-Path -LiteralPath dist/index.html) -or -not (Test-Path -LiteralPath dist/editor.html)){throw 'Build both entries first'}
Copy-Item -LiteralPath dist -Destination $folder -Recurse
Copy-Item -LiteralPath tools/serve.mjs -Destination "$folder/tools"
Copy-Item -LiteralPath '启动数字长沙.bat' -Destination $folder
$zip = Join-Path $target "$prefix-Windows-Web.zip"
Compress-Archive -Path "$folder/*" -DestinationPath $zip -Force
git archive --format=zip --output="$target/$prefix-Source.zip" HEAD
if($LASTEXITCODE -ne 0){throw 'source archive failed'}
$apk = 'android/app/build/outputs/apk/debug/app-debug.apk'
if (Test-Path -LiteralPath $apk) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [System.IO.Compression.ZipFile]::OpenRead((Resolve-Path $apk))
    try {
        foreach ($page in 'index.html','editor.html','xiang.json','grain.ktx2','people/male.glb','people/female.glb','people/huangxing.glb','basis/basis_transcoder.wasm','content/landmarks.json'){
            $stream = $archive.GetEntry("assets/public/$page").Open()
            try {
                if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath "dist/$page").Hash){throw "Stale APK $page"}
            } finally { $stream.Dispose() }
        }
    } finally { $archive.Dispose() }
    Copy-Item -LiteralPath $apk -Destination "$target/$prefix-Android-debug.apk"
}
Get-ChildItem -LiteralPath $target -File | Where-Object {$_.Extension -in '.apk','.zip'} | ForEach-Object {
    ((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash + '  ' + $_.Name)
} | Set-Content -LiteralPath "$target/SHA256SUMS.txt" -Encoding ascii
Get-Content -LiteralPath "$target/SHA256SUMS.txt"
