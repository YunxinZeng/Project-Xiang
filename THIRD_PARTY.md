# 第三方许可证与来源

## 随网页交付

地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，适用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。2026-12-14 从 API 0.6 取得两个相邻区域。经过筛选、投影、简化和补充步行线的数据库为 [public/xiang.json](public/xiang.json)，与 data 中的地理数据快照均按 ODbL 1.0 提供。构建根目录保留 xiang.json，可与游戏分开下载。小地图保留署名链接。

Three.js 及其附加模块使用 [MIT](public/licenses/three.txt)。Rapier 3D compat 含 WASM，使用 [Apache-2.0](public/licenses/rapier.txt)。原许可文件随 dist/licenses 发布。

程序化车身、店招、图案、路面、人物、植被和天空由本项目代码生成。地标设计资料只作造型参考，见 README，未使用其图片、模型或标志素材。浏览器从操作系统选择字体。地名、商场名用于场景识别，不表示合作或背书。

## npm 依赖清单

下表根据 package-lock.json 生成，含传递依赖和各系统可选二进制包。开发工具、类型包、浏览器控制和构建工具不进入最终游戏包。更新锁文件后运行 node tools/notices.mjs。

| 包 | 版本 | npm 声明许可 | 范围 |
| --- | --- | --- | --- |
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
| [anynum](https://www.npmjs.com/package/anynum/v/1.0.1) | 1.0.1 | MIT | 开发 |
| [detect-libc](https://www.npmjs.com/package/detect-libc/v/2.1.2) | 2.1.2 | Apache-2.0 | 开发 |
| [fast-xml-builder](https://www.npmjs.com/package/fast-xml-builder/v/1.3.2) | 1.3.2 | MIT | 开发 |
| [fast-xml-parser](https://www.npmjs.com/package/fast-xml-parser/v/5.12.1) | 5.12.1 | MIT | 开发 |
| [fdir](https://www.npmjs.com/package/fdir/v/6.5.0) | 6.5.0 | MIT | 开发 |
| [fflate](https://www.npmjs.com/package/fflate/v/0.8.4) | 0.8.4 | MIT | 开发 |
| [fsevents](https://www.npmjs.com/package/fsevents/v/2.3.3) | 2.3.3 | MIT | 开发 |
| [is-unsafe](https://www.npmjs.com/package/is-unsafe/v/2.0.3) | 2.0.3 | MIT | 开发 |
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
| [nanoid](https://www.npmjs.com/package/nanoid/v/3.3.20) | 3.3.20 | MIT | 开发 |
| [napi-windows-process-start-time](https://www.npmjs.com/package/napi-windows-process-start-time/v/0.1.0) | 0.1.0 | MIT | 开发 |
| [path-expression-matcher](https://www.npmjs.com/package/path-expression-matcher/v/1.6.2) | 1.6.2 | MIT | 开发 |
| [picocolors](https://www.npmjs.com/package/picocolors/v/1.1.1) | 1.1.1 | ISC | 开发 |
| [picomatch](https://www.npmjs.com/package/picomatch/v/4.0.7) | 4.0.7 | MIT | 开发 |
| [playwright-core](https://www.npmjs.com/package/playwright-core/v/1.66.0) | 1.66.0 | Apache-2.0 | 开发 |
| [pngjs](https://www.npmjs.com/package/pngjs/v/7.0.0) | 7.0.0 | MIT | 开发 |
| [postcss](https://www.npmjs.com/package/postcss/v/8.5.35) | 8.5.35 | MIT | 开发 |
| [prettier](https://www.npmjs.com/package/prettier/v/3.10.2) | 3.10.2 | MIT | 开发 |
| [rolldown](https://www.npmjs.com/package/rolldown/v/1.4.0) | 1.4.0 | MIT | 开发 |
| [semver](https://www.npmjs.com/package/semver/v/7.8.6) | 7.8.6 | ISC | 开发 |
| [sharp](https://www.npmjs.com/package/sharp/v/0.35.6) | 0.35.6 | Apache-2.0 | 开发 |
| [source-map-js](https://www.npmjs.com/package/source-map-js/v/1.3.0) | 1.3.0 | BSD-3-Clause | 开发 |
| [strnum](https://www.npmjs.com/package/strnum/v/2.5.1) | 2.5.1 | MIT | 开发 |
| [three](https://www.npmjs.com/package/three/v/0.187.0) | 0.187.0 | MIT | 运行 |
| [tinyglobby](https://www.npmjs.com/package/tinyglobby/v/0.2.17) | 0.2.17 | MIT | 开发 |
| [tslib](https://www.npmjs.com/package/tslib/v/2.9.1) | 2.9.1 | 0BSD | 开发 |
| [typescript](https://www.npmjs.com/package/typescript/v/7.0.2) | 7.0.2 | Apache-2.0 | 开发 |
| [vite](https://www.npmjs.com/package/vite/v/8.4.2) | 8.4.2 | MIT | 开发 |
| [xml-naming](https://www.npmjs.com/package/xml-naming/v/0.3.1) | 0.3.1 | MIT | 开发 |
