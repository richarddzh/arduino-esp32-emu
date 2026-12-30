import { rails, terminalBanks } from '../public/circuit.js';

const pitch = 22;
const xAt = (i) => 48 + i * pitch;

export function breadboard(el, hole) {
  function mark(text, x, y, cls = '') {
    const label = document.createElement('span');
    label.className = `mark ${cls}`;
    label.textContent = text;
    label.style.left = `${x}px`;
    label.style.top = `${y}px`;
    el.append(label);
  }
  for (let i = 0; i < 30; i++) {
    for (const y of [84, 350]) mark(i + 1, xAt(i), y, (i + 1) % 5 === 0 ? 'major' : '');
  }
  terminalBanks.forEach((bank, b) => {
    [...bank].forEach((row, j) => {
      const y = 108 + 132 * b + pitch * j;
      for (const x of [20, 714]) mark(row, x, y, 'major');
      for (let i = 0; i < 30; i++) hole(row + (i + 1), xAt(i), y);
    });
  });
  rails.forEach((rail, index) => {
    const y = [27, 49, 385, 407][index],
      positive = rail.endsWith('+');
    const color = positive ? 'positive' : 'negative';
    for (const x of [20, 714]) mark(positive ? '+' : '−', x, y, color);
    mark('', 367, y + (positive ? -13 : 13), `stripe ${color}`);
    for (let i = 0; i < 25; i++) hole(rail + (i + 1), xAt(i + Math.floor(i / 5)) + 11, y);
  });
}

function hole(x, y) {
  return `<circle cx="${x}" cy="${y}" r="6" fill="#edf2fa" stroke="#d6be84" stroke-width="3"/>`;
}
function chip(x, y, n) {
  return `<g transform="translate(${x} ${y})">
    ${Array.from({ length: n }, (_, i) => `<path d="M${5 + i * 8} -6v8m0 23v8" stroke="#d1d4cf" stroke-width="4"/>`).join('')}
    <rect width="${n * 8 + 2}" height="27" rx="2" fill="#17212a" stroke="#455057"/>
    <circle cx="5" cy="21" r="2" fill="#828788"/></g>`;
}
function screw(x, y) {
  return `<circle cx="${x}" cy="${y}" r="10" fill="url(#metal)" stroke="#174268" stroke-width="2"/>
  <path d="M${x - 6} ${y + 5}l12 -10" stroke="#54585a" stroke-width="3"/>`;
}
function parts(model) {
  switch (model) {
    case 'rtc':
      return `<circle cx="101" cy="83" r="49" fill="#142131" stroke="#bbc3c7" stroke-width="3"/>
      <circle cx="101" cy="83" r="43" fill="url(#metal)" stroke="#737c84" stroke-width="2"/>
      <text x="80" y="98" fill="#555d66">CR2032</text><text x="94" y="78" font-size="24" fill="#555d66">+</text>
      <path d="M143 68h-22v28h22" stroke="#a4adb5" stroke-width="6" fill="none"/>
      ${chip(6, 22, 8)}${chip(9, 110, 4)}`;
    case 'mic':
      return `<rect x="14" y="26" width="35" height="43" rx="3" fill="#2588df" stroke="#82c7fe"/>
        ${screw(31, 45)}${chip(11, 86, 4)}
        <circle cx="112" cy="70" r="40" stroke="#aeb7be" stroke-width="2" fill="url(#metal)"/>
        <circle cx="112" cy="70" r="32" fill="#20262b"/>
        ${Array.from({ length: 7 }, (_, i) => `<circle cx="${112 + (i ? 17 * Math.cos((i * Math.PI) / 3) : 0)}" cy="${70 + (i ? 17 * Math.sin((i * Math.PI) / 3) : 0)}" r="4.5" fill="#05090d" stroke="#3f4449"/>`).join('')}`;
    case 'logic':
      return chip(14, 38, 7);
    default:
      return '';
  }
}

