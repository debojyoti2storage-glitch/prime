// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
const PETALS = [
  'M383 75C140 215-5 480 135 748Q200 850 330 885C480 860 585 760 585 640C600 380 510 190 383 75Z',
  'M910 300C640 270 380 370 275 600Q270 760 330 885L700 886 745 840C850 720 920 520 910 300Z',
  'M1150 750C1020 650 830 585 645 592C560 592 500 650 330 885L660 888 843 1065C985 1010 1070 900 1150 750Z',
]

const piece = (kind: string, at: number, shapes: string) =>
  `<svg class="intro__piece intro__${kind}" style="--at:${at}s" viewBox="0 0 1190 1089">${shapes}</svg>`

const SKY =
  '<i class="intro__sky intro__sky--day"></i><i class="intro__sky intro__sky--dusk"></i><i class="intro__orbit"><i></i></i><i class="intro__sky intro__sky--night"><i class="intro__orbit"><i></i></i></i><i class="intro__ground"></i>'
const LAMPS = [[275, 770], [388, 889], [388, 770], [275, 889]]
  .map(([x, y], i) => `<svg class="intro__piece intro__lamp" style="--nth:${i}" viewBox="0 0 1190 1089"><path fill="#ffc94d" d="M${x} ${y}h96v98h-96z"/></svg>`)
  .join('')
const FLIES = [0, 1, 2, 3].map((i) => `<i class="intro__fly" style="--nth:${i}"></i>`).join('')

export const INTRO =
  `<div class="intro__veil"></div><div class="intro__disc" aria-hidden="true">${SKY}<div class="intro__logo"><div class="intro__leaves">` +
  piece('petal', 0.25, `<path fill="#fdd01f" d="${PETALS[0]}"/>`) +
  piece('petal', 0.45, `<path fill="#fdd01f" d="${PETALS[1]}"/>`) +
  piece('petal', 0.65, `<path fill="#c8dc2c" d="${PETALS[2]}"/>`) +
  piece(
    'shade',
    1,
    `<clipPath id="intro-a"><path d="${PETALS[0]}"/></clipPath><clipPath id="intro-b"><path d="${PETALS[1]}"/></clipPath>` +
      `<path clip-path="url(#intro-a)" fill="#c5aa19" d="${PETALS[1]}"/><path clip-path="url(#intro-b)" fill="#b2ae1c" d="${PETALS[2]}"/>`,
  ) +
  '</div>' +
  piece(
    'roof',
    1.1,
    '<linearGradient id="intro-g" x1="150" y1="800" x2="400" y2="560" gradientUnits="userSpaceOnUse"><stop stop-color="#4f9f77"/><stop offset="1" stop-color="#00694f"/></linearGradient>' +
      '<path fill="#fff" d="M378 490 525 635V585H645V748L790 878 660 888H120V764Z"/>' +
      '<path fill="url(#intro-g)" d="M380 540 715 857H622L380 615 178 808Q160 822 149 806 144 797 153 788Z"/><path fill="#00694f" d="M555 612H612V722L555 672Z"/>',
  ) +
  piece('window', 1.5, '<path fill="#85be80" d="M275 770h96v98h-96zM388 770h96v98h-96zM275 889h96v98h-96zM388 889h96v98h-96z"/>') +
  `${LAMPS}</div>${FLIES}</div>`
