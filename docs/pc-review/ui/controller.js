const padKey = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'L3',
  'R3',
  '↑',
  '↓',
  '←',
  '→',
  'LS',
  'RS',
]
const padOrder = [6, 4, 8, 16, 10, 12, 14, 15, 13, 7, 5, 9, 3, 2, 1, 0, 17, 11]
const mapping = [
  ['手刹', '跳跃', '手刹'],
  ['停稳长按下车', '蹲伏', '停稳长按还车'],
  ['车灯 / 到点交付', '互动 / 上车 / 扫码', '车灯 / 到点交付'],
  ['长按工具轮盘'],
  ['星笺手机 / 按住速览'],
  ['电台 / 长按选台', '使用相机', '电台 / 长按选台'],
  ['制动 / 倒车', '未分配', '制动 / 倒车'],
  ['油门', '未分配', '油门'],
  ['地图'],
  ['暂停'],
  ['鸣笛', '按住冲刺', '车铃'],
  ['回正 / 按住后视', '切视角 / 速览中标记', '回正 / 按住后视'],
  ['背包', '使用桂花茶', '背包'],
  ['任务 / 长按通讯录'],
  ['打开消息'],
  ['切换视角', '呼车 / 长按车库', '切换视角'],
  ['转向', '移动', '转向'],
  ['自由观察'],
]
const future = (i, m) =>
  [2, 3, 4, 11, 13, 14].includes(i) || (m !== 1 && [1, 5].includes(i)) || (m === 1 && [12, 15].includes(i))
const outline =
  'M736 78 Q685 76 644 67 Q539 37 485 116 Q432 201 404 409 C391 508 470 528 517 469 L610 361 Q626 342 670 349 Q736 355 802 349 Q846 342 862 361 L955 469 C1002 528 1081 508 1068 409 Q1040 201 987 116 Q933 37 828 67 Q787 76 736 78Z'
const sideArt =
  '<path d="M463 184Q420 298 410 413Q408 495 467 485Q492 481 512 457L609 341Q591 299 543 279Q480 268 463 184Z" fill="url(#grip)" stroke="#682737" stroke-width="2"/><path d="M469 236Q425 368 430 435L447 457M453 408L479 429L526 375M478 148Q516 56 627 73L669 95" stroke="#ff5862" opacity=".54" fill="none" stroke-width="2"/><path d="M420 422Q417 471 454 477L472 475" stroke="#ff575f" stroke-width="4" fill="none"/><path d="M441 389l29 25 18-19-29-25z" fill="#e936501f" stroke="#ba47516b" /><path d="M451 382l26 21M458 376l27 20" stroke="#ff6a74"/>'
