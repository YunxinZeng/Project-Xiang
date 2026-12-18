import fs from 'node:fs'
const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'))
const lines = [
  '# 第三方许可证与来源',
  '',
  '## 随网页交付',
  '',
  '游戏内车身码解码使用 jsQR 1.4.0，许可见 public/licenses/jsqr.txt。由 Python qrcode 离线编码虚构编号，游戏不访问设备摄像头。',
  '',
  '居民网格、骨骼、权重，以及主角的基础骨架、手部和定位参考来自 [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data)，[资产声明](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.ASSETS.md) 和 [CC0 副本](public/people/CC0.md)。原作者包括 Manuel Bastioni、Data Collection AB、Joel Palmius、Jonas Hauquier。tools/people.py 生成两份居民。tools/atelier 生成十份主角和低细节网格。眼部、表情、发束、服装和配件为项目重建，未打包 MakeHuman 应用代码。根据用户的三视图，离线使用 [Hunyuan3D-2mv](https://huggingface.co/tencent/Hunyuan3D-2mv/blob/main/LICENSE) 的多视角推理结果辅助校正外衣曲面，模型权重不随游戏交付。参考图与生成过程文件仅作本地开发使用。',
  '',
  '地表与低细节人物色彩图由 [Basis Universal](https://github.com/BinomialLLC/basis_universal) 编码为 KTX2。运行时转码器取自 Three.js 0.187.0 examples/jsm/libs/basis，随包保留 [Apache 2.0](public/basis/LICENSE) 和说明。编码器仅用于离线制作。Windows 专用输出验收可选 pycaw、psutil、comtypes，均不在游戏或 APK 内。',
  '',
  '未引入商业游戏资产。未取得 KAWS 原作模型的使用许可，游戏中未放置该角色。地标位置、资料和边界见 [地标核对](docs/v03/CITY.md)。',
  '',
  '地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，适用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。2026-12-14 从 API 0.6 取得两个相邻区域。经过筛选、投影、简化和补充步行线的数据库为 [public/xiang.json](public/xiang.json)，与 data 中的地理数据快照均按 ODbL 1.0 提供。构建根目录保留 xiang.json，可与游戏分开下载。小地图保留署名链接。',
  '',
  'Three.js 及其附加模块使用 [MIT](public/licenses/three.txt)。Rapier 3D compat 含 WASM，使用 [Apache-2.0](public/licenses/rapier.txt)。原许可文件随 dist/licenses 发布。',
  '',
  '程序化车身、店招、图案、路面、植被和天空由本项目代码生成。地标设计资料只作造型参考，见 README，未使用其图片、模型或标志素材。浏览器从操作系统选择字体。地名、商场名用于场景识别，不表示合作或背书。',
  '',
  'Capacitor 框架、App 与 Preferences 插件许可原文见 [capacitor.txt](public/licenses/capacitor.txt)。移动端工程由本地 Capacitor CLI 生成。Android 调试包使用 AndroidX，应用内第三方声明见 [原生依赖](docs/NATIVE.md)。音频由本项目通过 Web Audio 合成。地图 POI 名称来自同一 OSM 数据库，未分发第三方街景照片。',
  '',
  '本清单只记录依赖与数据授权，项目源码许可由所有者决定。',
  '',
  '## npm 依赖清单',
  '',
  '下表根据 package-lock.json 生成，含传递依赖和各系统可选二进制包。开发工具、类型包、浏览器控制和构建工具不进入最终游戏包。更新锁文件后运行 node tools/notices.mjs。',
  '',
  '| 包 | 版本 | npm 声明许可 | 范围 |',
  '| --- | --- | --- | --- |',
]
for (const [path, entry] of Object.entries(lock.packages)) {
  if (!path) continue
  const name = path.split('node_modules/').pop()
  lines.push(
    '| [' +
      name +
      '](https://www.npmjs.com/package/' +
      name +
      '/v/' +
      entry.version +
      ') | ' +
      entry.version +
      ' | ' +
      entry.license +
      ' | ' +
      (entry.dev ? '开发' : '运行') +
      ' |',
  )
}
const license = ['core', 'android', 'ios', 'app', 'preferences']
  .map(
    (name) =>
      '@capacitor/' + name + '\n' + fs.readFileSync('node_modules/@capacitor/' + name + '/LICENSE', 'utf8'),
  )
  .join('\n')
fs.copyFileSync('node_modules/jsqr/LICENSE', 'public/licenses/jsqr.txt')
fs.writeFileSync('public/licenses/capacitor.txt', license)
fs.writeFileSync('THIRD_PARTY_NOTICES.md', lines.join('\n') + '\n')
