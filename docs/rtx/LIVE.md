# 数字长沙 · RTX Live

Windows x64　/　0.6.6　/　experiment/rtx-live　/　2026-12-16

当前分支新增的功能、依赖和测试结果见 [RTX World](WORLD.md)。下文保留 f7ff2f3 版本的历史记录。

## 怎么玩

保留整个解压目录，双击「启动 RTX 桌面版.bat」。本机源码目录已安装运行组件。新解压目录首次启动要从这台电脑的本地缓存校验和安装组件，需保留原有 SDK、Electron 缓存及 NVIDIA 模型。普通浏览器、Android 和 iOS 继续使用原有渲染后端。网页主菜单的「RTX 图形」只在支持启动的本机服务中提供桌面入口。进入独立窗口后，F11 切换全屏，Esc 暂停，WASD 驾驶或步行，F 上下车。主菜单或暂停菜单可打开「RTX 图形」。

- 默认输出 3440 × 1440，窗口化会缩放到当前工作区。命令行运行 `node tools/live/launch.mjs` 为 1920 × 1080，加 `--wide` 为超宽屏，加 `--small` 为 1280 × 720。
- 首次运行使用 DLSS 质量模式。原生分辨率、DLSS 质量、DLAA 三选一，神经渲染可单独开关。结构和色调进入模型，融合比例控制最终合成。默认分别为 45%、40%、62%。融合调到零仍会执行模型，测成本应关闭开关。只有一个已校验模型，版本只读。
- 首次进入桌面版优先选用「桌面极高」资源包及其依赖，已有选择优先。切换资产后先保存进度再重启窗口。网页和桌面、不同解压目录之间独立存储，保留原目录。存档和设置位于桌面目录的 `artifacts/rtx/live/profile`，自动测试单独使用 test-profile。更换目录前关闭窗口，备份整个 profile，避免覆盖其他存档。
- 实际启用时，在 RTX 图形页可以看到实时分辨率、处理帧数、GPU 耗时和模型状态。游戏目标频率 60 Hz，菜单降低更新频率。查看 `artifacts/rtx/live/desktop.log`，确认 NR create=0 loaded=1、active 为 true 且 nr 大于零。

## 安装与恢复

Node.js 24.12 或更新版本，本机使用 26.13.1。包内附本项目的 XiangLive.exe、XiangNGX.dll 和分包后的游戏。没有打包 NVIDIA 运行库、神经模型、Electron 运行时、用户存档或其他游戏的任何文件。运行包面向这台已准备好依赖的电脑。

```powershell
# 在目录根执行安装或修复
powershell.exe -NoProfile -File tools/live/install.ps1
# 也可以只安装实时超分辨率及 DLAA
powershell.exe -NoProfile -File tools/live/install.ps1 -NoModel
```

安装过程核对 Electron 44.10.2 x64 官方 zip 的 SHA-256、NVIDIA 运行库与模型的 Authenticode 发布者、签名状态和 SHA-256。可以用 -SdkRoot、-ElectronZip、-Model 传入同版本文件。SDK 根目录下需有 sl/bin/x64 的 nvngx_dlss.dll 及许可，默认先找本目录 artifacts/rtx/sdk，再找用户下载目录中的数字长沙项目。缺失模型时只保留独立可用的模式。退出程序后重新运行不带 -NoModel 的安装即可重新检测。不要用同名转发库替代模型。

从源码编译时沿用 [资产包构建](PACKS.md) 和 [SDK 清单](RTX.md)，先准备路面贴图、模型及本机 SDK。执行 `npm run build:desktop`、`powershell.exe -NoProfile -File native/live/build.ps1`、安装及启动命令。原生构建使用 VS 2022 x64 和 CMake。更新二进制后需重新安装以刷新安装清单。

## 接入依据和范围

