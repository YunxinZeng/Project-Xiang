# 平台进度和复现

| 平台 | 实际状态 | 范围 |
| --- | --- | --- |
| Web | 已在 Windows Chrome 测试 WebGPU 与强制 WebGL 2 | Vite 本地构建，静态部署兼容相对路径 |
| Windows | Node 本地服务和默认浏览器启动器 | 分享离线 Web 构建，没有独立的 Win32 渲染器或安装程序 |
| Android | Capacitor 8.7.1 调试包已在联想 TB324ZC 实机安装运行，WebView 内 WebGPU 成功 | Android 16、SM8850、Chrome 158 WebView，触控驾驶、雨天、相册钱包与后台恢复实测 |
| iOS | 已生成 Xcode 工程、SPM 依赖、横屏设置和 Web 资源 | Windows 主机未运行 Xcode、未签名、未运行 iOS 模拟器或 iPhone，未发布 |

## Android 实机 · 联想 TB324ZC（Y700 无极版）

0.3.0 调试包 versionCode 3，应用 ID local.xiang.game。本轮 APK SHA-256 为 62C83038FBDDE6FB472A7FC059DBEB08E78270624023AC44F96BC8E00C3824B3。仅供测试，未包含签名私钥。

实机 WebView 报告 Chrome/158.0.8127.92，navigator.gpu 可用且 WebGPU 上下文创建成功，未回退 WebGL 2。物理屏 1600×2560，DPR 2.25，CSS 视口 1138×711。高档按原生像素渲染 2560×1599，中档 2176×1359，低档 1664×1039，动态分辨率在触屏驾驶时降到 2013×1257。KTX2 转码成功，11 级 mip 与 8× 各向异性。

冷启动、触屏驾驶、雨天、三档画质、原生高档与 5×15 秒持续负载全部运行，多点触控同时转向加速成功，刹车、步行、后台暂停恢复、音频轨道与新手流程核验通过，应用异常列表为空。高档持续负载约 34-43 FPS，电池温度从 42.3°C 到 42.5°C，thermalStatus 保持 0。PSS 从 363 MB 增至 628 MB。详细数字与优化前对照见 [0.3 性能实测](v03/PERFORMANCE.md)，原始数据见 [报告](v03/tablet-report.json)。

Capacitor SystemBars 在页面加载完成前注入安全区 CSS 打印一次 TypeError，游戏使用 env(safe-area-inset-*)，不受影响。日志见 [WebView 记录](v03/tablet-webview.log)。

![实机驾驶](v03/tablet-drive.jpg)
![实机高档](v03/tablet-high.jpg)

## Android 模拟器 · 历史记录

0.2 阶段在只读 AVD（Android 17 x86_64，WebView Chrome 145）验证过触控与回退路径。模拟器创建 WebGPU 上下文失败时 Three 自动回退 WebGL 2。首次沉浸模式系统提示会影响帧率采样。保留[首轮记录](phase2/android-first.json)、[并发记录](phase2/android-concurrent.json)与[低档 270 帧记录](phase2/webview.json)。模拟器数字不代表实机性能，实机结果以上节为准。

![模拟器实测](phase2/android-game.jpg)

## 本机复现

1. 安装 Node.js 26，使用 npm ci 安装缺失依赖。在 Android SDK 36 与 JDK 21 环境下设置 ANDROID_HOME 和 JAVA_HOME。
2. npm run native 将整个本地 dist 同步至两端，含地图、WASM、音频合成逻辑与材质。无需在线底图。Android 不配置远端 server.url。网页普通 HTTPS 访问仍需资源服务器。
3. Windows 运行 android\gradlew.bat -p android assembleDebug --console=plain。调试包在 android/app/build/outputs/apk/debug/app-debug.apk。连接联想平板后运行 node tools/tablet.mjs --final --stress，脚本只接受型号 TB324ZC 的已授权设备，安装、实测并保存截图与报告。模拟器复测用 pwsh -NoProfile -File tools/emulator.ps1 -Avd Medium_Phone_API_37.0。
4. macOS 需按 [Capacitor iOS 环境](https://capacitorjs.com/docs/v8/ios) 配置 Xcode 26+。执行 npx cap sync ios、npx cap open ios，先在模拟器尝试，再由所有者配置签名与真机。当前项目使用 Swift Package Manager。
5. 在项目根运行 pwsh -NoProfile -File tools/package.ps1 生成离线 Web 包、已提交源码归档、调试包及校验文件。脚本检查 APK 中的双入口及地图与 dist 是否相符。

## 待验证与替代方案

[Capacitor Android](https://capacitorjs.com/docs/v8/android) 使用系统 WebView，iOS 使用 WKWebView。当前未实现直接 Vulkan / Metal 后端。实机 WebGPU 已可用，未见必须替换运行时的证据。如果后续机型表现不稳定，优先保留 WebGL 2、调整批次与着色器成本，再考虑在独立原生视图里实现单独的渲染适配器，复用地图、任务、输入和存档协议。需单独开发和验证资源传递、生命周期与性能预算。

tests/profiles.json 的手机 874×402、平板 1280×800 为选用的 CSS 测试窗口，iPhone 17 Pro 仅完成视口模拟。实体手柄重连、来电中断、多小时发热耗电与系统内存回收仍需人工真机验收。iOS 编译、签名与发布未开始。

## 原生依赖

框架及 App、Preferences 插件许可随 Web 构建提供。Android 由 Gradle Wrapper 8.14.3 构建，AndroidX AppCompat、CoordinatorLayout、Core SplashScreen、WebKit 等随相应原生工程依赖解析，版本见 android/variables.gradle 与各模块的 build.gradle。AndroidX 主要采用 Apache-2.0，发布前应依据最终 releaseRuntimeClasspath 再审计传递依赖并补齐发行包的许可与 NOTICE。此处仅交付本地 debug 构建。
