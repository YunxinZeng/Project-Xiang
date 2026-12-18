# 第三方许可证与来源

## 随网页交付

游戏内车身码解码使用 jsQR 1.4.0，许可见 public/licenses/jsqr.txt。由 Python qrcode 离线编码虚构编号，游戏不访问设备摄像头。

居民网格、骨骼、权重，以及主角的基础骨架、手部和定位参考来自 [MakeHuman](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data)，[资产声明](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.ASSETS.md) 和 [CC0 副本](public/people/CC0.md)。原作者包括 Manuel Bastioni、Data Collection AB、Joel Palmius、Jonas Hauquier。tools/people.py 生成两份居民。tools/atelier 生成十份主角和低细节网格。眼部、表情、发束、服装和配件为项目重建，未打包 MakeHuman 应用代码。根据用户的三视图，离线使用 [Hunyuan3D-2mv](https://huggingface.co/tencent/Hunyuan3D-2mv/blob/main/LICENSE) 的多视角推理结果辅助校正外衣曲面，模型权重不随游戏交付。参考图与生成过程文件仅作本地开发使用。

地表与低细节人物色彩图由 [Basis Universal](https://github.com/BinomialLLC/basis_universal) 编码为 KTX2。运行时转码器取自 Three.js 0.187.0 examples/jsm/libs/basis，随包保留 [Apache 2.0](public/basis/LICENSE) 和说明。编码器仅用于离线制作。Windows 专用输出验收可选 pycaw、psutil、comtypes，均不在游戏或 APK 内。

未引入商业游戏资产。未取得 KAWS 原作模型的使用许可，游戏中未放置该角色。地标位置、资料和边界见 [地标核对](docs/v03/CITY.md)。

地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，适用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。2026-12-14 从 API 0.6 取得两个相邻区域。经过筛选、投影、简化和补充步行线的数据库为 [public/xiang.json](public/xiang.json)，与 data 中的地理数据快照均按 ODbL 1.0 提供。构建根目录保留 xiang.json，可与游戏分开下载。小地图保留署名链接。

Three.js 及其附加模块使用 [MIT](public/licenses/three.txt)。Rapier 3D compat 含 WASM，使用 [Apache-2.0](public/licenses/rapier.txt)。原许可文件随 dist/licenses 发布。

程序化车身、店招、图案、路面、植被和天空由本项目代码生成。地标设计资料只作造型参考，见 README，未使用其图片、模型或标志素材。浏览器从操作系统选择字体。地名、商场名用于场景识别，不表示合作或背书。

Capacitor 框架、App 与 Preferences 插件许可原文见 [capacitor.txt](public/licenses/capacitor.txt)。移动端工程由本地 Capacitor CLI 生成。Android 调试包使用 AndroidX，应用内第三方声明见 [原生依赖](docs/NATIVE.md)。音频由本项目通过 Web Audio 合成。地图 POI 名称来自同一 OSM 数据库，未分发第三方街景照片。

本清单只记录依赖与数据授权，原创代码按 GPL-3.0-only 提供。

## npm 依赖清单

下表根据 package-lock.json 生成，含传递依赖和各系统可选二进制包。开发工具、类型包、浏览器控制和构建工具不进入最终游戏包。更新锁文件后运行 node tools/notices.mjs。

| 包 | 版本 | npm 声明许可 | 范围 |
| --- | --- | --- | --- |
| [@biomejs/biome](https://www.npmjs.com/package/@biomejs/biome/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-android-arm64](https://www.npmjs.com/package/@biomejs/cli-android-arm64/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-android-x64](https://www.npmjs.com/package/@biomejs/cli-android-x64/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-darwin-arm64](https://www.npmjs.com/package/@biomejs/cli-darwin-arm64/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-darwin-x64](https://www.npmjs.com/package/@biomejs/cli-darwin-x64/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-linux-arm64](https://www.npmjs.com/package/@biomejs/cli-linux-arm64/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-linux-arm64-musl](https://www.npmjs.com/package/@biomejs/cli-linux-arm64-musl/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-linux-x64](https://www.npmjs.com/package/@biomejs/cli-linux-x64/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-linux-x64-musl](https://www.npmjs.com/package/@biomejs/cli-linux-x64-musl/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-win32-arm64](https://www.npmjs.com/package/@biomejs/cli-win32-arm64/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@biomejs/cli-win32-x64](https://www.npmjs.com/package/@biomejs/cli-win32-x64/v/2.6.11) | 2.6.11 | MIT OR Apache-2.0 | 开发 |
| [@capacitor/android](https://www.npmjs.com/package/@capacitor/android/v/8.7.1) | 8.7.1 | MIT | 运行 |
| [@capacitor/app](https://www.npmjs.com/package/@capacitor/app/v/8.1.2) | 8.1.2 | MIT | 运行 |
| [@capacitor/cli](https://www.npmjs.com/package/@capacitor/cli/v/8.7.1) | 8.7.1 | MIT | 开发 |
| [@capacitor/core](https://www.npmjs.com/package/@capacitor/core/v/8.7.1) | 8.7.1 | MIT | 运行 |
| [@capacitor/ios](https://www.npmjs.com/package/@capacitor/ios/v/8.7.1) | 8.7.1 | MIT | 运行 |
| [@capacitor/preferences](https://www.npmjs.com/package/@capacitor/preferences/v/8.0.1) | 8.0.1 | MIT | 运行 |
| [@dimforge/rapier3d-compat](https://www.npmjs.com/package/@dimforge/rapier3d-compat/v/0.21.0) | 0.21.0 | Apache-2.0 | 运行 |
| [@emnapi/runtime](https://www.npmjs.com/package/@emnapi/runtime/v/1.11.3) | 1.11.3 | MIT | 开发 |
| [@img/colour](https://www.npmjs.com/package/@img/colour/v/1.1.0) | 1.1.0 | MIT | 开发 |
| [@img/sharp-darwin-arm64](https://www.npmjs.com/package/@img/sharp-darwin-arm64/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-darwin-x64](https://www.npmjs.com/package/@img/sharp-darwin-x64/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-freebsd-wasm32](https://www.npmjs.com/package/@img/sharp-freebsd-wasm32/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-libvips-darwin-arm64](https://www.npmjs.com/package/@img/sharp-libvips-darwin-arm64/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-libvips-darwin-x64](https://www.npmjs.com/package/@img/sharp-libvips-darwin-x64/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-libvips-linux-arm](https://www.npmjs.com/package/@img/sharp-libvips-linux-arm/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-libvips-linux-arm64](https://www.npmjs.com/package/@img/sharp-libvips-linux-arm64/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-libvips-linux-ppc64](https://www.npmjs.com/package/@img/sharp-libvips-linux-ppc64/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-libvips-linux-riscv64](https://www.npmjs.com/package/@img/sharp-libvips-linux-riscv64/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-libvips-linux-s390x](https://www.npmjs.com/package/@img/sharp-libvips-linux-s390x/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-libvips-linux-x64](https://www.npmjs.com/package/@img/sharp-libvips-linux-x64/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-libvips-linuxmusl-arm64](https://www.npmjs.com/package/@img/sharp-libvips-linuxmusl-arm64/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-libvips-linuxmusl-x64](https://www.npmjs.com/package/@img/sharp-libvips-linuxmusl-x64/v/1.3.5) | 1.3.5 | LGPL-3.0-or-later | 开发 |
| [@img/sharp-linux-arm](https://www.npmjs.com/package/@img/sharp-linux-arm/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-linux-arm64](https://www.npmjs.com/package/@img/sharp-linux-arm64/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-linux-ppc64](https://www.npmjs.com/package/@img/sharp-linux-ppc64/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-linux-riscv64](https://www.npmjs.com/package/@img/sharp-linux-riscv64/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-linux-s390x](https://www.npmjs.com/package/@img/sharp-linux-s390x/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-linux-x64](https://www.npmjs.com/package/@img/sharp-linux-x64/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-linuxmusl-arm64](https://www.npmjs.com/package/@img/sharp-linuxmusl-arm64/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-linuxmusl-x64](https://www.npmjs.com/package/@img/sharp-linuxmusl-x64/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-wasm32](https://www.npmjs.com/package/@img/sharp-wasm32/v/0.35.6) | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later AND MIT | 开发 |
| [@img/sharp-webcontainers-wasm32](https://www.npmjs.com/package/@img/sharp-webcontainers-wasm32/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [@img/sharp-win32-arm64](https://www.npmjs.com/package/@img/sharp-win32-arm64/v/0.35.6) | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later | 开发 |
| [@img/sharp-win32-ia32](https://www.npmjs.com/package/@img/sharp-win32-ia32/v/0.35.6) | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later | 开发 |
| [@img/sharp-win32-x64](https://www.npmjs.com/package/@img/sharp-win32-x64/v/0.35.6) | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later | 开发 |
| [@ionic/cli-framework-output](https://www.npmjs.com/package/@ionic/cli-framework-output/v/2.2.8) | 2.2.8 | MIT | 开发 |
| [@ionic/utils-array](https://www.npmjs.com/package/@ionic/utils-array/v/2.1.6) | 2.1.6 | MIT | 开发 |
| [@ionic/utils-fs](https://www.npmjs.com/package/@ionic/utils-fs/v/3.1.7) | 3.1.7 | MIT | 开发 |
| [fs-extra](https://www.npmjs.com/package/fs-extra/v/9.1.0) | 9.1.0 | MIT | 开发 |
| [@ionic/utils-object](https://www.npmjs.com/package/@ionic/utils-object/v/2.1.6) | 2.1.6 | MIT | 开发 |
| [@ionic/utils-process](https://www.npmjs.com/package/@ionic/utils-process/v/2.1.12) | 2.1.12 | MIT | 开发 |
| [@ionic/utils-stream](https://www.npmjs.com/package/@ionic/utils-stream/v/3.1.7) | 3.1.7 | MIT | 开发 |
| [@ionic/utils-subprocess](https://www.npmjs.com/package/@ionic/utils-subprocess/v/3.0.1) | 3.0.1 | MIT | 开发 |
| [@ionic/utils-terminal](https://www.npmjs.com/package/@ionic/utils-terminal/v/2.3.5) | 2.3.5 | MIT | 开发 |
| [@isaacs/nonrecursive-glob-match](https://www.npmjs.com/package/@isaacs/nonrecursive-glob-match/v/1.1.0) | 1.1.0 | BlueOak-1.0.0 | 开发 |
| [@nodable/entities](https://www.npmjs.com/package/@nodable/entities/v/3.1.0) | 3.1.0 | MIT | 开发 |
| [@oxc-project/types](https://www.npmjs.com/package/@oxc-project/types/v/0.161.0) | 0.161.0 | MIT | 开发 |
| [@rolldown/binding-android-arm-eabi](https://www.npmjs.com/package/@rolldown/binding-android-arm-eabi/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-android-arm64](https://www.npmjs.com/package/@rolldown/binding-android-arm64/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-darwin-arm64](https://www.npmjs.com/package/@rolldown/binding-darwin-arm64/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-darwin-x64](https://www.npmjs.com/package/@rolldown/binding-darwin-x64/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-freebsd-x64](https://www.npmjs.com/package/@rolldown/binding-freebsd-x64/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-linux-arm-gnueabihf](https://www.npmjs.com/package/@rolldown/binding-linux-arm-gnueabihf/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-linux-arm64-gnu](https://www.npmjs.com/package/@rolldown/binding-linux-arm64-gnu/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-linux-arm64-musl](https://www.npmjs.com/package/@rolldown/binding-linux-arm64-musl/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-linux-ppc64-gnu](https://www.npmjs.com/package/@rolldown/binding-linux-ppc64-gnu/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-linux-s390x-gnu](https://www.npmjs.com/package/@rolldown/binding-linux-s390x-gnu/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-linux-x64-gnu](https://www.npmjs.com/package/@rolldown/binding-linux-x64-gnu/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-linux-x64-musl](https://www.npmjs.com/package/@rolldown/binding-linux-x64-musl/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-openharmony-arm64](https://www.npmjs.com/package/@rolldown/binding-openharmony-arm64/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-wasm32-wasi](https://www.npmjs.com/package/@rolldown/binding-wasm32-wasi/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-win32-arm64-msvc](https://www.npmjs.com/package/@rolldown/binding-win32-arm64-msvc/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/binding-win32-x64-msvc](https://www.npmjs.com/package/@rolldown/binding-win32-x64-msvc/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [@rolldown/pluginutils](https://www.npmjs.com/package/@rolldown/pluginutils/v/1.1.2) | 1.1.2 | MIT | 开发 |
| [@tweenjs/tween.js](https://www.npmjs.com/package/@tweenjs/tween.js/v/23.1.3) | 23.1.3 | MIT | 开发 |
| [@types/fs-extra](https://www.npmjs.com/package/@types/fs-extra/v/8.1.5) | 8.1.5 | MIT | 开发 |
| [@types/node](https://www.npmjs.com/package/@types/node/v/26.6.12) | 26.6.12 | MIT | 开发 |
| [@types/slice-ansi](https://www.npmjs.com/package/@types/slice-ansi/v/4.0.0) | 4.0.0 | MIT | 开发 |
| [@types/stats.js](https://www.npmjs.com/package/@types/stats.js/v/0.17.4) | 0.17.4 | MIT | 开发 |
| [@types/three](https://www.npmjs.com/package/@types/three/v/0.187.0) | 0.187.0 | MIT | 开发 |
| [@dimforge/rapier3d-compat](https://www.npmjs.com/package/@dimforge/rapier3d-compat/v/0.12.0) | 0.12.0 | Apache-2.0 | 开发 |
| [@types/webxr](https://www.npmjs.com/package/@types/webxr/v/0.5.24) | 0.5.24 | MIT | 开发 |
| [@typescript/typescript-aix-ppc64](https://www.npmjs.com/package/@typescript/typescript-aix-ppc64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-darwin-arm64](https://www.npmjs.com/package/@typescript/typescript-darwin-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-darwin-x64](https://www.npmjs.com/package/@typescript/typescript-darwin-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-freebsd-arm64](https://www.npmjs.com/package/@typescript/typescript-freebsd-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-freebsd-x64](https://www.npmjs.com/package/@typescript/typescript-freebsd-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-linux-arm](https://www.npmjs.com/package/@typescript/typescript-linux-arm/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-linux-arm64](https://www.npmjs.com/package/@typescript/typescript-linux-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-linux-loong64](https://www.npmjs.com/package/@typescript/typescript-linux-loong64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-linux-mips64el](https://www.npmjs.com/package/@typescript/typescript-linux-mips64el/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-linux-ppc64](https://www.npmjs.com/package/@typescript/typescript-linux-ppc64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-linux-riscv64](https://www.npmjs.com/package/@typescript/typescript-linux-riscv64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-linux-s390x](https://www.npmjs.com/package/@typescript/typescript-linux-s390x/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-linux-x64](https://www.npmjs.com/package/@typescript/typescript-linux-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-netbsd-arm64](https://www.npmjs.com/package/@typescript/typescript-netbsd-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-netbsd-x64](https://www.npmjs.com/package/@typescript/typescript-netbsd-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-openbsd-arm64](https://www.npmjs.com/package/@typescript/typescript-openbsd-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-openbsd-x64](https://www.npmjs.com/package/@typescript/typescript-openbsd-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-sunos-x64](https://www.npmjs.com/package/@typescript/typescript-sunos-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-win32-arm64](https://www.npmjs.com/package/@typescript/typescript-win32-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@typescript/typescript-win32-x64](https://www.npmjs.com/package/@typescript/typescript-win32-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [@xmldom/xmldom](https://www.npmjs.com/package/@xmldom/xmldom/v/0.9.12) | 0.9.12 | MIT | 开发 |
| [ansi-regex](https://www.npmjs.com/package/ansi-regex/v/5.0.1) | 5.0.1 | MIT | 开发 |
| [ansi-styles](https://www.npmjs.com/package/ansi-styles/v/4.3.0) | 4.3.0 | MIT | 开发 |
| [anynum](https://www.npmjs.com/package/anynum/v/1.0.1) | 1.0.1 | MIT | 开发 |
| [astral-regex](https://www.npmjs.com/package/astral-regex/v/2.0.0) | 2.0.0 | MIT | 开发 |
| [at-least-node](https://www.npmjs.com/package/at-least-node/v/1.0.0) | 1.0.0 | ISC | 开发 |
| [balanced-match](https://www.npmjs.com/package/balanced-match/v/4.0.4) | 4.0.4 | MIT | 开发 |
| [base64-js](https://www.npmjs.com/package/base64-js/v/1.5.1) | 1.5.1 | MIT | 开发 |
| [big-integer](https://www.npmjs.com/package/big-integer/v/1.6.52) | 1.6.52 | Unlicense | 开发 |
| [bplist-creator](https://www.npmjs.com/package/bplist-creator/v/0.1.0) | 0.1.0 | MIT | 开发 |
| [bplist-parser](https://www.npmjs.com/package/bplist-parser/v/0.3.2) | 0.3.2 | MIT | 开发 |
| [brace-expansion](https://www.npmjs.com/package/brace-expansion/v/5.1.4) | 5.1.4 | MIT | 开发 |
| [buffer-crc32](https://www.npmjs.com/package/buffer-crc32/v/0.2.13) | 0.2.13 | MIT | 开发 |
| [color-convert](https://www.npmjs.com/package/color-convert/v/2.0.1) | 2.0.1 | MIT | 开发 |
| [color-name](https://www.npmjs.com/package/color-name/v/1.1.4) | 1.1.4 | MIT | 开发 |
| [commander](https://www.npmjs.com/package/commander/v/12.1.0) | 12.1.0 | MIT | 开发 |
| [cross-spawn](https://www.npmjs.com/package/cross-spawn/v/7.1.2) | 7.1.2 | MIT | 开发 |
| [debug](https://www.npmjs.com/package/debug/v/4.4.3) | 4.4.3 | MIT | 开发 |
| [define-lazy-prop](https://www.npmjs.com/package/define-lazy-prop/v/2.0.0) | 2.0.0 | MIT | 开发 |
| [detect-libc](https://www.npmjs.com/package/detect-libc/v/2.1.2) | 2.1.2 | Apache-2.0 | 开发 |
| [elementtree](https://www.npmjs.com/package/elementtree/v/0.1.7) | 0.1.7 | Apache-2.0 | 开发 |
| [emoji-regex](https://www.npmjs.com/package/emoji-regex/v/8.0.0) | 8.0.0 | MIT | 开发 |
| [env-paths](https://www.npmjs.com/package/env-paths/v/2.2.1) | 2.2.1 | MIT | 开发 |
| [fast-xml-builder](https://www.npmjs.com/package/fast-xml-builder/v/1.3.2) | 1.3.2 | MIT | 开发 |
| [fast-xml-parser](https://www.npmjs.com/package/fast-xml-parser/v/5.12.1) | 5.12.1 | MIT | 开发 |
| [fd-slicer](https://www.npmjs.com/package/fd-slicer/v/1.1.0) | 1.1.0 | MIT | 开发 |
| [fdir](https://www.npmjs.com/package/fdir/v/6.5.0) | 6.5.0 | MIT | 开发 |
| [fflate](https://www.npmjs.com/package/fflate/v/0.8.4) | 0.8.4 | MIT | 开发 |
| [fs-extra](https://www.npmjs.com/package/fs-extra/v/11.4.1) | 11.4.1 | MIT | 开发 |
| [fsevents](https://www.npmjs.com/package/fsevents/v/2.3.3) | 2.3.3 | MIT | 开发 |
| [glob](https://www.npmjs.com/package/glob/v/15.0.3) | 15.0.3 | BlueOak-1.0.0 | 开发 |
| [graceful-fs](https://www.npmjs.com/package/graceful-fs/v/4.2.12) | 4.2.12 | BlueOak-1.0.0 | 开发 |
| [inherits](https://www.npmjs.com/package/inherits/v/2.0.4) | 2.0.4 | ISC | 开发 |
| [ini](https://www.npmjs.com/package/ini/v/4.1.3) | 4.1.3 | ISC | 开发 |
| [is-docker](https://www.npmjs.com/package/is-docker/v/2.2.1) | 2.2.1 | MIT | 开发 |
| [is-fullwidth-code-point](https://www.npmjs.com/package/is-fullwidth-code-point/v/3.0.0) | 3.0.0 | MIT | 开发 |
| [is-unsafe](https://www.npmjs.com/package/is-unsafe/v/2.0.3) | 2.0.3 | MIT | 开发 |
| [is-wsl](https://www.npmjs.com/package/is-wsl/v/2.2.0) | 2.2.0 | MIT | 开发 |
| [isexe](https://www.npmjs.com/package/isexe/v/2.0.0) | 2.0.0 | ISC | 开发 |
| [jsonfile](https://www.npmjs.com/package/jsonfile/v/6.2.1) | 6.2.1 | MIT | 开发 |
| [jsqr](https://www.npmjs.com/package/jsqr/v/1.4.0) | 1.4.0 | Apache-2.0 | 运行 |
| [kleur](https://www.npmjs.com/package/kleur/v/4.1.5) | 4.1.5 | MIT | 开发 |
| [lightningcss](https://www.npmjs.com/package/lightningcss/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-android-arm64](https://www.npmjs.com/package/lightningcss-android-arm64/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-darwin-arm64](https://www.npmjs.com/package/lightningcss-darwin-arm64/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-darwin-x64](https://www.npmjs.com/package/lightningcss-darwin-x64/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-freebsd-x64](https://www.npmjs.com/package/lightningcss-freebsd-x64/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-linux-arm-gnueabihf](https://www.npmjs.com/package/lightningcss-linux-arm-gnueabihf/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-linux-arm64-gnu](https://www.npmjs.com/package/lightningcss-linux-arm64-gnu/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-linux-arm64-musl](https://www.npmjs.com/package/lightningcss-linux-arm64-musl/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-linux-x64-gnu](https://www.npmjs.com/package/lightningcss-linux-x64-gnu/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-linux-x64-musl](https://www.npmjs.com/package/lightningcss-linux-x64-musl/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-win32-arm64-msvc](https://www.npmjs.com/package/lightningcss-win32-arm64-msvc/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [lightningcss-win32-x64-msvc](https://www.npmjs.com/package/lightningcss-win32-x64-msvc/v/1.33.0) | 1.33.0 | MPL-2.0 | 开发 |
| [meshoptimizer](https://www.npmjs.com/package/meshoptimizer/v/1.1.1) | 1.1.1 | MIT | 开发 |
| [minimatch](https://www.npmjs.com/package/minimatch/v/11.0.13) | 11.0.13 | BlueOak-1.0.0 | 开发 |
| [ms](https://www.npmjs.com/package/ms/v/2.1.3) | 2.1.3 | MIT | 开发 |
| [nanoid](https://www.npmjs.com/package/nanoid/v/3.3.20) | 3.3.20 | MIT | 开发 |
| [napi-windows-process-start-time](https://www.npmjs.com/package/napi-windows-process-start-time/v/0.1.0) | 0.1.0 | MIT | 开发 |
| [native-run](https://www.npmjs.com/package/native-run/v/2.1.0) | 2.1.0 | MIT | 开发 |
| [open](https://www.npmjs.com/package/open/v/8.4.2) | 8.4.2 | MIT | 开发 |
| [package-json-from-dist](https://www.npmjs.com/package/package-json-from-dist/v/1.0.1) | 1.0.1 | BlueOak-1.0.0 | 开发 |
| [path-expression-matcher](https://www.npmjs.com/package/path-expression-matcher/v/1.6.2) | 1.6.2 | MIT | 开发 |
| [path-key](https://www.npmjs.com/package/path-key/v/3.1.1) | 3.1.1 | MIT | 开发 |
| [path-scurry](https://www.npmjs.com/package/path-scurry/v/4.1.2) | 4.1.2 | BlueOak-1.0.0 | 开发 |
| [pend](https://www.npmjs.com/package/pend/v/1.2.0) | 1.2.0 | MIT | 开发 |
| [picocolors](https://www.npmjs.com/package/picocolors/v/1.1.1) | 1.1.1 | ISC | 开发 |
| [picomatch](https://www.npmjs.com/package/picomatch/v/4.0.7) | 4.0.7 | MIT | 开发 |
| [playwright-core](https://www.npmjs.com/package/playwright-core/v/1.66.0) | 1.66.0 | Apache-2.0 | 开发 |
| [plist](https://www.npmjs.com/package/plist/v/3.1.1) | 3.1.1 | MIT | 开发 |
| [pngjs](https://www.npmjs.com/package/pngjs/v/7.0.0) | 7.0.0 | MIT | 开发 |
| [postcss](https://www.npmjs.com/package/postcss/v/8.5.35) | 8.5.35 | MIT | 开发 |
| [prettier](https://www.npmjs.com/package/prettier/v/3.10.2) | 3.10.2 | MIT | 开发 |
| [prompts](https://www.npmjs.com/package/prompts/v/2.4.2) | 2.4.2 | MIT | 开发 |
| [kleur](https://www.npmjs.com/package/kleur/v/3.0.3) | 3.0.3 | MIT | 开发 |
| [readable-stream](https://www.npmjs.com/package/readable-stream/v/3.6.2) | 3.6.2 | MIT | 开发 |
| [rimraf](https://www.npmjs.com/package/rimraf/v/6.1.5) | 6.1.5 | BlueOak-1.0.0 | 开发 |
| [rolldown](https://www.npmjs.com/package/rolldown/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [safe-buffer](https://www.npmjs.com/package/safe-buffer/v/5.2.1) | 5.2.1 | MIT | 开发 |
| [sax](https://www.npmjs.com/package/sax/v/1.1.4) | 1.1.4 | ISC | 开发 |
| [semver](https://www.npmjs.com/package/semver/v/7.8.6) | 7.8.6 | ISC | 开发 |
| [sharp](https://www.npmjs.com/package/sharp/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [shebang-command](https://www.npmjs.com/package/shebang-command/v/2.0.0) | 2.0.0 | MIT | 开发 |
| [shebang-regex](https://www.npmjs.com/package/shebang-regex/v/3.0.0) | 3.0.0 | MIT | 开发 |
| [signal-exit](https://www.npmjs.com/package/signal-exit/v/3.0.7) | 3.0.7 | ISC | 开发 |
| [simple-plist](https://www.npmjs.com/package/simple-plist/v/1.3.1) | 1.3.1 | MIT | 开发 |
| [bplist-parser](https://www.npmjs.com/package/bplist-parser/v/0.3.1) | 0.3.1 | MIT | 开发 |
| [sisteransi](https://www.npmjs.com/package/sisteransi/v/1.0.5) | 1.0.5 | MIT | 开发 |
| [slice-ansi](https://www.npmjs.com/package/slice-ansi/v/4.0.0) | 4.0.0 | MIT | 开发 |
| [source-map-js](https://www.npmjs.com/package/source-map-js/v/1.3.0) | 1.3.0 | BSD-3-Clause | 开发 |
| [split2](https://www.npmjs.com/package/split2/v/4.2.0) | 4.2.0 | ISC | 开发 |
| [stream-buffers](https://www.npmjs.com/package/stream-buffers/v/2.2.0) | 2.2.0 | Unlicense | 开发 |
| [string_decoder](https://www.npmjs.com/package/string_decoder/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [string-width](https://www.npmjs.com/package/string-width/v/4.2.3) | 4.2.3 | MIT | 开发 |
| [strip-ansi](https://www.npmjs.com/package/strip-ansi/v/6.0.1) | 6.0.1 | MIT | 开发 |
| [strnum](https://www.npmjs.com/package/strnum/v/2.5.1) | 2.5.1 | MIT | 开发 |
| [tar](https://www.npmjs.com/package/tar/v/8.1.8) | 8.1.8 | BlueOak-1.0.0 | 开发 |
| [three](https://www.npmjs.com/package/three/v/0.187.0) | 0.187.0 | MIT | 运行 |
| [through2](https://www.npmjs.com/package/through2/v/4.0.2) | 4.0.2 | MIT | 开发 |
| [tinyglobby](https://www.npmjs.com/package/tinyglobby/v/0.2.17) | 0.2.17 | MIT | 开发 |
| [tree-kill](https://www.npmjs.com/package/tree-kill/v/1.2.2) | 1.2.2 | MIT | 开发 |
| [tslib](https://www.npmjs.com/package/tslib/v/2.9.1) | 2.9.1 | 0BSD | 运行 |
| [typescript](https://www.npmjs.com/package/typescript/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [undici-types](https://www.npmjs.com/package/undici-types/v/8.9.0) | 8.9.0 | MIT | 开发 |
| [universalify](https://www.npmjs.com/package/universalify/v/2.0.1) | 2.0.1 | MIT | 开发 |
| [untildify](https://www.npmjs.com/package/untildify/v/4.0.0) | 4.0.0 | MIT | 开发 |
| [util-deprecate](https://www.npmjs.com/package/util-deprecate/v/1.0.2) | 1.0.2 | MIT | 开发 |
| [vite](https://www.npmjs.com/package/vite/v/8.4.2) | 8.4.2 | MIT | 开发 |
| [which](https://www.npmjs.com/package/which/v/2.0.2) | 2.0.2 | ISC | 开发 |
| [wrap-ansi](https://www.npmjs.com/package/wrap-ansi/v/7.0.0) | 7.0.0 | MIT | 开发 |
| [xcode](https://www.npmjs.com/package/xcode/v/4.0.0) | 4.0.0 | Apache-2.0 | 开发 |
| [xml-naming](https://www.npmjs.com/package/xml-naming/v/0.3.1) | 0.3.1 | MIT | 开发 |
| [xml2js](https://www.npmjs.com/package/xml2js/v/0.6.2) | 0.6.2 | MIT | 开发 |
| [xmlbuilder](https://www.npmjs.com/package/xmlbuilder/v/11.0.1) | 11.0.1 | MIT | 开发 |
| [xmlbuilder](https://www.npmjs.com/package/xmlbuilder/v/15.1.1) | 15.1.1 | MIT | 开发 |
| [yauzl](https://www.npmjs.com/package/yauzl/v/2.10.0) | 2.10.0 | MIT | 开发 |
