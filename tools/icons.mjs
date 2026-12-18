import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
for (const dir of ['android/app/src/main/res', 'ios/App/App/Assets.xcassets']) {
  for (const name of fs.readdirSync(dir, { recursive: true })) {
    if (!name.match(/(splash|ic_launcher|AppIcon).*\.png$/i)) continue
    const file = path.join(dir, name)
    const { width: w, height: h } = await sharp(file).metadata()
    const size = Math.min(w, h) * (/splash/i.test(name) ? 0.28 : 0.56)
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="' +
      h +
      '"><rect width="100%" height="100%" fill="#081a26"/><g transform="translate(' +
      (w - size) / 2 +
      ' ' +
      (h - size * 0.8) / 2 +
      ') scale(' +
      size / 50 +
      ')"><path fill="#82ffe0" d="M0 36 20 4h8L8 36zm14 0L34 4h8L22 36zm15-1 9-15 11 16H39l-1-3-1 3z"/></g></svg>'
    await sharp(Buffer.from(svg)).removeAlpha().png().toFile(file)
  }
}