function gamepadArt() {
  const slot = (i, svg) => '<g class="slot" data-slot="' + i + '">' + svg + '</g>'
  const label = (x, y, s, c = '#c9dbe9', size = 19) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" font-size="' +
    size +
    '" fill="' +
    c +
    '" text-anchor="middle" font-weight="bold" font-family="Bahnschrift,Arial">' +
    s +
    '</text>'
  const ring = (x, y, r, c) =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="' + c + '"/>'
  const button = (i, x, y, c) =>
    slot(
      i,
      '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="25" fill="#090917" stroke="#74404f" stroke-width="2"/><circle class="face" cx="' +
        x +
        '" cy="' +
        y +
        '" r="21" fill="url(#cap)" stroke="' +
        c +
        '" stroke-width="1.5"/>' +
        label(x, y + 8, padKey[i], c, 24),
    )
  const stick = (i, x, y) =>
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ')"><circle r="62" fill="#0a0d19" stroke="#77374a" stroke-width="3"/><circle r="54" fill="#151629" stroke="#f75f6e" stroke-width="1.5" stroke-dasharray="2 5"/>' +
    slot(
      i,
      '<circle class="face" r="50" fill="#050811" stroke="#48959e" stroke-width="2"/><g id="stick' +
        i +
        '">' +
        slot(
          i - 6,
          '<circle r="42" fill="url(#cap)" stroke="#9c8895" stroke-width="2"/><circle r="35" fill="#181928" stroke="#664558" stroke-width="1"/><circle class="face" r="31" fill="url(#grip)" stroke="#fc637252" stroke-width="2"/>' +
            label(0, 6, padKey[i], '#94edef', 18),
        ) +
        '</g>',
    ) +
    '</g>'
  const anchors = [
    [550, 30],
    [522, 76],
    [667, 177],
    [548, 176],
    [548, 200],
    [637, 245],
    [601, 282],
    [673, 282],
    [637, 318],
    [922, 30],
    [950, 76],
    [805, 177],
    [922, 125],
    [866, 179],
    [977, 179],
    [922, 233],
    [835, 282],
    [835, 309],
  ]
  const wires = anchors
    .map(([x, y], i) => {
      const r = i >= 9,
        j = i % 9,
        start = r ? 1183 : 289,
        k = r ? -1 : 1,
        mid = start + k * (45 + (j % 3) * 16),
        top = 34 + 57 * j
      const bent = mid + k * Math.min(125, Math.abs(top - y))
      return (
        '<g opacity=".88"><path class="lead" data-wire="' +
        padOrder[i] +
        '" d="M' +
        start +
        ' ' +
        top +
        'H' +
        mid +
        'L' +
        bent +
        ' ' +
        y +
        'H' +
        x +
        '"/><rect x="' +
        (start - 3) +
        '" y="' +
        (top - 3) +
        '" width="6" height="6" fill="#fd6c76"/><circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="3" fill="#fa5364"/></g>'
      )
    })
    .join('')
  let graphics = ''
  for (const flip of [0, 1])
    graphics +=
      '<g transform="' +
      (flip ? 'translate(1472 0) scale(-1 1)' : '') +
      '">' +
      slot(
        6 + flip,
        '<path class="face" d="M532 64L545 22Q548 10 562 10H612L624 61Z" fill="#39202c" stroke="#ff5d6c" stroke-width="2"/>',
      ) +
      slot(
        4 + flip,
        '<path class="face" d="M484 113L495 74Q502 53 536 48L614 42L624 69Z" fill="#401828" stroke="#ff646b" stroke-width="2"/>',
      ) +
      '</g>'
  const paddle = [12, 15, 13, 14]
    .map((i, j) =>
      slot(
        i,
        '<g transform="translate(637 282) rotate(' +
          j * 90 +
          ')"><path class="face" d="M-15 -43H15V-16L0 -2L-15 -16Z" fill="url(#cap)" stroke="#a37984" stroke-width="1.6"/><path d="M-6 -29L0 -36L6 -29Z" fill="#88edf3"/></g>',
      ),
    )
    .join('')
  return (
    '<svg viewBox="0 0 1472 525" aria-label="交互式手柄示意图"><defs><linearGradient id="body" x2="0" y2="1"><stop stop-color="#67324a"/><stop offset=".09" stop-color="#372034"/><stop offset=".5" stop-color="#191522"/><stop offset="1" stop-color="#090913"/></linearGradient><linearGradient id="cap" x2=".3" y2="1"><stop stop-color="#45445a"/><stop offset=".55" stop-color="#201b2c"/><stop offset="1" stop-color="#0d101d"/></linearGradient><pattern id="grip" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#150f1e"/><circle cx="2" cy="2" r=".96" fill="#753750"/></pattern></defs>' +
    '<circle cx="736" cy="260" r="248" fill="none" stroke="#d447593d" stroke-width="5" stroke-dasharray="1 9"/>' +
    ring(736, 260, 239, '#f55a6929') +
    '<path d="M736 0V518M335 261H1137" stroke="#ff65633e" stroke-dasharray="5 9"/>' +
    graphics +
    '<path d="' +
    outline +
    '" fill="url(#body)" stroke="#ed475f" stroke-width="3"/>' +
    sideArt +
    '<g transform="translate(1472 0) scale(-1 1)">' +
    sideArt +
    '</g>' +
    '<path d="M624 66L669 144H803L848 66Q736 95 624 66" fill="#180f1d" stroke="#a64154" stroke-width="1.4"/><path d="M645 76L681 134H793L830 75M683 339H790" fill="none" stroke="#ff6c76" opacity=".63"/>' +
    '<path d="M718 120l15-23h6l-15 23zm10 0 15-23h6l-15 23zm11 0 8-12 8 12z" fill="#ff555e"/>' +
    label(581, 35, 'LT', '#ff8e98', 16) +
    label(891, 35, 'RT', '#ff8e98', 16) +
    label(537, 72, 'LB', '#ff8e98', 15) +
    label(935, 72, 'RB', '#ff8e98', 15) +
    slot(
      8,
      '<circle class="face" cx="678" cy="180" r="19" stroke="#b4646f" fill="#151422"/><path d="M680 176v-3h-10v10h4M675 178h10v9h-10z" stroke="#7cf7fb" stroke-width="1.5" fill="none"/>',
    ) +
    slot(
      9,
      '<circle class="face" cx="794" cy="180" r="19" stroke="#b4646f" fill="#151422"/><path d="M786 175h16m-16 5h16m-16 5h16" stroke="#7cf7fb" stroke-width="2"/>',
    ) +
    wires +
    '<circle cx="637" cy="282" r="56" fill="#080c15" stroke="#87435b" stroke-width="2"/>' +
    paddle +
    stick(16, 548, 181) +
    stick(17, 835, 282) +
    button(3, 922, 125, '#ffe967') +
    button(2, 866, 179, '#53c6ff') +
    button(1, 977, 179, '#ff6378') +
    button(0, 922, 233, '#54f0bc') +
    '<text x="736" y="409" fill="#ce7786" text-anchor="middle" font-family="Consolas" font-size="14" letter-spacing="4">PROJECT XIANG</text><path d="M680 425h112" stroke="#a43947"/><path d="M698 425h76" stroke="#ff6570" stroke-width="4"/></svg>'
  )
}
