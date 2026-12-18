# Project Xiang · Windows RTX 实验室（前期离线验证）

> 本页保留离线版的测试条件和结论。最新的 Windows 实时版本采用独立 D3D12 交换链与本机 NGX 模型，见 [RTX Live](LIVE.md)。

2026-12-16 · experiment/rtx-edition · 项目 0.6.6 · Windows x64 · NVIDIA GeForce RTX 5090 Laptop GPU

**游戏仍运行在 Three.js WebGPU 或 WebGL 2。** 游戏的 RTX 图形页显示各功能当前不可用的具体原因。独立的 D3D12 实验程序已成功在真实游戏捕获帧上运行 NGX 超分辨率与 DLAA。离线回放存在显存读回和重上传，还没有接入游戏的实时呈现链。

## 运行本机实验

在项目根目录打开 PowerShell。开发机上已安装实验模块。第一次在其他目录运行时先执行 install。离线包 RTX-Lab.zip 只带本项目二进制、源码、测量结果和六帧实测输入，不包含 NVIDIA 的 DLL 或模型。下面第一行指向本机已经验证的 SDK。

```powershell
$sdk = '.\artifacts\rtx\sdk'
.\native\rtx\module.ps1 install -SdkRoot $sdk
.\native\rtx\module.ps1 check
.\native\rtx\module.ps1 probe
.\native\rtx\module.ps1 run
```

run 读取 artifacts/rtx/probe 的六帧原始场景和运动数据，生成 FP16 结果和 evaluation.csv，向隐藏交换链提交。退出所有实验程序后，` .\native\rtx\module.ps1 remove ` 将版本目录改名为 .disabled 归档，游戏照常使用标准后端。再次 install 从绑定的二进制和本机 SDK 重新安装。切换另一发行版时使用该版的 adapter.json、对应适配器和哈希表，按版本隔离保存。仅接受可信分发的程序，校验清单本身不是数字签名。

编译环境为 VS 2022、CMake、Windows SDK。源码版执行 ` .\native\rtx\build.ps1 `，生成 artifacts/rtx/native/bin 并运行探针。自行编译的哈希会随工具链变化，可从此 bin 直接运行。module.ps1 锁定本次发行二进制，不会自动信任重编译的 DLL。模块和 NGX 缓存全部在 dist 外。与浏览器进程之间没有代码注入或 DLL 加载。

## SDK 核对

