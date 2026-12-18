// Render the original face UV islands. Front projection, 1024 texels per 224 mm.
import fs from 'node:fs'
import sharp from 'sharp'
const colors = [
  '#e89844',
  '#35dbc6',
  '#878be8',
  '#ffb34c',
  '#569fff',
  '#c78cff',
  '#45c29b',
  '#db6059',
  '#8fdceb',
  '#63dfea',
]
const designs = JSON.parse(fs.readFileSync('public/content/avatars.json', 'utf8'))
fs.mkdirSync('artifacts/faces', { recursive: true })
for (const [n, spec] of designs.entries()) {
  const f = n % 2,
    h = colors[n],
    ink = '#23192c'
  const eye = (mirror) => {
    const top = f
      ? 'M-114 4 Q-82 -59 -16 -65 Q54 -73 116 -36 Q93 -39 81 -21 Q27 -56 -15 -49 Q-74 -44 -114 4'
      : 'M-111 5 Q-55 -48 11 -49 L114 -49 L84 -29 Q-49 -41 -111 5'
    const mask = f
      ? 'M-111 3 Q-77 -60 -18 -58 Q51 -64 94 -27 Q72 37 9 44 Q-68 52 -111 3'
      : 'M-109 3 Q-81 -45 94 -38 Q66 24 18 35 Q-57 49 -109 3'
    return `<g transform="translate(512 480) scale(${mirror} 1) translate(${[191, 188, 194, 198, 193, 192, 196, 187, 190, 194][n]} ${n === 4 ? -4 : 0}) rotate(${[-2, -5, 2, 4, -6, 2, -4, -7, 1, -2][n]}) scale(${[1, 1.01, 0.98, 0.96, 1, 1.05, 0.97, 0.94, 1, 1.04][n]} ${[1, 1.03, 1.08, 0.94, 0.93, 1.08, 0.86, 0.91, 0.98, 1][n]})">
 <clipPath id="c${mirror}"><path d="${mask}"/></clipPath>
 <ellipse cy="83" rx="143" ry="74" fill="url(#rose)" opacity="${f ? 0.79 : 0.32}"/>
 <path d="M-104 -10 Q-41 -89 74 -57" fill="none" stroke="#a15b67" stroke-width="5" opacity=".5"/>
 <path d="${mask}" fill="#fffaf8"/>
 <g clip-path="url(#c${mirror})">
 <ellipse cx="-8" cy="-12" rx="${f ? 60 : 53}" ry="${f ? 68 : 60}" fill="#221932"/>
 <ellipse cx="-8" cy="-10" rx="${f ? 54 : 47}" ry="${f ? 61 : 53}" fill="url(#iris)"/>
 <ellipse cx="-8" cy="-10" rx="24" ry="38" fill="#292236"/>
 <path d="M-43 18Q-6 45 22 14Q-8 54 -43 18" fill="#fff6bb" opacity=".76"/>
 <rect x="-140" y="-90" width="280" height="82" fill="#271e43" opacity=".23"/>
 <g fill="white"><ellipse cx="${mirror === 1 ? -36 : 20}" cy="-25" rx="14" ry="11"/><circle cx="24" cy="13" r="5"/><circle cx="-18" cy="27" r="3"/></g></g>
 <path d="${top}" fill="${ink}"/>
 <path d="M-115 3Q-30 -70 91 -27" stroke="${ink}" stroke-width="4" fill="none"/>
 ${f ? '<path d="M49 -44L100 -75L83 -51L115 -63L81 -28Z" fill="#241a2b"/><path d="M72 9L96 6L64 17Z" fill="#693943"/>' : ''}
 <path d="M91 -20Q71 40 2 44Q77 43 91 -20" fill="#633645"/>
 <path d="M-102 -88 Q-14 ${f ? -143 : -126} 104 -104 Q12 -116 -89 ${f ? -78 : -66}Z" fill="${n === 4 || n === 9 ? '#786887' : '#493143'}"/>
 <path d="M-30 68Q18 70 36 58" fill="none" stroke="#bf7272" opacity=".45" stroke-width="3"/>
 </g>`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
 <defs>
 <radialGradient id="rose"><stop stop-color="#ff938d" stop-opacity=".6"/><stop offset="1" stop-color="#ff938d" stop-opacity="0"/></radialGradient>
 <linearGradient id="iris" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#151830"/><stop offset=".43" stop-color="#383253"/><stop offset=".9" stop-color="${h}"/><stop offset="1" stop-color="#ffeece"/></linearGradient>
 <radialGradient id="skin"><stop stop-color="#fff4e9"/><stop offset=".72" stop-color="${f ? '#ffe1d7' : '#fbd5bf'}"/><stop offset="1" stop-color="#efac9a"/></radialGradient>
 </defs><rect width="1024" height="1024" fill="url(#skin)"/>
 ${eye(1) + eye(-1)}
 <ellipse cx="512" cy="603" rx="65" ry="68" fill="url(#rose)" opacity=".4"/>
 <path d="M499 616l17 13 12 -8 -14 2z" fill="#b4726e"/>
 <g transform="translate(512 726) rotate(${[0, 2, 0, -2, 0, 0, -4, -5, 1, 0][n]}) scale(${[1, 0.92, 0.85, 0.94, 1, 0.97, 1.13, 1, 1, 0.9][n]} ${[0.81, 1, 0.85, 0.93, 0.43, 1, 0.68, 1, 0.91, 0.5][n]}) translate(-512 -726)"><path d="M446 727 Q515 ${n % 3 === 0 ? 740 : 748} 576 721 Q514 761 446 727" fill="#d47578" opacity="${f ? 0.69 : 0.21}"/>
 <path d="M443 724Q511 ${n % 3 === 0 ? 740 : 749} 578 720Q510 ${n % 3 === 0 ? 752 : 759} 443 724" fill="#833f4d"/>
 <path d="M491 751h31" stroke="#fff6ee" stroke-width="5" stroke-linecap="round"/>
 </g><rect width="14" height="14" fill="white"/>
 </svg>`
  await sharp(Buffer.from(svg))
    .png()
    .toFile('artifacts/faces/' + spec.id + '.png')
}
