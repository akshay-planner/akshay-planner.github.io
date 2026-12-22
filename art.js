const icon = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.star}</svg>`;

function flower(color, grown = true, cls = '') {
  if (!grown) return `<svg class="flower ${cls}" viewBox="0 0 40 70" aria-hidden="true"><path d="M20 70V58" stroke="#6f9e72" stroke-width="3" stroke-linecap="round"/><path d="M20 60q-9-1-10-8 9 0 10 8q1-8 10-8-1 7-10 8" fill="#7fb083"/></svg>`;
  const petals = [0, 72, 144, 216, 288].map(a => `<circle cx="20" cy="10.5" r="7.6" transform="rotate(${a} 20 20)"/>`).join('');
  return `<svg class="flower ${cls}" viewBox="0 0 40 70" aria-hidden="true"><path d="M20 24V70" stroke="#5f9466" stroke-width="3" stroke-linecap="round"/><path d="M20 56q-12 0-14-9 12 0 14 9M20 50q12 0 14-9-12 0-14 9" fill="#6fa574"/><g fill="${color}">${petals}</g><circle cx="20" cy="20" r="5.4" fill="#f7cf62"/></svg>`;
}
const blossom = color => `<svg class="blossom" viewBox="0 0 40 40" aria-hidden="true"><g fill="${color}">${[0, 72, 144, 216, 288].map(a => `<circle cx="20" cy="10" r="7.8" transform="rotate(${a} 20 20)"/>`).join('')}</g><circle cx="20" cy="20" r="5.5" fill="#f7cf62"/></svg>`;

function ring(pct, color) {
  return `<svg class="ring" viewBox="0 0 90 90" role="img" aria-label="${pct}% done"><circle cx="45" cy="45" r="38" fill="none" stroke="#e8ebe8" stroke-width="7"/>${pct ? `<circle cx="45" cy="45" r="38" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 45 45)"/>` : ''}<text x="45" y="51.5" text-anchor="middle">${pct}%</text></svg>`;
}

// The hero landscape, coloured by time of day.
const SKY = {
  morning: { sky: ['#bfdcee', '#fbe9d3'], hills: ['#c3d9c6', '#a5c9a3', '#86b585'], orb: '#ffdc82', oy: 175, win: '#dcecf2', path: '#efe5cc' },
  day: { sky: ['#a9d5f0', '#e6f3f3'], hills: ['#bcdcbc', '#98c795', '#79b178'], orb: '#ffd766', oy: 105, win: '#dcecf2', path: '#f1e8d0' },
  evening: { sky: ['#5a4a7d', '#f0a981'], hills: ['#87698c', '#64617f', '#46586a'], orb: '#ffc37d', oy: 235, win: '#ffd98a', path: '#97879a' },
  night: { sky: ['#17214a', '#35427f'], hills: ['#3a4a84', '#28506a', '#1d3f50'], orb: '#fdf0c9', oy: 110, win: '#ffd98a', path: '#4c6d82' }
};
function hero(phase) {
  const s = SKY[phase], dark = phase === 'night' || phase === 'evening';
  const stars = phase === 'night' ? [[24, 50], [30, 170], [260, 22], [470, 20], [620, 175], [740, 40], [690, 215], [770, 170], [840, 40], [1010, 60], [1090, 190], [1150, 90], [600, 200], [330, 210]]
    .map(([x, y], i) => `<circle class="tw" style="animation-delay:${i % 5}s" cx="${x}" cy="${y}" r="${i % 3 ? 2 : 3}" fill="#fff"/>`).join('') : '';
  const cloud = (x, y, k, c) => `<g class="${c}"><path transform="translate(${x} ${y}) scale(${k})" d="M10 40a18 18 0 0 1 8-34 28 28 0 0 1 52-2 22 22 0 0 1 20 36z" fill="#fff" opacity="${dark ? .2 : .75}"/></g>`;
  const tree = (x, y, k, c) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0V-34" stroke="${dark ? '#40384f' : '#8d6f56'}" stroke-width="6"/><circle cy="-50" r="26" fill="${c}"/><circle cx="-16" cy="-38" r="16" fill="${c}"/><circle cx="17" cy="-38" r="17" fill="${c}"/></g>`;
  const cyp = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 0C-16-10-12-56 0-76 12-56 16-10 0 0" fill="${dark ? '#1c3a4a' : '#5f9268'}"/>`;
  return `<svg class="scene" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${s.sky[0]}"/><stop offset=".85" stop-color="${s.sky[1]}"/></linearGradient><radialGradient id="glow"><stop stop-color="${s.orb}" stop-opacity=".55"/><stop offset="1" stop-color="${s.orb}" stop-opacity="0"/></radialGradient></defs>
<rect width="1200" height="520" fill="url(#sky)"/>${stars}
<circle cx="880" cy="${s.oy}" r="125" fill="url(#glow)"/><circle cx="880" cy="${s.oy}" r="42" fill="${s.orb}"/>
${phase === 'night' ? `<g fill="#ecdcae"><circle cx="866" cy="${s.oy - 10}" r="7"/><circle cx="894" cy="${s.oy + 12}" r="9"/><circle cx="890" cy="${s.oy - 19}" r="4"/></g>` : ''}
${cloud(1090, 60, .8, 'drift')}${cloud(715, 60, .75, 'drift slow')}
<g class="float"><g transform="translate(1045 150)"><path d="M0-52c34 0 50 26 44 50-5 20-24 32-32 48h-24c-8-16-27-28-32-48-6-24 10-50 44-50" fill="#e59a94"/><path d="M0-52c14 0 22 24 20 50-2 20-10 32-13 48h-14c-3-16-11-28-13-48-2-26 6-50 20-50" fill="#f8e4d4"/><path d="M-9 48l3 14M9 48l-3 14" stroke="#7d5f4d" stroke-width="2"/><rect x="-9" y="61" width="18" height="13" rx="3" fill="#a87b58"/></g></g>
<path d="M0 300q190-60 400-15t420-15 380 10v240H0z" fill="${s.hills[0]}"/>
${cyp(480, 352, .75)}${cyp(506, 354, .55)}
<path d="M0 372q240-65 520-22t680-25v195H0z" fill="${s.hills[1]}"/>
<path d="M736 358c14 26-24 44-70 70s-90 60-96 92h120c0-34 40-66 62-94s26-50 6-68z" fill="${s.path}"/>
${tree(850, 350, 1, dark ? '#a4708f' : '#f0b3bd')}${tree(1030, 352, .8, dark ? '#2f5a63' : '#7db07e')}${cyp(1100, 368, 1)}${cyp(1128, 370, .75)}
<g transform="translate(700 288)"><path d="M58-34h13v28H58z" fill="#97594b"/><g class="smoke" fill="#fff" opacity=".45"><circle cx="65" cy="-46" r="6"/><circle cx="71" cy="-62" r="8"/></g><path d="M4 18h84v56H4z" fill="${dark ? '#dccfc3' : '#fbf3e6'}"/><path d="M-8 22 46-22l54 44z" fill="#bb6654"/><path d="M38 44a9 9 0 0 1 18 0v30H38z" fill="#7a5644"/><rect x="13" y="34" width="16" height="17" rx="2" fill="${s.win}"/><rect x="65" y="34" width="16" height="17" rx="2" fill="${s.win}"/></g>
<path d="M0 470q300-34 620-8t580-14v72H0z" fill="${s.hills[2]}"/></svg>`;
}