- 在用户指定的 SkynizzOptiScaler-DLSS5 汉化工程中核对了源码目录下 OptiScaler/dlssnr/DlssNr_Proxy.cpp 的参数名及调用约定。运行使用本项目的 D3D12 设备、交换链和项目标识，不使用代理或注入。没有修改其他游戏、驱动或缓存内的模型。
- 实测本机签名模型为 `%LOCALAPPDATA%\RHI\DLSS-NR\310.9.16\nvngx_dlssnr.dll`，266424944 字节，SHA-256 为 `2bc19bc09a7b89dd44f73e2ac0108fcc586e2154bdd0830f242f4f040e28789f`。相关代码在 native/live/nr.cpp。用 NGX D3D12 的 Reserved18 创建特性并执行 EvaluateFeature。该编号和参数是特定版本实验接口，升级驱动、运行库或模型后必须复验。
- [Streamline 2.14.16](https://github.com/NVIDIA-RTX/Streamline/releases/tag/v2.14.16) 的本机探针仍报 eErrorFeatureMissing，检查的包内未找到 sl.dlss_nr.dll。[DLSS 310.9.16](https://github.com/NVIDIA/DLSS/releases/tag/v310.9.16) 的 NGX 调用与上述本机模型组成这条实验路径。正式分发前仍需经 [NVIDIA 开发者渠道](https://developer.nvidia.com/rtx/streamline/) 核实支持的 API 与分发条件。
- Three.js WebGPU 输出场景颜色、速度、相机空间深度和材质遮罩。用线性 HDR 合成环境光遮蔽与辉光，再将颜色、运动、深度编码至 [Electron GPU 共享纹理](https://www.electronjs.org/docs/latest/api/structures/offscreen-shared-texture)。超宽屏为 6880 × 2880 的 FP16 共享面。D3D12 打开 NT 句柄、解码、执行超分辨率或 DLAA、色调映射、神经渲染和边缘保护，最后叠加独立 HUD。常规游玩回读 5 个元数据像素及计时，不经过 CPU 传输整帧。编码和合成有精度损失。重复帧跳过求值，场景切换、镜头跳变及跳帧会清空历史。
- UI 在模型后合成。对贴图和高反差边缘抑制改动，无法保证所有中文、车牌或地标像素不变。角色和城市的造型仍取决于原始资产。逐骨骼、雨滴和透明材质的时序准确性仍需专项检查。帧生成、动态多帧生成、Reflex、光追、路径追踪和光线重建未启用。

## 可复测数据

2026-12-16，RTX 5090 Laptop GPU，驱动 621.40。以下均为本机程序输入测试。可见原生窗口，3440 × 1440 交换链，DLSS 质量 2293 × 960。桌面极高包，游戏高画质，17.52 时、时间流速 0、降雨 0、湿度 0.74、反射比例 0.72、视角 60°、交通上限 26、行人上限 54。路面材质和法线资源均为 4096²。日志中的 1024² 是另外一张通用颗粒图。

```powershell
node tools/live/launch.mjs --wide --test --visible --flow --bench --compare
node tools/live/metrics.mjs artifacts/rtx/live
```

测试从主菜单经 RTX 图形页切换 SR、原生、DLAA 和神经渲染，改变强度后恢复默认。进入游戏后起步、转向、刹停、下车、步行，然后开始记录 30 秒样本。按住 W 12 秒，停 2 秒，按住 A 5 秒，再停 11 秒。接着固定人物和机位，按开、关、开各采 10 秒，期间交通和动画继续更新。最后验证相对鼠标视角、暂停、恢复和失焦释放。自动化没有验证外接设备手感。

| 可见窗口 | 启用 NR | 独立场景帧 | 原生处理速率 | 原生 GPU 各阶段合计中位数 | 其中 NR 中位数 | 帧间隔 P99 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 30 秒路线 | 是 | 1801 | 60.01 Hz | 10.67 ms | 9.13 ms | 23.71 ms |
| 定机位 A | 是 | 599 | 59.94 Hz | 10.91 ms | 9.41 ms | 22.28 ms |
| 定机位 B | 否 | 600 | 60.00 Hz | 1.27 ms | 无调用 | 20.56 ms |
| 定机位 A 复测 | 是 | 600 | 60.00 Hz | 10.97 ms | 9.48 ms | 22.09 ms |

路线测量段为第 606 至 2406 帧。帧间隔 P95 为 21.32 ms，最长 31.11 ms，超过 50 ms 的有 0 帧，未观察到跳号和历史重置。SR 中位数 1.19 ms。DXGI 的 [PresentCount 和 SyncQPCTime](https://learn.microsoft.com/en-us/windows/win32/api/dxgi/ns-dxgi-dxgi_frame_statistics) 有效区间为 29.992 秒，呈现计数增加 1800，约 60.02 次/秒，刷新计数约 120 Hz。Windows 统计可能批量更新，未逐帧证实显示器实际扫描、运动清晰度和端到端输入延迟。没有插帧。GPU 时间只覆盖本进程解码到最终合成的 D3D12 指令，不含上游 WebGPU、交换链拷贝或显示等待。1183.92 MiB 峰值只统计原生进程本地显存。

首次加载仍有停顿。首个独立帧间隔约 1.58 秒，第二帧约 0.50 秒，进入游玩时页面记录约 135 ms 间隔。这些均保留在完整记录中，未并入热机样本。阶段性可见窗口基线 eb49960 使用人物包和早期取帧点，同样路线 1802 帧，P99 为 22.73 ms。此次同时调整资源与取帧点，不用两次结果推断某个单项优化的因果效果。

## 检查真实差异

交付目录 ultra 下的 Compare.html 内嵌原图，可离线放大比较。driving 和 walk 的两对原图分别来自同一帧的 GPU 缓冲，左侧合成时忽略模型结果，右侧按默认值受保护地混合。图像差异较小，驾驶和步行画面分别约 0.40% 和 0.10% 的像素至少一个 8 位 RGB 通道变化超过 5。此测试与实际关闭求值的 GPU 开销测试分开。settings 为暂停菜单测试时切换到 68% 和 37% 的记录，菜单内的短时频率不能代表驾驶频率。另在离线验证器对相同三帧启用完整强度，重复输出一致，分别将结构或色调归零后，末帧线性数值的平均绝对差约为 0.01283 和 0.01180。此处只表明参数改变模型输出。

ultra/acceptance.log 记录动作与状态，timing.csv 记录原生帧，display.csv 记录交换链采样，metrics.json 可通过分析脚本再生。visible 为先前的可见窗口基线，根目录的 timing.csv 和 acceptance.log 为更早的隐藏窗口样本。脚本测试会覆盖 artifacts/rtx/live 下的上一次测试输出，重要数据需另存。