// Only trusted, built-in geometry goes in SVG. Imported names use textContent.
export function componentArt(model, w, h) {
  let artwork;
  if (model === 'mx') {
    artwork = `${[18, w - 18].flatMap((x) => [20, h - 19].map((y) => `<circle cx="${x}" cy="${y}" r="12" fill="#f4f7fb" stroke="url(#metal)" stroke-width="3"/>`)).join('')}
      <rect x="40" y="10" width="${w - 80}" height="23" fill="#090b0d" rx="4"/>`;
  } else if (model === 'pushbutton') {
    artwork = `${[27.5, 172.5].map((y) => `<circle cx="${w - 29}" cy="${y}" r="15" fill="#f1f4f9" stroke="#bba269" stroke-width="5"/>`).join('')}
      <path d="M15 54H166M15 138H166" stroke="url(#metal)" stroke-width="15"/>
      <rect x="26" y="31" width="128" height="128" rx="7" fill="#14191e" stroke="#edeff0" stroke-width="3"/>
      <rect x="32" y="37" width="116" height="116" rx="5" fill="#5e292b"/>
      ${[41, 139].flatMap((x) => [46, 143].map((y) => `<circle cx="${x}" cy="${y}" r="6" fill="#111215"/>`)).join('')}
      <text x="28" y="184" font-family="monospace" font-size="16" font-weight="bold" fill="white">BUTTON SWITCH</text>
      <rect x="${w - 30}" y="52" width="25" height="96" fill="#07090b" stroke="#e9e9ea" stroke-width="2"/>
      ${[68, 100, 132].map((y) => `<path d="M${w - 17} ${y}h47" stroke="url(#metal)" stroke-width="6"/>`).join('')}`;
  } else if (model === 'stick') {
    artwork = `${[28, 229].flatMap((x) => [28, 202].map((y) => `<circle cx="${x}" cy="${y}" r="16" fill="#ebeff4" stroke="url(#metal)" stroke-width="6"/>`)).join('')}
      <path d="M32 86H198L219 107H${w - 30}M47 141H220L248 169H${w - 30}" fill="none" stroke="#374048" stroke-width="3"/>
      <rect x="22" y="67" width="56" height="78" rx="6" fill="#a8c5b6"/>
      <rect x="36" y="52" width="172" height="122" rx="13" fill="url(#metal)"/>
      <circle cx="129" cy="105" r="95" fill="#0b0f13" stroke="#343b42" stroke-width="5"/>
      <path d="M97 213h20m-13-7-7 7 7 7m38-7h20m-7-7 7 7-7 7M230 107V77m-6 7 6-7 6 7m-6 39v30m-6-7 6 7 6-7" fill="none" stroke="#fff" stroke-width="3"/>
      <g fill="white" font-family="monospace" font-size="14"><text x="125" y="218">X</text><text x="225" y="120">Y</text><text x="${w - 53}" y="22">PWR</text></g>
      <rect x="${w - 25}" y="56" width="22" height="130" fill="#080a0f" stroke="#bfc2c8" stroke-width="2"/>
      ${Array.from({ length: 5 }, (_, i) => `<path d="M${w - 15} ${68 + i * 26}h36" stroke="url(#metal)" stroke-width="5"/>`).join('')}`;
  } else if (model === 'led') {
    artwork = `<path d="M${w / 2 - 18} 58V${h - 10}M${w / 2 + 18} 58V${h - 20}" stroke="#555f69" stroke-width="6"/>
    <path d="M${w / 2 - 18} 58V${h - 10}M${w / 2 + 18} 58V${h - 20}" stroke="#e4e8ee" stroke-width="3"/>
    <rect x="${w / 2 - 34}" y="56" width="68" height="10" fill="#b5142d" rx="4"/>`;
  } else if (model === 'key' || model === 'button') {
    const key = model === 'key';
    artwork = `<path d="M${w - 119} 26h48M${w - 119} 76h48" stroke="#c4cbd1" stroke-width="8"/>
      <rect x="${w - 101}" y="3" width="98" height="96" rx="10" fill="${key ? '#b5bfc8' : 'url(#metal)'}" stroke="#49545f" stroke-width="4"/>
      <rect x="${w - 90}" y="13" width="76" height="76" rx="9" fill="${key ? '#363f49' : '#262b30'}"/>
      ${[w - 92, w - 12].flatMap((x) => [13, 88].map((y) => `<circle cx="${x}" cy="${y}" r="4" fill="#3b4550"/>`)).join('')}`;
  } else if (model === 'dfplayer') {
    artwork = `<g transform="translate(${w / 2 - 65} 0)" fill="white" text-anchor="middle">
      <path d="M44 0a21 18 0 0 0 42 0" fill="#edf2fa"/>
      ${[8, 22, 36, 94, 108, 122].map((x) => `<rect x="${x - 4}" y="20" width="8" height="20" fill="url(#metal)"/><rect x="${x - 4}" y="24" width="8" height="12" fill="#987147"/>`).join('')}
      <text x="65" y="69" font-size="18" font-weight="600">DFPlayer Mini</text>
      <path d="M9 86H121V302H9Z" fill="#202329" stroke="#999"/>
      <path d="M2 96H128V270H118V291H12V270H2Z" fill="url(#metal)" stroke="#666"/>
      <path d="M15 117V163M115 117V163M18 275H112" stroke="#42454a" stroke-width="5"/>
      <text x="65" y="325" font-size="15" letter-spacing="2">DFR0299</text></g>`;
  } else if (model === 'amp') {
    artwork = `<g transform="translate(${w / 2 - 127} 0)" fill="white" font-family="monospace">
        ${[32, 222].map((x) => `<circle cx="${x}" cy="31" r="22" fill="#f2f5fa" stroke="#bc955b" stroke-width="4"/>`).join('')}
        <path d="M74 0v101h106V0M74 16h106" stroke="white" stroke-width="3" fill="none"/>
        <text x="47" y="86" font-size="25">⊖</text><text x="186" y="86" font-size="25">⊕</text>
        <path d="M17 201h58l38-38v-28m13 73v-48l29-29h73M80 236v-31l37-37" stroke="#371738" stroke-width="4" fill="none"/>
        ${[11, 67, 142, 198].map((x, i) => `<rect x="${x}" y="109" width="44" height="19" fill="url(#metal)"/><rect x="${x + 10}" y="109" width="24" height="19" fill="${i === 0 || i === 3 ? '#c6a779' : '#36383d'}"/>`).join('')}
        <rect x="117" y="150" width="23" height="23" stroke="#ccc" fill="#171c26"/>
        <text x="28" y="156" font-size="17">MAX</text><text x="12" y="177" font-size="17">98357A</text><text x="9" y="198" font-size="16">I2S Amp</text>
        ${[173, 203].map((x) => `<rect x="${x}" y="140" width="19" height="41" fill="url(#metal)"/><rect x="${x}" y="150" width="19" height="21" fill="#c2a26b"/>`).join('')}
        <rect x="173" y="186" width="48" height="18" fill="#1f1e25" stroke="#ddd"/><text x="185" y="199" font-size="12">501</text>
      </g>`;
  } else if (model === 'resistor1k') {
    artwork = `<path d="M10 24H${w - 10}" stroke="#606d79" stroke-width="5"/>
      <g transform="translate(${w / 2 - 60} 0)">
        <path d="M0 16Q0 4 12 4H27L35 8H85L93 4H108Q120 4 120 16V32Q120 44 108 44H93L85 40H35L27 44H12Q0 44 0 32Z" fill="#ebcf9b" stroke="#82684a" stroke-width="2"/>
        ${['#753f23', '#151515', '#c72226', '#bb8d2f'].map((c, i) => `<rect x="${[15, 36, 56, 96][i]}" y="${i === 1 || i === 2 ? 8 : 4}" width="10" height="${i === 1 || i === 2 ? 32 : 40}" fill="${c}"/>`).join('')}
        <path d="M6 15H114" opacity=".33" stroke="white" stroke-width="3"/>
      </g>`;
  } else if (model === 'supply5v') {
    artwork = `<rect x="10" y="10" width="92" height="84" rx="6" fill="#18212b" stroke="#637284"/>
      <text x="56" y="36" text-anchor="middle" fill="#c1cfde" font-size="15">DC OUT</text>
      <text x="56" y="73" text-anchor="middle" fill="#93ffce" font-size="31" font-weight="bold">5 V</text>
      ${[28, 76].map((y, i) => `<circle cx="${w - 14}" cy="${y}" r="12" fill="${i ? '#10161c' : '#db344a'}" stroke="#e1e5ea"/>`).join('')}`;
  } else if (model === 'speaker') {
    artwork = `<rect x="${w - 148}" y="9" width="138" height="121" rx="15" fill="#181d25" stroke="#4f5461" stroke-width="2"/>
      ${[55, 48, 37, 20].map((r, i) => `<circle cx="${w - 79}" cy="70" r="${r}" stroke="#60636c" stroke-width="2" fill="${['#414853', '#22252d', '#383d45', '#151b22'][i]}"/>`).join('')}`;
  } else if (model === 'ds3231') {
    artwork = `<g transform="translate(${w / 2 - 126} 0)" fill="white" font-family="monospace">
      <g stroke="#0b365a" stroke-width="4" fill="none">
        <path d="M60 17v52l33 29v171l-48 48v67M103 17v56l19 22v173l-40 48v70M148 17v51l26 32v187l-10 23v72M190 17v69l29 28v163l-16 19v87"/>
      </g>
      ${hole(16, 42)}${hole(16, 298)}${hole(236, 298)}
      <rect x="36" y="4" width="180" height="27" fill="none" stroke="white" stroke-width="2"/>
      <g class="chip-face">
        <rect x="46" y="100" width="64" height="23" fill="#1a2637" stroke="#ebe3ce" stroke-width="2"/>
        <rect x="57" y="104" width="41" height="15" fill="#cf7043"/>
        <g transform="translate(33 251) rotate(-90) scale(1.64 3)">${chip(0, 0, 8)}</g>
        <text transform="translate(70 223) rotate(-90)" fill="#c6c7ba" font-size="15">DS3231</text>
        <text transform="translate(154 229) rotate(-90)" font-size="16">DS3231</text>
        <g transform="translate(180 254) rotate(-90) scale(1.5 1.7)">${chip(0, 0, 4)}</g>
        <text x="165" y="182" font-size="13">24C32</text>
        ${[0, 1, 2].map((i) => `<rect x="189" y="${86 + i * 29}" width="31" height="12" fill="url(#metal)"/><text x="223" y="${97 + i * 29}">A${2 - i}</text>`).join('')}
        ${Array.from({ length: 7 }, (_, i) => `<rect x="${32 + i * 28}" y="273" width="18" height="30" fill="url(#metal)"/><rect x="${32 + i * 28}" y="279" width="18" height="18" fill="${i === 0 ? '#ffe4bf' : i < 4 ? '#b1975c' : '#25323c'}"/>`).join('')}
      </g>
      <g class="battery-face">
        <circle cx="126" cy="195" r="110" fill="#171e2a" stroke="#cfd7e0" stroke-width="3"/>
        <circle cx="126" cy="195" r="99" fill="url(#metal)" stroke="#686f76" stroke-width="4"/>
        <circle cx="126" cy="195" r="87" fill="none" stroke="#949ea9" stroke-width="2"/>
        <text x="110" y="188" font-size="50" fill="#555f6b">+</text>
        <text x="80" y="226" font-size="23" fill="#515a67">CR2032</text>
        <path d="M97 89h58v27H97zM95 277h62v38H95z" fill="#242a30" stroke="#393d43" stroke-width="3"/>
        <rect x="102" y="284" width="47" height="21" fill="url(#metal)"/>
      </g>
      <rect x="11" y="370" width="230" height="27" fill="#111b2c"/>
      ${Array.from({ length: 6 }, (_, i) => `<path d="M${31 + i * 38} 393v31" stroke="url(#metal)" stroke-width="6"/>`).join('')}
    </g>`;
  } else if (model === 'st7789') {
    artwork = `${[19, w - 19].flatMap((x) => [19, h - 19].map((y) => `<circle cx="${x}" cy="${y}" r="10" fill="#eef3fa" stroke="url(#metal)" stroke-width="4"/>`)).join('')}<g transform="translate(0 ${h - 562})">
      <rect x="${w / 2 - 166}" y="80" width="332" height="438" rx="3" fill="#0c0e13" stroke="url(#metal)" stroke-width="4"/>
      <rect x="${w / 2 - 158}" y="86" width="316" height="412" fill="#020306" stroke="#252932" stroke-width="2"/>
      <path d="M${w / 2 - 70} 518h140v10h-140z" fill="#96622d"/>
      <path d="M${w / 2 - 50} 523h100" stroke="#ce9655" stroke-width="5" stroke-dasharray="2 2"/>
      <text x="${w / 2}" y="550" text-anchor="middle" fill="#c7e8ff" font-size="13" font-family="monospace">GMT024 · SPI · 240 × 320</text></g>`;
  } else if (model === 'tft') {
    artwork = `<rect x="5" y="10" width="267" height="215" rx="4" fill="#151f28" stroke="url(#metal)" stroke-width="6"/>
      <rect x="253" y="26" width="9" height="185" fill="#0b579b"/>
      <path d="M262 66h20v107h-20" fill="#bb772b"/>
      <path d="M262 74l15 15v70l-15 5m0-80 9 9v59l-9 7" fill="none" stroke="#e6b967" stroke-width="2"/>
      ${[21, 69, 117, 165, 213].map((y, i) => `<circle cx="298" cy="${y}" r="12" stroke="${i === 0 || i === 4 ? 'url(#metal)' : '#273447'}" stroke-width="4" fill="#edf2f8"/>`).join('')}`;
  } else if (model === 'sd') {
    artwork = `<rect x="2" y="22" width="138" height="146" rx="5" fill="#202830"/>
      <path d="M-2 25H135V60H126V130H135V165H-2Z" stroke="#818a98" stroke-width="2" fill="url(#metal)"/>
      <path d="M12 39h80v10H12zm0 102h80v10H12z" fill="#57626a"/>
      <path d="M85 80H45V70L25 85L45 100V90H85Z" fill="#828990"/>
      <text x="22" y="122" fill="#4b535e" font-size="15">microSD</text>
      ${chip(146, 82, 4)}
      ${Array.from({ length: 6 }, (_, i) => `<rect x="${w - 94}" y="${25 + i * 26}" width="10" height="10" fill="#b69146" stroke="#101d30" stroke-width="4"/>`).join('')}`;
  } else if (model === 'pcf') {
    artwork = `${hole(17, 18)}${hole(17, h - 18)}${chip(12, 92, 4)}
      <circle cx="132" cy="102" r="73" fill="#222" stroke="#c8cacc" stroke-width="3"/>
      <circle cx="132" cy="102" r="63" fill="url(#metal)" stroke="#898e93" stroke-width="3"/>
      <path d="M112 15h40v30h-40zM112 157h40v30h-40z" fill="#b7bec3" stroke="#6d7e83"/>
      <text x="124" y="104" fill="#454a51" font-size="26">+</text>
      <text x="103" y="126" fill="#454a51" font-size="14">CR1220</text>`;
  } else if (model === 'inmpV829') {
    artwork = `<g transform="translate(${w / 2} 116)">
      <path d="M-21 -114Q0 -90 21 -114A116 116 0 0 1 21 114Q0 90 -21 114A116 116 0 0 1 -21 -114" fill="#24242b"/>
      <path d="M-28 -103A107 107 0 0 0 -28 103M28 -103A107 107 0 0 1 28 103" fill="none" stroke="#e6cc99" stroke-width="11" stroke-linecap="round"/>
      <path d="M-66 -28h88l38 18M-52 12h-21V-22" stroke="#514c52" stroke-width="2" fill="none"/>
      <circle r="11" stroke="#d2b77c" stroke-width="4" fill="#100e11"/>
      <rect x="-59" y="-7" width="29" height="14" fill="#fff" rx="7"/>
      <path d="M-50-12a12 12 0 0 0 0 24M-62 0h-6m0-6v12" stroke="white" stroke-width="3" fill="none"/>
      <text x="20" y="6" fill="white" font-family="monospace" font-size="18" font-weight="bold">V829</text>
    </g>`;
  } else if (model === 'inmp') {
    artwork = `<path d="M2 90A${w / 2} 108 0 0 1 ${w - 2} 90Q${w - 28} 108 ${w - 2} 126A${w / 2} 108 0 0 1 2 126Q28 108 2 90" fill="#15161a"/>
      <path d="M14 84A${w / 2 - 11} 99 0 0 1 ${w - 14} 84M14 132A${w / 2 - 11} 99 0 0 0 ${w - 14} 132" stroke="#dec88d" stroke-width="11" stroke-linecap="round" fill="none"/>
      <g transform="translate(${w / 2} 108)">
        <path d="M-8-78H24L34-68V-56M-8-69H17L27-60V-54M-21 9V48" fill="none" stroke="#494849" stroke-width="2"/>
        <circle r="12" fill="#141820" stroke="#a79261" stroke-width="3"/>
        <circle r="8" fill="#e9eef5" stroke="#dfcd9a" stroke-width="3"/>
        <rect x="-7" y="-54" width="14" height="28" fill="white" rx="7"/>
        <path d="M-12-45a12 12 0 0 1 24 0M0-57v-6m-6 0h12" stroke="white" stroke-width="3" stroke-linecap="round" fill="none"/>
      </g>`;
  } else if (model === 'oled' || model === 'oledSlot') {
    const slot = model === 'oledSlot',
      edge = slot ? 34.5 : 23.5,
      dy = slot ? 22.5 : 27.5,
      diameter = slot ? 31 : 20;
    artwork = `${[edge, w - edge].flatMap((x) => [dy, h - dy].map((y) => `<rect x="${x - diameter / 2}" y="${y - 10}" width="${diameter}" height="20" rx="10" fill="#edf1f6" stroke="url(#metal)" stroke-width="5"/>`)).join('')}
      <rect x="${w / 2 - 87}" y="4" width="174" height="26" stroke="#e8edf1" stroke-width="2" fill="none"/>
      <rect x="6" y="52" width="${w - 12}" height="${h - 98}" rx="3" fill="#101721" stroke="#e5f0f8" stroke-width="2"/>
      <rect x="10" y="55" width="${w - 20}" height="133" rx="2" fill="#030508" stroke="#525964" stroke-width="3"/>
      <path d="M${w / 2 - 46} 200h92v${h - 200}h-92z" fill="#b97936"/>
      <rect x="${w / 2 - 38}" y="192" width="76" height="${h - 198}" rx="3" fill="#141924"/>
      <rect x="${w / 2 - 69}" y="191" width="138" height="24" rx="2" fill="#171e28" stroke="#242e3d"/>`;
  } else {
    artwork = `${hole(w - 12, 12)}${hole(w - 12, h - 12)}
      <g transform="translate(${w - 158} 0)" font-family="monospace" font-size="12" fill="white">${parts(model)}</g>`;
  }
  return `<svg width="${w}" height="${h}" overflow="visible" aria-hidden="true">${artwork}</svg>`;
}