// The seasons path on a goal card. Progress is measured along the real curve.
const ROAD = 'M32 112C90 120 130 82 190 90S285 122 345 114 440 70 500 78 580 100 618 80 655 62 674 60';
const roadEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
roadEl.setAttribute('d', ROAD);
const roadLen = roadEl.getTotalLength();
const at = f => roadEl.getPointAtLength(roadLen * f);
function road(pct, color, qDone, uid) {
  const q = [.25, .5, .75].map((f, i) => {
    const p = at(f);
    return `<g transform="translate(${p.x} ${p.y})">${qDone[i] ? `<path d="M0 0V-18" stroke="#5f9466" stroke-width="2.5"/><g transform="translate(-12 -38) scale(.6)"><g fill="${color}">${[0, 72, 144, 216, 288].map(a => `<circle cx="20" cy="10" r="7.8" transform="rotate(${a} 20 20)"/>`).join('')}</g><circle cx="20" cy="20" r="5.5" fill="#f7cf62"/></g>` : '<path d="M0 0V-14" stroke="#6d8a6c" stroke-width="2"/>'}<text y="18" text-anchor="middle">Q${i + 1}</text></g>`;
  }).join('');
  const me = at(pct / 100);
  return `<svg class="road" viewBox="0 0 706 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="s${uid}"><stop stop-color="#dfeaf5"/><stop offset=".27" stop-color="#e8e6f1"/><stop offset=".4" stop-color="#fae5ea"/><stop offset=".62" stop-color="#fdf1c6"/><stop offset=".85" stop-color="#f7dfca"/></linearGradient><linearGradient id="g${uid}"><stop stop-color="#e3ece8"/><stop offset=".35" stop-color="#b9d8ae"/><stop offset=".62" stop-color="#a6cb94"/><stop offset=".88" stop-color="#ddbd86"/></linearGradient></defs>
<rect width="706" height="150" fill="url(#s${uid})"/><g class="season"><text x="88" y="21">WINTER</text><text x="254" y="21">SPRING</text><text x="421" y="21">SUMMER</text><text x="588" y="21">AUTUMN</text></g>
<g fill="#fff"><circle cx="50" cy="50" r="2"/><circle cx="100" cy="38" r="2"/><circle cx="150" cy="56" r="2"/><circle cx="72" cy="74" r="2"/></g>
<circle cx="445" cy="44" r="22" fill="#fbdc78" opacity=".4"/><circle cx="445" cy="44" r="13" fill="#f8cb55"/>
<path d="M0 104q150-30 330-20t376-14v80H0z" fill="url(#g${uid})" opacity=".75"/><path d="M0 128q200-22 400-6t306-12v40H0z" fill="url(#g${uid})"/>
<path d="M118 88V60m0 14-9-9m9 3 8-9" stroke="#85796f" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M285 84V62" stroke="#8d6f56" stroke-width="3"/><circle cx="285" cy="54" r="13" fill="#f3bcc6"/><path d="M470 76V56" stroke="#8d6f56" stroke-width="3"/><circle cx="470" cy="50" r="14" fill="#7fb67d"/><path d="M588 82V62" stroke="#8d6f56" stroke-width="3"/><circle cx="588" cy="55" r="13" fill="#e39a55"/>
<path d="${ROAD}" fill="none" stroke="#fffbea" stroke-width="6" stroke-linecap="round"/>${pct ? `<path d="${ROAD}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${roadLen * pct / 100} ${roadLen}"/>` : ''}
${q}<text x="32" y="134" text-anchor="middle">Jan</text><text x="674" y="80" text-anchor="middle">Dec</text>
<circle cx="${me.x}" cy="${me.y}" r="6.5" fill="${color}" stroke="#fff" stroke-width="2.5"/></svg>`;
}

