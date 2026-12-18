# 参与数字长沙

欢迎提交 Issue 和 PR。贡献的原创代码按 GPL-3.0-only 提供。

1. 从当前稳定分支建立 feature/短描述 或 fix/短描述。第二阶段合并前，共同开发基线是 feature/xiang-phase2。保留主分支与已有标签。
2. 一次 PR 聚焦一个问题或街区，写明路线、涉及的稳定 ID、来源与授权。地图从 [街区工坊](docs/EDITOR.md) 导出，按图层与 ID 合入 public/content/district.json 的 changes，增加 revision。不要手改生成文件 xiang.json。
3. 按 [开发环境](DEVELOPMENT.md) 运行校验、测试和构建。图形和交互修改提供真实运行截图、输入步骤和实测结果。没有测过的平台需明确注明。
4. PR 在独立分支内审查。初期由所有者审核、合并并标记版本，以后可按渲染、地图、玩法分别指定维护者。合并前查看测试日志和许可来源，确认没有覆盖别人的区块。冲突时按实体字段复核，保留双方证据。
5. 对有问题的已合并提交使用新提交回退。避免改写共享历史。可用 git bundle create 在本地做带标签的离线备份。

## 资产策略

小型 JSON、WebP、压缩地图和便于审核的程序化源文件进入常规 Git。照片参考保存在 IndexedDB，原片、调试包、录像和签名材料排除在提交外。单件超过 10 MiB 的二进制建议先讨论分包或压缩。当前资产较小，尚未启用 LFS。未来有大批授权模型时，先评估配额、下载带宽、Pages 构建检出 LFS 对象以及离线同步成本，获得所有者批准后再为新增文件启用 LFS。保留出处、版本、作者、授权证明和校验值。

## 角色、车与地标贡献

提交前记录来源、作者、许可、对应模型的版本、标尺和朝向。不要提交参考原片、EXIF、私人设备日志或密钥。新增资产要在 Windows WebGPU、WebGL 2 及移动端留近景截图和数据，缺测的写明。

- 角色管线见 tools/people.py。glTF 米制，Y 向上，正面 +Z，脚底 y=0。Resident 对象保留 JOINTS_0、WEIGHTS_0、颜色、法线与同名骨骼。现有两份 GLB 可独立替换，改变骨架或增加模板需更新 people.ts 和测试。
- 车辆调校在 public/content/vehicles.json，保持既有索引顺序。id 稳定、paint 为六位色、accel 和 top 按米秒制。新车身仍需接入车轮节点、碰撞包围体和镜头锚点，不能将换色视为新车系。
- 地图和任务沿用 district.json 与 missions.json。按 [编辑器规范](docs/EDITOR.md) 导出补丁。public/content/landmarks.json 记录地标证据与可信度，修改几何时同时提交对照机位和误差说明。地标艺术品通过 art.file 指向 public/art 下的独立 GLB，使用米制，提供 sha256、来源、权利状态和证据记录。未入库的参考资料不进入游戏。公开构建执行 node tools/validate.mjs --release。
- 以独立功能分支提交 PR。合并前请说明实测范围。

