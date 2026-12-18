# 数字长沙 0.6.6 · Windows 角色工作室

## 体验与边界

在原工程启动数字长沙.bat（Node.js 24），继续使用 127.0.0.1:5198 和原浏览器配置。选择形象 → 女 → 白露 · 初雪，F 上下车、Q 切换视角、N 相机。旧存档仍按原有 cs01–cs10 顺序解析。移动原生工程没有同步。

五男五女基于共用的制版、手与绑定，调节脸型、眼睛、发束、轮廓、衣片和配色。只有白露有用户三视图。其他九名属于系列衍生款，共用局部设计。近处行人从四套压缩资产中选取，桌面 10 米最多 5 人，移动策略 5.5 米最多 2 人。远处保留原人群。原换色和存档沿用，未做任意部件互换。

## 资产诊断

对工程递归盘点并记录 SHA-256，工程副本和发布副本不重复计数。旧白露有 38,410 三角面、164 个关节、单材质、单图、无表情和内嵌动作，500 个退化面，只有 2,146 个三角面有非退化 UV。原角色靠颜色、简化曲面和面部绘制，调高分辨率无法补回缺失造型。沿用 MakeHuman CC0 的手部、指节权重与基础层级，按三视图重设关节，不沿用旧面部。版权见 THIRD_PARTY_NOTICES.md。

新版白露 PC 172,722 三角面，LOD 56,740。每套十个蒙皮层、173 个关节节点，4K 共用色图集（面部占一个象限）、512 法线与 ORM，低档 1K UASTC KTX2 色图。ORM 的遮蔽为程序化近似。眉睫、曲面眼白、虹膜、嘴、发束、蝴蝶结、手套和衣片均有独立几何。游戏按真实姿态和步幅驱动骨骼，含腿部修正、表情、马尾、衣摆和手机。材质使用 Three TSL，发丝明暗由方向贴图与视角近似。GLB 内的 11 组动作可在 Blender 动作编辑器选择，运行时由同骨架的实时控制器混合，不依赖播放这些预览动作。VRM 1.0 以中立 T 姿交付，保留 50 个人形映射及表情，动态发型带弹簧链。VRM 不含 GLB 的时间线动作。

## 本地重建

所有脚本从仓库根运行。项目不存放用户原图、模型权重、开发机缓存或签名信息。先备份有人工编辑的 blend，重新生成会覆盖同名文件。

1. 将原始三视图和细节图放入 artifacts/atelier/ref 下的 sheet.png 与 details.png。node tools/atelier/views.mjs 可接受图片及裁切框 JSON，顺序为左、右、中心、脚底像素。生成 front、left、back，统一底线与主体比例。局部细节以三视图为准。
2. 本机使用 ComfyUI-H3 的 python_embeded/python.exe -s。官方 [Hunyuan3D-2mv](https://huggingface.co/tencent/Hunyuan3D-2mv) 对应 [Comfy-Org](https://huggingface.co/Comfy-Org/hunyuan3D_2.0_repackaged) 多视角 Turbo FP16 放在 artifacts/atelier/model。运行 tools/atelier/reconstruct.py 先验 SHA 再由 Comfy 原生多视角节点计算。Torch 2.14.1+cu130，5090 Laptop，20 步、352 解码，首次实测 84.51 秒，Torch 峰值 5,550 MiB，生成 306,192 三角面。inference.json 保存输入、输出哈希及随机种子。外部模型权重另按其许可取得。
3. blender -b --factory-startup --python-exit-code 2 -P tools/atelier/clay.py 导入高模，焊接、重算法线、补小孔。保留原始网格及 reference.blend。手指和面部有融合，开放边仍存在。仅将其用作隐藏参照和衣片对称约束。没有把生成网格直接绑到游戏。
4. 上述 Python 执行 tools/atelier/pack.py --all --lod 及 tools/atelier/vrm.py --all。依赖 numpy、scipy、Pillow、tools/people.py 的固定版本数据。loom、portrait、tailoring 和 pigment 为可修改的几何、UV 和材质源。两个精度由相同制版算法采样。新增设计需校正控制点、关节、尺寸、面料与遮挡，不能自动把任意图片制成合格人物。
5. blender -b --factory-startup --python-exit-code 2 -P tools/atelier/studio.py -- cs10 all save。将 cs10 换为对应 ID 可制作其他工程。PC 工程内可以继续编辑模型、贴图、灯光、动作，白露另有隐藏参考组。手改 blend 不会反写制版脚本。使用 tools/atelier/review.py 重开逐份检查。附加 -- vrm 在测试脚本目录启用 [Blender VRM 插件 4.10.5](https://github.com/saturday06/VRM-Addon-for-Blender/releases/tag/v4.10.5)。导入器的 VRM0 自动映射有重复警告，需以 VRM1 映射和实物检查为准。
6. node tools/atelier/publish-local.mjs 在本地使用固定哈希的 Basis 编码器写入 public/people 和图标。node tools/atelier/check.mjs --video 及 --gl --lod 分别验证 Windows Chrome WebGPU 和 Windows WebGL2 强制低档，后者不能作为手机实测。动作录像来自实际画布，自动按键，不含声音。NPC 检查把玩家放到已存在的行人附近，换色测试直接改变测试档。形象和存档流程另用 tools/studio-test.mjs、tools/player-flow.mjs 测试。

已检查晴天、日落、雨天、夜间、自拍、第一人称、步行、驾驶、近处行人。驾驶侧车门仅分离跑车套件，出租车与旅行车旧壳未拆门。尚需进一步检查所有体型和车款的手掌抓握、发梢与车顶、布料穿插、脚滑、室内灯光和长时性能。没有实体手柄、Android、iPhone 本轮验收数据。