- [Streamline 2.14.16 发布包](https://github.com/NVIDIA-RTX/Streamline/releases/tag/v2.14.16) 通过 HTTP 分段读取 ZIP 目录及需要的 Windows 组件，对提取的文件核对 CRC。共索引 511 条，未下载全平台完整包。检查 include、插件编程指南、手工挂钩说明、x64 库和运行时。
- [DLSS 310.9.16](https://github.com/NVIDIA/DLSS/releases/tag/v310.9.16) 使用对应版本的 NGX 头文件和 Windows x64 nvsdk_ngx_s.lib。按 native/rtx/sdk-hashes.json 的相对路径将这两个版本分别放到 artifacts/rtx/sdk/sl 和 dlss，保留上游许可。构建时检查 SHA-256 及 NVIDIA DLL 的 Authenticode 签名。
- 已核对和实际安装的十个 DLL 为 sl.common、sl.interposer、sl.dlss、sl.dlss_d、sl.dlss_g、sl.pcl、sl.reflex、nvngx_dlss、nvngx_dlssd、nvngx_dlssg。XiangStreamline 在独立进程手动初始化 D3D12。DLSS、DLSS_G、DLSS_RR、PCL、Reflex 均报告 eOk，Reflex GetState 可读，FG 报告 maxGenerated=5 及 dynamicMFG=yes。以上属于能力探测，未开启帧生成、Reflex 或光线重建。
- **这个版本的 Streamline 探针未接通 DLSS 5。** 该包包含 kFeatureDLSS_NR 标识，探针实际返回 eErrorFeatureMissing。检查的发布包中缺 sl.dlss_nr.dll、匹配的专用头文件、模型和集成指南。可经 [NVIDIA Streamline 开发者入口](https://developer.nvidia.com/rtx/streamline/) 和 [NVIDIA 开发支持](https://developer.nvidia.com/downloads/assets/gameworks/downloads/secure/dlss/getting-started-with-nvidia-dlss-3.7-for-ue-5.1.pdf#page=4) 询问开发访问资格、分发许可和接口版本。未代发邮件。未移用其他游戏的插件、模型或应用 ID。
- DXR 探测枚举值 12。尚无完整场景的 BLAS/TLAS、辐照度、命中距离和降噪链。后续评估 [RTX Kit](https://developer.nvidia.com/rtx-kit)、[RTXDI](https://github.com/NVIDIA-RTX/RTXDI)、[RTX Character Rendering](https://github.com/NVIDIA-RTX/RTXCR)、[神经着色](https://developer.nvidia.com/rtx/neural-shading) 时，需分别完成采样与历史复用、头发皮肤材质属性、训练和推理资源的接入。当前画面未启动硬件光追或路径追踪。

## 渲染契约与复测

WebGPU 仅在本机 127.0.0.1 带 rtxLab=capture 时开启附加 MRT。采集 UI 和后处理之前的线性 HDR、Three.js velocity、正视距、语义类别和对象编号低位。保存当前与上一帧视图矩阵、无抖动投影、Halton 偏移、近远面和批次重置。骨骼和实例依赖 Three.js 的上一帧变换通道。遮罩是粗分类，低位编号有碰撞，部分交通车辆归在场景类。不能据此保护全部车牌和文字。接入实时后还需跟踪跨帧对象身份、相机切换、分辨率变化和遮挡重现。

XiangNGX.dll 的 C ABI 见 native/rtx/xiang_backend.h。宿主持有设备、命令列表、队列、栅栏和资源屏障。每个设备一个会话，XiangStart1 → XiangCreate1 → 每帧 XiangEvaluate1 → 等待 GPU → XiangClose1。输入为 RGBA16F 线性颜色、R32F 投影深度和 RG16F 当前到上一帧的像素运动，输出 RGBA16F UAV。由调用方在切镜时请求重置。隐藏 flip-discard scRGB 交换链使用三缓冲并从求值输出直接 GPU 拷贝，另有读回检查。--preview 可请求窗口，当前验收只覆盖隐藏提交。

普通浏览器和只增加 Electron 外壳都没有让 JS 直接取出这里所需的 ID3D12Resource 和同步栅栏。Dawn 原生或 wgpu 原生方案还需要移植资源管理、着色器和 JS 桥。当前先选 D3D12 隔离验证，后续在同一设备或明确支持共享句柄与栅栏的宿主中接入，复用游戏状态和场景快照，避免逐帧 CPU 往返。实时帧生成还需原生交换链、呈现节奏、UI 分层、Reflex 帧标记及输入延迟测量。

在完整源码和 Windows 分包构建目录执行。采集会在 artifacts/rtx 下覆盖同名实验数据，应先另存需要保留的原始帧。

```powershell
node tools/rtx/route.mjs probe 6
node tools/rtx/route.mjs sr 10
node tools/rtx/route.mjs dlaa 10
foreach ($name in 'probe','sr','dlaa') {
  .\native\rtx\module.ps1 run -Sequence "artifacts/rtx/$name"
}
python tools/rtx/evidence.py
```

| 原生求值 | 输入 → 输出 | 帧数 | GPU 求值中位数 | 进程本地显存最大采样 |
| --- | --- | ---: | ---: | ---: |
| 步行探针 | 1280×720 → 1920×1080 | 6 | 0.593 ms | 282 MiB |
| DLSS SR | 2293×960 → 3440×1440 | 10 | 1.652 ms | 509 MiB |
| DLAA | 3440×1440 → 3440×1440 | 10 | 1.396 ms | 552 MiB |

D3D12 时间戳只覆盖 NGX 求值，中位数排除首帧。初次三组共 26 帧提交，另用打包数据复放 6 帧，六份输出与首次逐字节相同。FP16 读回检查首、中、末帧。comparison.png 左侧为相同输入的常规放大或原尺寸显示，右侧为 NGX 输出，使用同一显示变换。SR 和 DLAA 序列各有 990 和 808 个异常运动样本被处理，仍需检查细线、头发和动态遮挡。没有测量实际屏幕呈现帧率、帧生成倍率、输入延迟、神经渲染耗时或长期时序稳定性。

## Windows 游戏短路线

```powershell
foreach ($mode in 'standard','ultra') {
  node tools/rtx/route.mjs $mode 1200 --cold
  node tools/rtx/route.mjs $mode 1200 --trace
}
```

Windows Chrome 无头 WebGPU，实际内部 3440×1440，画质 2，视场 60°，16:42 固定天气，无雨、湿度 0.21、云量 0.49，车流 26、行人 54。关闭动态分辨率和帧率上限，驾驶自初始位置保持 W，Z 从约 −129 到 0，约 6.9 秒。1200 是帧数上限。两组共用同一构建。--cold 仅关闭行人预热，不清除驱动缓存。--trace 保留默认预热。CPU 采样捕获到首次经过近景行人时 Three 节点材质的 build / analyze / generate 调用，因此在桌面分包版加载画面期间建立四个可复用行人实例，预热实际主视角、反射与阴影通道。保持碰撞和人群密度。

| 档位 | 首场景 ms | 帧数 | 回调频率 Hz | P95 / P99 ms | >50 ms | 主线程均值 ms | GPU 查询均值 ms | 近景行人峰值 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 标准，关闭预热 | 1908 | 708 | 103.2 | 14.0 / 21.0 | 4 | 9.06 | 2.09 | 3 |
| 标准，开启预热 | 2177 | 759 | 110.4 | 13.2 / 15.9 | 0 | 8.40 | 2.11 | 4 |
| 极高，关闭预热 | 2788 | 660 | 96.5 | 14.9 / 24.3 | 5 | 9.47 | 2.36 | 3 |
| 极高，开启预热 | 3118 | 729 | 106.1 | 14.3 / 18.5 | 0 | 8.76 | 2.30 | 3 |

route.json 每行依次为游戏帧事件间隔、主线程耗时、异步 GPU 查询、绘制次数、三角形、X、Z、速度、模拟、动画、场景加载、渲染提交、HUD、近景精细行人数。分段计时包含部分相邻工作。首场景时间从导航起算。不同采样间隔会导致交通和可见性略有差异。极高档关闭预热时有一次 131 ms 间隔不由该帧提交时间解释。测试未做长时间稳定性或独立显示器帧率校准。结果不能推断移动端性能。
