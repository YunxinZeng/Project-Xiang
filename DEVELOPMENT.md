# 开发环境

## 0.6.4 运行与复现

Windows 预览先跑 npm run validate、npm run lint、npm test、npm run build。测试会用新的浏览器上下文，不要将真实玩家的数据目录传给它们。保持 5198 和原浏览器配置才能直接访问原网页存档。

| 运行命令 | 验证范围 |
| --- | --- |
| node tools/pad-lab.mjs | Edge 的 Gamepad API 注入，断开回中、八方向、双杆、死区、16 键、扳机、按住返回、弹窗焦点和直达链接 |
| node tools/xbox-test.mjs --edge | Xbox 键帽和实际动作一致性，X / Y 互换、恢复和 3428 × 1274、844 × 390 视口 |
| node tools/art-audit.mjs | 解析人物 GLB，生成并核对车辆部件几何摘要 |
| node tools/studio-test.mjs | 实际切换十人十车，检查导入头像和壁纸后重载，画面在 artifacts/studio |
| node tools/turntable.mjs p0 p1 p7 c3 c9 | 开发模式角色和车辆多角度，p0–p9 及 c3–c12 |
| node tools/street-art.mjs 或附加 --gl | 主菜单选角、街道跑步、自拍、电动车、展厅换车、驾驶舱和雨夜 |
| node tools/player-flow.mjs myrun | 触控注入、键鼠、浏览器模拟手柄，进游戏直到结算和退出 |
| node tools/controls-regression.mjs | 多指、切换、焦点、漂移防护和重绑检查 |
| node tools/ride.mjs 与 node tools/shifts.mjs | 租车存取档、还车、走跑切换和职业流程 |
| node tools/route-profile.mjs long-myrun | 24 轮自动起步、加速、制动和停车。单独运行并保留聚合与逐帧文件 |
| node tools/check-shoes.mjs | 独立音轨频谱与步频检查，试听时先检查设备音量 |

主角资产已随 Git 提交，启动不必重新生成。需要修改形状时在项目根目录用带 NumPy 的 Python 3.11 运行 tools/wardrobe.py。它会先用 Node 与 sharp 绘制脸部 UV 纹理，再从 tools/people.py 读取固定版本的 CC0 骨架和手部。只重写 public/people/cs01 至 cs10。角色表在 public/content/avatars.json，跑车参数在 vehicles.json，轮廓、材质分组与轮圈在 src/vehicles/coachwork.ts。变更后重新构建并用同机位截图比较。详见 [验收记录](docs/v064/验收.md)。

Android 用本机 JDK 21 和 SDK，Capacitor copy android 后从 android 目录运行 gradlew.bat :app:assembleDebug。tools/tablet.mjs --player 只接受一台已授权的 TB324ZC，可能安装并启动开发 APK，使用隔离存储。iOS 用 tools/ios-sync.ps1 复用现有工程。-PersonalDevice -DeveloperIPA -PackageOnly 可只导出当前测试设备的开发包，-DeviceCheck 会另启隔离验收，不要用它代替玩家存档。正常启动请从图标进入。禁止将私钥、账户配置、个人存档和原始录像提交到仓库。

