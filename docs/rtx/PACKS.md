# 数字长沙 0.6.6 · Windows 视觉资源

## 启动和切换

解压 Xiang-Windows-Packs.zip，保留整个目录。使用 Node.js 24.12 或更新版，本机测试为 26.13.1。双击「启动数字长沙.bat」或在解压目录运行 `node tools/serve.mjs`，访问 [本机游戏](http://127.0.0.1:5198/)。如果已有其他版本占用端口，请关闭旧版服务。浏览器存档按来源隔离，保留原浏览器、配置文件、地址和端口。

进入主菜单或暂停菜单的「视觉资源」，选择资源，点「保存选择」。先保存游戏，再刷新页面。第一次进入分包版默认启用精细人物。想体验全套效果，可选「桌面极高」并将画质设到高或更高。需要基础画面时选「标准包」并保存。资源偏好单独写入 xiang.visual.packs.v1，切换不会删存档、相册或控制设置。一次加载只解析一套映射，不在行驶中换骨架。

| 包 ID | 提供内容 | 替换范围 |
| --- | --- | --- |
| core.base | 常驻标准资产，含十套紧凑 GLB | 基础场景、默认材质、角色和碰撞逻辑。不能卸载最后一套回退资源 |
| xiang.people | 10 个 PC 高精度人物 GLB | 角色 ID 与存档不变，近景 NPC 使用紧凑版本 |
| xiang.road2k / xiang.road4k | 每档两张平铺 WebP | 湿路的遮蔽、粗糙度、明度和法线。两档相互替换 |
| xiang.coupes | 跑车曲面和车漆参数 | 加倍部分车身曲面纵向采样，保持开门、车轮、物理和车牌 |
| xiang.glass | 幕墙和行道树参数 | 调整幕墙金属度和粗糙度，在原树位使用锥形分叉树干 |
| xiang.ultra | 桌面渲染参数 | 自动依赖人物、4K 路面、跑车、街区四包。高画质下使用 4096 阴影和 0.72 倍镜面反射，路面各向异性上限 16 |

车辆、街区当前是受约束的参数资源。没有整城扫描数据或任意外部车辆、地标 GLB 替换。街景改善不等于实景测绘。地标继续使用原工程的位置和形体，须以实景同机位逐项复核。[RTX Live 桌面版](LIVE.md) 与网页共用这些包。首次打开桌面窗口默认选用可用的桌面极高包，已有选择优先，保存后重启窗口生效。

## 安装、更新、恢复和卸载

在游戏关闭时从解压目录依次执行。安装参数是含 manifest.json 的目录，不是压缩包或网络地址。只装来源可信且有使用许可的包。不要并发运行安装器。

```powershell
node tools/packs/manager.mjs list
node tools/packs/manager.mjs check
node tools/packs/manager.mjs install "D:\XiangCommunity\studio.asphalt\1.0.0"
node tools/packs/manager.mjs install "D:\XiangCommunity\studio.asphalt\1.1.0"
node tools/packs/manager.mjs install "pack-library\studio.asphalt\1.0.0"
node tools/packs/manager.mjs remove studio.asphalt
```

先装依赖，再装组合包。用同一 ID 和新版本更新，旧版本可从 pack-library 重新安装。升级或移除被锁定的依赖前先卸载引用它的组合包，例如 xiang.ultra。更新组合包的依赖表后再安装。卸载目录移到 pack-archive，可将命令输出的路径交给 install 恢复。仅停用时用游戏设置即可。

安装器核对内容、版本及依赖图，通过临时目录写入，最后用重命名替换索引。安装记录和归档放在 dist 之外。已安装的本地版本及移除记录在重新分包时保留。索引、归档和离线库分开写入，断电后应先执行 check，再从原包恢复。哈希用于校验完整性，不证明作者身份。此版本没有远程自动更新、代码沙箱或公钥信任目录。

## 社区资产契约 v1

已发布样例位于 dist/packs/xiang.glass/1.0.0/manifest.json。将整个版本目录复制到工作区，改为自己的命名空间、版本、作者、许可证和文件名。修改文件后重新计算每项的 bytes 和 sha256。仅使用有权分发的原创或授权素材。实景资产请同时记录资料出处、许可、坐标系、尺寸、朝向、拍摄日期和同视角核验结果，未核实的部分明确标注。

- 必需字段为 abi 数字 1，id 形如 studio.asset，version 三段非负整数，title、credit、license 非空，requires 为依赖 ID 到精确版本字符串的表，assets 为 1 到 40 个绑定。标准依赖为 {"core.base":"1.0.0"}。包版本和游戏版本分开管理。
- 每个绑定包含 slot、file、bytes、sha256。文件名用小写 ASCII 字母、数字、连字符和下划线，限本层文件。每文件最多 64 MiB，每包最多 512 MiB。SHA-256 用小写十六进制。禁止链接、脚本、外部 URI 和动态库。拒绝未注册槽位、依赖环、同一 ID 多版本及同一启用集的重复绑定。设置页切换时会解除冲突及其上层依赖。
- character.cs01.high 至 character.cs10.high 和对应 compact 可替换。以 public/people 和 public/people/lod 的实际资产作为模板。自包含 GLB 2，保留 Resident 蒙皮节点、173 关节名称和层级、局部绑定姿势、材质分层、UV、顶点色、法线、权重、形态键与米制比例。纹理内嵌 PNG 或 KTX2。工具检查关键骨骼和格式，仍需手工复核动作、肩髋、进出车、双马尾和第一人称遮挡。
- road.surface 与 road.normal 成对提交，使用等边 2048 或 4096 静态 VP8 WebP。前者 RGB 分别为遮蔽、粗糙度、明度，后者 RG 编码水平 X/Z 方向斜率，6.4 米一周期。参考 tools/packs/material.py。
- vehicle.coachwork、city.facade、city.trees、renderer.quality 都是纯数字 JSON。完整范围由 src/packs/schema.ts 的 limits 定义。新增槽位需要在核心注册、实现消费端与失败回退，并补充回归测试。禁止在资产清单里调用插件入口。

## 从源码生成

使用 npm ci 还原依赖。安装 numpy、scipy 和 Pillow 后运行 `python tools/packs/material.py` 生成路面源图，再运行 `npm run build:desktop`。缺少路面源图时不会生成对应的材质包及其组合包。普通 `npm run build` 生成原跨平台一体版，重新输出 dist。Android 和 iOS 沿用原生工程，不依赖这些可选目录。

`npm test` 检查生命周期和契约。`node tools/packs/browser.mjs` 在 Windows Chrome 验证菜单、实际加载路径、冲突切换与标准包恢复。角色制作说明见 [角色工作室](../v066/ATELIER.md)。