function glass(f) {
  const y = 128 - 108 * Math.min(1, f);
  return `<svg class="glass" viewBox="0 0 90 140" aria-hidden="true"><defs><clipPath id="gl"><path d="M9 9h72l-9 116a7 7 0 0 1-7 6H25a7 7 0 0 1-7-6z"/></clipPath></defs><rect width="90" height="140" fill="#fff" opacity=".55" clip-path="url(#gl)"/>${f > 0 ? `<g clip-path="url(#gl)"><path d="M0 ${y}q22-6 45 0t45 0V140H0z" fill="#74b3e2"/><path d="M0 ${y}q22 6 45 0t45 0v9H0z" fill="#a3d0f0"/></g>` : ''}<path d="M6 6h78l-9 119a10 10 0 0 1-10 9H25a10 10 0 0 1-10-9z" fill="none" stroke="#8aa9c2" stroke-width="3.5" stroke-linejoin="round"/><path d="M20 24l6 84" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/></svg>`;
}
const MOUTH = ['M9 17q3-4 6 0', 'M9 16.4q3-2 6 0', 'M9 15.6h6', 'M9 14.6q3 3 6 0', 'M8 14q4 6 8 0z'];
const face = i => `<svg class="face" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="${['#e6b0b4', '#efc9b4', '#f3dfa6', '#cfe0b1', '#a9d0a6'][i]}"/><circle cx="8.6" cy="9.8" r="1.25" fill="#3d3a36"/><circle cx="15.4" cy="9.8" r="1.25" fill="#3d3a36"/><path d="${MOUTH[i]}" fill="${i === 4 ? '#3d3a36' : 'none'}" stroke="#3d3a36" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