手柄测试从 src/input/control.ts 的同一轮 poll 取值。src/ui/padTest.ts 内的对话框只消费数据，不再另启全局输入监听。Xbox 按钮位置参考 [Gamepad 标准映射](https://www.w3.org/TR/gamepad/#remapping)，菜单操作参考 [微软手柄导航](https://learn.microsoft.com/en-us/windows/uwp/gaming/gamepad-and-vibration)。世界动作由本游戏定义，绑定在 src/input/actions.ts。系统键与自定义扩展键受设备和浏览器支持范围限制。

## 通用流程

本地验证使用 Windows、Node.js 26、npm 11、Chrome、JDK 21 和 Android SDK。浏览器测试通过 playwright-core 启动系统 Chrome。可设置 XIANG_BROWSER=msedge 切换 Edge。全新检出先执行 npm ci，已有依赖时可直接使用。

| 命令 | 结果 |
| --- | --- |
| npm run dev | 本地开发服务，/editor.html 打开工坊 |
| npm run format 与 npm run lint | Prettier 格式、Biome 规则 |
| npm run map 与 npm run validate | 两份脱敏 OSM 快照重建地图、检查稳定 ID 和任务可达性 |
| npm test | Node 直接加载 TS 的地图、任务与物理测试 |
| npm run build | TypeScript 类型检查与 Vite 双入口构建 |
| npm run verify | 校验、静态检查、测试、构建、驾驶、双后端与编辑器验收 |
| npm run visual | 当前 artifacts 与 docs/phase2 基准截图的 80×45 RGB 平均绝对差，阈值 25 |
| npm run bench | 已构建版本在四组相同条件下的回归测量 |
| npm run soak | 5 轮、20 次街区加载，统计 GC 后堆、渲染资源和碰撞体 |
| npm run native | 重建并同步到 Android 和 iOS |
| npm run notices | 从锁文件生成第三方清单及 Capacitor 许可原文 |

在 PowerShell 中用 $env:XIANG_LOOPS='30' 增加稳定性测试周期，XIANG_HOLD_MS 指定每站停留毫秒。性能测试独占浏览器，关闭其他重负载任务。原始结果写入 artifacts。不要直接用 file 协议打开网页。

GitHub Actions 的 ci.yml 在 push 和 PR 时构建、重建数据、测试和检查 Android 构建。托管机的图形能力与本机不同，CI 只做软件 WebGL 兼容检查。硬件性能以单独测量为准。pages.yml 只允许手动触发，Vite 使用相对路径。在所有者决定发布并配置仓库 Pages 与权限后，选择 GitHub Actions 并手动运行该流程。当前未连接远端，也未执行远端工作流。

原生依赖与设备测试见 [平台报告](docs/NATIVE.md)。更换端口会形成新的浏览器存档空间。Windows 启动器默认 http://127.0.0.1:5198/，可通过 XIANG_PORT 配置。

## 0.3 本地验收入口

运行 `npm ci` 和 `npm run verify`。后者包含输入回归、驾驶任务、接触场景、编辑器、手机、快速存档和渲染后端。另用 `npm run bench`、`npm run soak`、`npm run visual` 分别测试性能、流送与基准截图。保留 0.2 Windows-Web 包时，将内容解压到 artifacts/web020，运行 `node tools/compare.mjs` 在本机同浏览器重测两个版本。

移动工程运行 `npm run native`。Windows 以 JDK 21 和已安装的 SDK 执行 `android\gradlew.bat -p android assembleDebug`。连接单台授权 TB324ZC 后，`npm run tablet` 仅针对这个型号、1138 × 711 的横屏视口执行。该脚本可覆盖安装同签名调试包，保留存档数据，操作游戏前后读取 Preferences 并尝试恢复，产生的游戏照片仍留在设备上。测试时让游戏保持前台，禁止同时手动操作。系统输入和 CDP 触控均在报告中区分。应用退出或分辨率不符时停止采集。脚本不代替指腹体验和扬声器听感。

Windows 输出测试使用 Python 3.11 和可选 pycaw 20260927。安装到独立目录后把该目录加入 PYTHONPATH，运行 `node tools/audio.mjs`。只匹配测试 Chrome 进程的输出电平，不录音、不更改系统音量。重制模型使用 NumPy 和 `py -3.11 -X utf8 tools/people.py`。重制纹理运行 `npm run textures`，编码器版本和 SHA-256 固定。普通游玩与构建直接读取已交付资产，无需 Python、编码器或网络下载模型。

执行 `pwsh -NoProfile -File tools/package.ps1` 生成本地包。源码归档按 Git HEAD，打包前提交源文件。页面与原生包的地图、纹理、角色和入口文件会比对散列。
