# Windows x64 安装包

在干净的源码目录执行 npm ci 和 npm run build。安装 Inno Setup 6，准备官方 electron-v44.10.2-win32-x64.zip，在 PowerShell 运行以下命令。

    ./packaging/windows/build.ps1 -ElectronZip C:\Downloads\electron-v44.10.2-win32-x64.zip

输出在 releases 目录。此版本使用 WebGPU 或 WebGL 2。原生 RTX World 是独立的实验工程，见 docs/rtx/WORLD.md。
