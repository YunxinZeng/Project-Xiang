[Setup]
AppId=ProjectXiangDesktop
AppName=数字长沙
AppVersion=0.6.6
AppPublisher=YunxinZeng
AppPublisherURL=https://github.com/YunxinZeng/Project-Xiang
DefaultDirName={localappdata}\Programs\ProjectXiang
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
OutputDir=..\..\releases
OutputBaseFilename=Project-Xiang-0.6.6-Windows-x64-Setup
Compression=lzma2/fast
UninstallDisplayIcon={app}\ProjectXiang.exe
WizardStyle=modern
[Files]
Source: "..\..\artifacts\win-x64\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[Tasks]
Name: desktopicon; Description: Desktop icon
[Icons]
Name: "{autoprograms}\数字长沙"; Filename: "{app}\ProjectXiang.exe"
Tasks: desktopicon; Name: "{autodesktop}\数字长沙"; Filename: "{app}\ProjectXiang.exe"
[Run]
Filename: "{app}\ProjectXiang.exe"; Description: "启动数字长沙"; Flags: postinstall nowait skipifsilent

