param([Parameter(Mandatory)][string]$ElectronZip,[string]$Compiler="$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe")
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/../.."
if((Get-FileHash $ElectronZip).Hash -ne '7af18e85a1537b832924ae3b0e5146602f2f4f4b0c77c74e4ae0dc251ca338f9'){throw 'Expected official electron-v44.10.2-win32-x64.zip'}
$d='artifacts/win-x64'
New-Item -ItemType Directory "$d/resources/app" | Out-Null
tar.exe -xf $ElectronZip -C $d
if($LASTEXITCODE){throw 'Extraction failed'}
Rename-Item "$d/electron.exe" ProjectXiang.exe
Remove-Item -LiteralPath "$d/resources/default_app.asar"
Copy-Item -Recurse dist,LICENSE,THIRD_PARTY_NOTICES.md,packaging/windows/main.cjs,packaging/windows/package.json "$d/resources/app"
& $Compiler /Qp packaging/windows/setup.iss
if($LASTEXITCODE){throw 'Compilation failed'}
