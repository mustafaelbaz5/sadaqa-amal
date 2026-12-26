// رسم الفانوس صورتين SVG خارجيتين (مطفأ ومضاء) تُولَّدان وقت الـbuild. حساب الأشكال في ./geometry.
// اللهب ليس فيهما: يرسمه Lantern.astro عنصرًا مستقلًا ليتحرك وحده.
import { domeHoles, panes, posts, valance } from './geometry';

export function lanternSvg(lit: boolean): string {
  const on = (markup: string) => (lit ? markup : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -16 200 416" width="200" height="416">
    <defs>
      <linearGradient id="brass" gradientUnits="userSpaceOnUse" x1="24" y1="0" x2="176" y2="0">
        <stop offset="0" stop-color="#3b260a" />
        <stop offset=".16" stop-color="#8f6524" />
        <stop offset=".32" stop-color="#e3b86c" />
        <stop offset=".39" stop-color="#fff0c6" />
        <stop offset=".5" stop-color="#c2913d" />
        <stop offset=".72" stop-color="#6e4a14" />
        <stop offset=".88" stop-color="#b98c3f" />
        <stop offset="1" stop-color="#3b260a" />
      </linearGradient>
      <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff0c6" stop-opacity=".35" />
        <stop offset=".35" stop-color="#fff0c6" stop-opacity="0" />
        <stop offset="1" stop-color="#1c1003" stop-opacity=".6" />
      </linearGradient>
      <linearGradient id="dark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1c2c47" />
        <stop offset="1" stop-color="#0b1424" />
      </linearGradient>
      <radialGradient id="glass" gradientUnits="userSpaceOnUse" cx="100" cy="240" r="84">
        <stop offset="0" stop-color="#fffdf0" />
        <stop offset=".2" stop-color="#ffeaa8" />
        <stop offset=".46" stop-color="#f7bb4e" />
        <stop offset=".74" stop-color="#cc7c20" />
        <stop offset="1" stop-color="#7c4510" />
      </radialGradient>
    </defs>
    <g fill="none" stroke="url(#brass)" transform="translate(0 -14)">
      <circle cx="100" cy="15" r="11" stroke="#8f6524" stroke-width="4.5" />
      <path d="M91 9A11 11 0 0 1 104 5" stroke="#fff0c6" stroke-width="1.6" stroke-linecap="round" />
      ${[32, 54].map((y) => `
        <g>
          <ellipse cx="100" cy="${y}" rx="5" ry="8.5" stroke="#b98c3f" stroke-width="2.8" />
          <path d="M96.5 ${y - 5}Q94 ${y} 96.5 ${y + 5}" stroke="#fff0c6" stroke-width="1" />
        </g>
    `).join('')}
      ${[43, 65].map((y) => `
        <path d="M100 ${y - 6}V${y + 6}" stroke="#8f6524" stroke-width="3.6" stroke-linecap="round" />
    `).join('')}
      <circle cx="100" cy="78" r="6" stroke="#c2913d" stroke-width="3" />
    </g>
    <g fill="url(#brass)" transform="translate(0 -14)">
      <path d="M97 84h6l1 8h-8z" />
      <ellipse cx="100" cy="95" rx="7.5" ry="5.5" />
      <path d="M94 100h12l3 7H91z" />
    </g>
    <path id="dome" d="M93 92C94 101 63 101 64 120C64.5 128 60 133 55 141Q100 132 145 141C140 133 135.5 128 136 120C137 101 106 101 107 92Z" fill="url(#brass)" />
    <use href="#dome" fill="url(#shade)" />
    <g fill="none" stroke-linecap="round">
      <path d="M95 93C92 103 69.5 105 71 122C72 129 68 134 67 138M97.5 93C97 103 84 108 84 121C84 128 83 132 83 136M100 93V135M102.5 93C103 103 116 108 116 121C116 128 117 132 117 136M105 93C108 103 130.5 105 129 122C128 129 132 134 133 138" stroke="#4a3010" stroke-width="1.5" />
      <path d="M93.8 93C90.5 103 68 105 69.5 122C70.5 129 66.5 134 65.5 138M96 93C95.5 103 82.5 108 82.5 121C82.5 128 81.5 132 81.5 136M98.7 94V135" stroke="#fff0c6" stroke-width=".7" opacity=".75" />
    </g>
    ${domeHoles.map(([x, y]) => `
      <g>
        <circle cx="${x}" cy="${y}" r="2.1" fill="#1b1206" stroke="#f3d38f" stroke-width=".5" />
        ${on(`<circle cx="${x}" cy="${y}" r="1.5" fill="#ffd87a" />`)}
      </g>
    `).join('')}
    <path d="M55 140Q100 131 145 140L176 155L138 147H62L24 155Z" fill="url(#brass)" />
    <path d="M55 140Q100 131 145 140L176 155L138 147H62L24 155Z" fill="#1c1003" opacity=".3" />
    <path d="M62 147L24 155M62 147H138M138 147L176 155M62 147L78 136M138 147L122 136" fill="none" stroke="#fff0c6" stroke-width=".8" opacity=".6" />
    <path d="M24 155L62 147H138L176 155V165L138 157H62L24 165Z" fill="url(#brass)" />
    <path d="M24 155L62 147V157L24 165Z" fill="#1c1003" opacity=".22" />
    <path d="M176 155L138 147V157L176 165Z" fill="#1c1003" opacity=".42" />
    <path d="M24 155.6L62 147.6H138L176 155.6" fill="none" stroke="#fff0c6" stroke-width="1.2" />
    <path d="M24 164.4L62 156.4H138L176 164.4" fill="none" stroke="#3b260a" stroke-width="1.2" />

    <path d="M29 164.8L62 156.8M66 152H136M138 156.8L171 164.8" transform="translate(0 -4.5)" fill="none" stroke="#4a2f0a" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="0 6" />
    <path d="M29 164.8L62 156.8M66 152H136M138 156.8L171 164.8" transform="translate(-.500 -5.1)" fill="none" stroke="#fff0c6" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="0 6" />
    <path d="M24 165L62 157H138L176 165L163 178L133 170H67L37 178Z" fill="#2a1b07" />
    ${on(`<path d="M24 165L62 157H138L176 165L163 178L133 170H67L37 178Z" fill="#c98a2e" fill-opacity=".45" />`)}
    <g fill="url(#dark)">${panes.map((pane) => `<path d="${pane.glass}" />`).join('')}</g>
    ${on(`<g>
      ${panes.map((pane) => `<path d="${pane.glass}" fill="url(#glass)" />`).join('')}
      <path d="M82 176L86 290M118 176L114 290M51 294L86 288H114L149 294" fill="none" stroke="#7a4a12" stroke-width="2" opacity=".35" />
      <path d="${panes[0].glass}" fill="#5a2f05" opacity=".26" />
      <path d="${panes[1].glass}" fill="#3d1f02" opacity=".42" />
    </g>`)}
    <path d="M97 262h6v26h-6z" fill="#a8741f" />
    <path d="M89 286Q100 280 111 286L106 296H94Z" fill="url(#brass)" />
    <path d="M73 214L85 190L81 262L76 280Z M41 205L49 188L53 250L47 262Z" fill="#fff" opacity=".13" />
    ${panes.map((pane, i) => `
      <g>
        <path d="${pane.plate}" fill="url(#brass)" fill-rule="evenodd" />
        <path d="${pane.plate}" fill="url(#shade)" fill-rule="evenodd" />
        ${pane.side ? `<path d="${pane.plate}" fill="#1c1003" fill-rule="evenodd" opacity="${i ? 0.4 : 0.2}" />` : ''}
        <path d="${pane.holes}" fill="#1b1206" stroke="#f3d38f" stroke-width=".5" />
        ${on(`<path d="${pane.holes}" fill="#ffd87a" />`)}
        <path d="${pane.cames}" fill="none" stroke="#5c3a0c" stroke-width="${pane.side ? 1.3 : 1.7}" stroke-linejoin="round" />
        <path d="${pane.cames}" fill="none" stroke="#f3d38f" stroke-width=".45" opacity=".7" transform="translate(-.5 -.4)" />
        <path d="${pane.arch}" fill="none" stroke="#5c3a0c" stroke-width="3.2" stroke-linejoin="round" />
        <path d="${pane.arch}" fill="none" stroke="#f3d38f" stroke-width="1" stroke-linejoin="round" />
      </g>
    `).join('')}
    <path d="M37 178L67 170H133L163 178V187L133 182H67L37 187Z" fill="#1c1003" opacity=".42" />
    <path d="M50 288L74 295H126L150 288L149 294L126 302H74L51 294Z" fill="#1c1003" opacity=".32" />
    ${posts.map(([a, b], i) => `
      <g stroke-linecap="round">
        <path d="M${a}L${b}" stroke="#3b260a" stroke-width="6.5" />
        <path d="M${a}L${b}" stroke="${i < 2 ? '#c2913d' : '#94692a'}" stroke-width="4" />
        <path d="M${a[0] - 0.9} ${a[1]}L${b[0] - 0.9} ${b[1]}" stroke="#fff0c6" stroke-width="1" opacity="${i === 3 ? 0.35 : 0.85}" />
        <circle cx="${b[0]}" cy="${b[1]}" r="3.2" fill="#b98c3f" stroke="#3b260a" stroke-width=".8" />
        <circle cx="${b[0] - 1}" cy="${b[1] - 1}" r="1" fill="#fff0c6" />
      </g>
    `).join('')}
    ${on(`<path d="M69.5 174L75.5 298M130.5 174L124.5 298" stroke="#ffd47a" stroke-width="1.2" />`)}

    <path d="${valance}" fill="url(#brass)" stroke="#3b260a" stroke-width=".6" />
    <path d="M37 178L67 170H133L163 178" fill="none" stroke="#3b260a" stroke-width="2" />
    <path d="M43 291L71 300H129L157 291V303L129 314H71L43 303Z" fill="url(#brass)" />
    <path d="M43 291L71 300V314L43 303Z" fill="#1c1003" opacity=".22" />
    <path d="M157 291L129 300V314L157 303Z" fill="#1c1003" opacity=".42" />
    <path d="M43 291.6L71 300.6H129L157 291.6M43 302L71 312.6H129L157 302" fill="none" stroke="#fff0c6" stroke-width="1" />
    ${[51, 74, 100, 126, 149].map((x, i) => `
      <circle cx="${x}" cy="${[299.6, 306.8, 306.8, 306.8, 299.6][i]}" r="1.9" fill="#fff0c6" stroke="#4a3010" />
    `).join('')}
    <path id="base" d="M43 303L71 314H129L157 303C150 322 121 326 115 350H85C79 326 50 322 43 303Z" fill="url(#brass)" />
    <use href="#base" fill="url(#shade)" />
    ${on(`<path d="M43 303L71 314H129L157 303C154 310 146 315 136 320H64C54 315 46 310 43 303Z" fill="#ffcf73" fill-opacity=".22" />`)}
    <g fill="none">
      <path d="M71 314C72 330 88 334 90 350M100 314V350M129 314C128 330 112 334 110 350" stroke="#4a3010" stroke-width="1.6" />
      <path d="M69.8 315C71 330 86.8 335 88.8 349M98.7 315V349" stroke="#fff0c6" stroke-width=".7" opacity=".7" />
    </g>
    <g fill="#1b1206" stroke="#f3d38f" stroke-width=".5">
      <path id="slits" d="M84 320q4 6 1 14q-6-6-1-14ZM116 320q-4 6-1 14q6-6 1-14ZM58 314q8 2 11 10q-9 0-11-10ZM142 314q-8 2-11 10q9 0 11-10Z" />
    </g>
    ${on(`<use href="#slits" fill="#ffc45a" opacity=".85" />`)}

    <g fill="url(#brass)" stroke="#3b260a" stroke-width=".6">
      <rect x="81" y="349" width="38" height="7" rx="3.5" />
      <path d="M91 356h18l-3 6H94z" />
      <ellipse cx="100" cy="371" rx="11" ry="10" />
      <path d="M95 380h10l-2.5 5L100 396l-2.5-11Z" />
    </g>
    <path d="M93 367q3-5 8-5" fill="none" stroke="#fff0c6" stroke-width="1.4" stroke-linecap="round" />
</svg>`;
}
