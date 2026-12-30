const metal = `<defs><linearGradient id="metal" x2="1" y2="0.4"><stop stop-color="#9b9f9e"/><stop offset=".48" stop-color="#f4f6f8"/><stop offset="1" stop-color="#aaafae"/></linearGradient></defs>`;

function wifiHardware() {
  return `
    <path d="M100 315H143M383 181v75" stroke="#13212d" stroke-width="16"/>
    <rect x="5" y="149" width="126" height="95" rx="3" fill="#202125"/>
    <path d="M12 160h22v13H12v15h22v13H12v15h22v15H12" fill="none" stroke="#45454a" stroke-width="4"/>
    <rect x="40" y="151" width="89" height="90" rx="4" fill="url(#metal)"/>
    <text x="48" y="190" fill="#424b54" font-size="13">ESP32-S3</text>
    <text x="48" y="209" fill="#424b54" font-size="11">MINI-1-N8</text>
    <rect x="276" y="86" width="66" height="57" rx="5" fill="#202736" stroke="#c4c6c9" stroke-width="9" stroke-dasharray="3 2"/>
    <text x="287" y="118" fill="#bcb8a9" font-size="14">RA4M1</text>
    <text x="183" y="113" font-weight="bold" font-size="17">UNO R4</text>
    <text x="183" y="135" font-size="18">WiFi</text>
    <path d="M158 117h12m-12 14h12" stroke="#ffce83" stroke-width="6"/>
    <text x="139" y="120">TX</text><text x="139" y="134">RX</text><text x="139" y="93">L</text>
    ${[
      [90, 70, 'ESP'],
      [374, 127, 'ICSP'],
    ]
      .map(
        ([x, y, label]) => `<g transform="translate(${x} ${y})">
      <text y="-4">${label}</text><rect width="37" height="24" fill="#101822"/>
      ${Array.from({ length: 6 }, (_, i) => `<rect x="${4 + (i % 3) * 12}" y="${4 + Math.floor(i / 3) * 12}" width="5" height="5" fill="url(#metal)"/>`).join('')}</g>`,
      )
      .join('')}
    <text x="348" y="169">Qwiic</text>
    <rect x="397" y="174" width="22" height="80" rx="3" fill="#eee2bf"/>
    <rect x="139" y="169" width="39" height="33" fill="#252f39" stroke="#c4c6c9" stroke-dasharray="3 2" stroke-width="4"/>
    <rect x="149" y="220" width="30" height="24" rx="3" fill="url(#metal)"/>
    <rect x="186" y="154" width="154" height="101" rx="5" fill="#0b2642" stroke="#315776" stroke-width="2"/>
    <g class="onboard">${Array.from({ length: 96 }, (_, i) => {
      const x = 197 + (i % 12) * 12,
        y = 163 + Math.floor(i / 12) * 12;
      return `<rect x="${x - 4.5}" y="${y - 2.5}" width="9" height="5" rx="1" transform="rotate(-45 ${x} ${y})"/>`;
    }).join('')}</g>`;
}
function r4Art(wifi) {
  return `<svg width="420" height="328" overflow="visible" fill="#f4f8ff" font-family="monospace" font-size="11">
    ${metal}
    <path d="M6 0H398L405 7V78L420 94V295L405 310V321L398 328H6Q0 328 0 322V6Q0 0 6 0" fill="#063558" stroke="#152c44" stroke-width="2"/>
    <g fill="none" stroke="#ccdeed" stroke-width="1.4" opacity="${wifi ? 0.13 : 0.86}">
    ${Array.from({ length: 8 }, (_, i) => `<path d="M${12 + i * 19} 2V326"/>`).join('')}
    ${Array.from({ length: 16 }, (_, i) => `<path d="M2 ${13 + i * 20}H${155 - (i % 3) * 8}"/>`).join('')}
    </g>
    ${[
      [90, 14],
      [84, 313],
      [403, 107],
      [403, 282],
    ]
      .map(
        ([x, y]) =>
          `<circle cx="${x}" cy="${y}" r="10" fill="#f4f6fa" stroke="#ad9866" stroke-width="3"/>`,
      )
      .join('')}
    <path d="M108 14H277M284 14H400M153 314H289M298 314H400" stroke="#0e1721" stroke-width="21"/>
    ${Array.from({ length: 5 }, (_, i) => `<path d="M114 ${81 + i * 5}H${194 - i * 5}l33 33h42M310 ${118 + i * 6}h39l28 -28M${246 + i * 5} 161v23l21 21" fill="none" stroke="#6387a8" stroke-width="1.6"/>`).join('')}
    <rect x="14" y="3" width="42" height="38" rx="4" fill="url(#metal)"/>
    <circle cx="35" cy="22" r="11" fill="#f1eadf" stroke="#98896d"/><text x="16" y="54" font-weight="bold">RESET</text>
    <rect x="-7" y="68" width="40" height="54" rx="6" fill="url(#metal)" stroke="#8595a5" stroke-width="2"/>
    <rect x="-6" y="74" width="5" height="42" rx="2" fill="#152438"/>
    <rect x="-18" y="253" width="95" height="53" rx="4" fill="#101922" stroke="#353f49" stroke-width="3"/>
    <path d="M0 257v45M-11 266h73" stroke="#38404b" stroke-width="5"/>
    ${
      wifi
        ? wifiHardware()
        : `<rect x="43" y="171" width="31" height="34" rx="2" fill="#172127" stroke="#b8c0c8" stroke-dasharray="3 2" stroke-width="5"/>
    <rect x="16" y="209" width="26" height="27" fill="url(#metal)"/>
    ${Array.from({ length: 6 }, (_, i) => `<rect x="${49 + (i % 3) * 17}" y="${211 + Math.floor(i / 3) * 16}" width="11" height="10" fill="#b8a57e" stroke="#e7e8e4" stroke-width="2"/>`).join('')}
    <rect x="232" y="106" width="74" height="67" rx="6" fill="#222d37" stroke="#ccd1cb" stroke-dasharray="2 2" stroke-width="10"/>
    <circle cx="296" cy="161" r="4" fill="#59636b"/><text x="246" y="143" fill="#c6c4ab" font-size="14">RA4M1</text>
    <text x="139" y="94">L</text><text x="139" y="122">TX</text><text x="139" y="140">RX</text>
    <path d="M159 118h13m-13 18h13M340 118h12" stroke="#f8d798" stroke-width="6"/>
    <text x="318" y="122">ON</text>
    ${[
      [357, 86, 'SWD'],
      [384, 156, 'SPI'],
    ]
      .map(
        ([x, y, label]) => `<g transform="translate(${x} ${y})">
      <text x="4" y="-5">${label}</text><rect width="27" height="44" rx="2" fill="#151923"/>
      ${Array.from({ length: 6 }, (_, i) => `<rect x="${5 + (i % 2) * 13}" y="${5 + Math.floor(i / 2) * 14}" width="5" height="5" fill="url(#metal)"/>`).join('')}</g>`,
      )
      .join('')}
    <rect x="198" y="196" width="137" height="50" fill="none" stroke="white" stroke-width="2"/>
    <rect x="198" y="196" width="84" height="25" fill="white"/>
    <text x="218" y="215" font-size="20" font-weight="bold" fill="#063558">UNO</text>
    <text x="296" y="215" font-size="20" font-weight="bold">R4</text>
    <text x="222" y="240" font-size="18" font-weight="bold" letter-spacing="3">MINIMA</text>`
    }
    <text x="237" y="79">DIGITAL · PWM~</text>
  </svg><div class="builtin"></div>`;
}

function unoArt() {
  return `<svg width="396" height="294" overflow="visible" font-family="monospace" fill="#fff">
    ${metal}
    <path d="M6 0H375V30L396 51V248L375 269V294H6Q0 294 0 288V6Q0 0 6 0" fill="#08788d" stroke="#025569" stroke-width="2"/>
    <path d="M37 15H169M180 15H358M78 279H219M231 279H362" stroke="#112632" stroke-width="21"/>
    ${[
      [16, 15],
      [16, 277],
      [378, 68],
      [378, 230],
    ]
      .map(
        ([x, y]) =>
          `<circle cx="${x}" cy="${y}" r="8" fill="#e8eef2" stroke="#d0b879" stroke-width="3"/>`,
      )
      .join('')}
    <path d="M60 112H104L170 178H335M65 119H102L167 184H337M193 230V214H300L338 252" stroke="#3a99a4" fill="none" stroke-width="2"/>
    <rect x="-12" y="74" width="82" height="69" rx="5" fill="url(#metal)" stroke="#667681"/>
    <path d="M-8 80v57M62 80v57" stroke="#858b92" stroke-width="4"/>
    <rect x="5" y="39" width="30" height="27" rx="3" fill="url(#metal)"/><circle cx="20" cy="52" r="10" fill="#d33e34"/>
    <rect x="-9" y="204" width="79" height="50" rx="5" fill="#10202c"/>
    <rect x="-7" y="209" width="58" height="40" rx="5" fill="#243342" stroke="#091b22" stroke-width="3"/>
    ${[95, 131].map((x) => `<circle cx="${x}" cy="192" r="14" fill="url(#metal)" stroke="#1d303d" stroke-width="4"/>`).join('')}
    <rect x="90" y="93" width="36" height="36" transform="rotate(45 108 111)" fill="#14242b" stroke="#d2d5cf" stroke-dasharray="2" stroke-width="5"/>
    <rect x="150" y="155" width="205" height="54" rx="4" fill="#12212b" stroke="#0c1825" stroke-width="5"/>
    ${Array.from({ length: 14 }, (_, i) => `<path d="M${159 + i * 14} 145v12m0 50v12" stroke="url(#metal)" stroke-width="7"/>`).join('')}
    <text x="183" y="188" font-size="16" fill="#cad0d2">ATMEGA328P</text>
    <text x="185" y="107" font-size="35" font-weight="bold">UNO</text><text x="257" y="106" font-size="16">R3</text>
    <rect x="308" y="81" width="42" height="25" fill="#172a32"/>
    ${Array.from({ length: 6 }, (_, i) => `<rect x="${313 + (i % 3) * 13}" y="${85 + Math.floor(i / 3) * 12}" width="5" height="5" fill="#e3b76c"/>`).join('')}
    <text x="132" y="84" font-size="12">L</text>
  </svg><div class="builtin"></div>`;
}

export function boardArt(board, variant) {
  if (board === 'minima' || board === 'unor4wifi') return r4Art(board === 'unor4wifi');
  if (board === 'uno') return unoArt();
  if (board === 's3dual')
    return `<svg width="254" height="507" overflow="visible" font-family="monospace" fill="#f8fafc">
    ${metal}
    <rect width="254" height="507" rx="3" fill="#13151a" stroke="#353842" stroke-width="3"/>
    <rect x="55" y="-56" width="144" height="235" fill="#22232a" stroke="#111319" stroke-width="2"/>
    ${Array.from({ length: 14 }, (_, i) => `<path d="M51 ${8 + 12 * i}h10m131 0h10M${62 + i * 10} 170v10" stroke="#c7b885" stroke-width="7"/>`).join('')}
    <rect x="61" y="5" width="132" height="159" rx="5" fill="url(#metal)" stroke="#b9b69e" stroke-width="3"/>
    <g fill="#524e42" font-size="13"><text x="72" y="70" font-size="22">CE</text><text x="72" y="98">ESP32-S3</text>
      <text x="72" y="117">${variant === 'N32R16V' ? 'WROOM-2' : 'WROOM-1'}</text><text x="72" y="140" font-size="17">${variant}</text></g>
    ${[194, 286]
      .map(
        (
          y,
          i,
        ) => `<rect x="64" y="${y}" width="49" height="20" fill="url(#metal)"/><rect x="70" y="${y + 3}" width="36" height="14" fill="#c49c48"/>
      <rect x="151" y="${195 + i * 48}" width="39" height="29" rx="3" fill="url(#metal)"/><circle cx="170" cy="${210 + i * 48}" r="10" fill="#343b40"/>
      <text x="149" y="${238 + i * 48}" font-size="12">${i ? 'BOOT' : 'RST'}</text>`,
      )
      .join('')}
    <path d="M65 228h59m-59 20h59m-59 20h59" stroke="#b1b4ad" stroke-width="9"/>
    <rect x="76" y="220" width="34" height="56" fill="#27282a" stroke="#535457"/>
    <text x="116" y="343" font-size="13">RGB</text>
    ${Array.from({ length: 6 }, (_, i) => `<rect x="${i < 3 ? 142 + 18 * i : 67 + 18 * (i - 3)}" y="${i < 3 ? 304 : 378}" width="12" height="29" fill="#43434a" stroke="#aaa89f" stroke-width="2"/>`).join('')}
    <rect x="149" y="370" width="40" height="40" fill="#272829" stroke="#aeaeaa" stroke-dasharray="3 2" stroke-width="4"/>
    ${[49, 140]
      .map(
        (x, i) => `<text x="${x + 9}" y="434" font-size="12">${i ? 'USB' : 'UART'}</text>
      <rect x="${x}" y="442" width="65" height="69" rx="7" fill="url(#metal)" stroke="#827f74" stroke-width="2"/>
      <path d="M${x + 9} 505h47" stroke="#202128" stroke-width="6" stroke-linecap="round"/>
      <path d="M${x + 17} 463h9m13 0h9" stroke="#81817f" stroke-width="4"/>`,
      )
      .join('')}
  </svg><div class="builtin"></div>`;
  if (board === 'c3zero')
    return `<svg width="230" height="282" overflow="visible" font-family="monospace" fill="white">
    ${metal}
    <rect width="230" height="282" rx="12" fill="#174786" stroke="#123765" stroke-width="3"/>
    <rect x="69" y="-8" width="92" height="78" rx="9" fill="url(#metal)"/>
    <rect x="77" y="-6" width="76" height="9" rx="4" fill="#233850"/>
    ${[66, 135]
      .map(
        (x, i) => `<text x="${x}" y="89" font-size="11">${i ? 'RESET' : 'BOOT'}</text>
      <rect x="${x}" y="95" width="30" height="39" rx="8" fill="url(#metal)"/>
      <circle cx="${x + 15}" cy="114" r="11" fill="#fff4dd"/>`,
      )
      .join('')}
    <rect x="77" y="150" width="76" height="72" rx="4" fill="#17212b" stroke="#c8ced2" stroke-width="5" stroke-dasharray="3"/>
    <text x="85" y="190" font-size="12">ESP32-C3</text>
    <rect x="70" y="247" width="90" height="35" fill="#0d2740"/>
    <rect x="82" y="259" width="66" height="21" fill="#e6e5dc"/><rect x="99" y="259" width="32" height="21" fill="#aa222a"/>
  </svg><div class="builtin"></div>`;
  const s3 = board === 'esp32s3',
    c3 = board === 'esp32c3';
  const height = s3 ? 507 : 360;
  const module = c3
    ? 'C3-MINI-1'
    : s3
      ? variant === 'N32R16V'
        ? 'S3-WROOM-2'
        : 'S3-WROOM-1'
      : 'ESP-WROOM';
  const chip = `
    <rect x="34" y="-5" width="102" height="181" fill="#233631" stroke="#0f181d" rx="3"/>
    <path d="M46 37V5h10v22h12V5h12v22h13V5h12v22h12V5h11v31" stroke="#c9a865" stroke-width="4" fill="none"/>
    ${Array.from({ length: 14 }, (_, i) => `<path d="M29 ${49 + i * 9}h8m96 0h8" stroke="#e0c083" stroke-width="5"/>`).join('')}
    <rect x="37" y="39" width="96" height="132" rx="5" fill="url(#metal)" stroke="#f4f4ed"/>
    <g fill="#47515a"><circle cx="58" cy="61" r="11" fill="none" stroke="#626c73" stroke-width="2"/>
      <path d="M49 58q13 0 13 13m-13-8q8 0 8 8" stroke="#626c73" stroke-width="2" fill="none"/>
      <text x="44" y="99" font-size="13" font-weight="bold">${module}</text>
      <text x="46" y="117" font-size="12">${variant}</text>
      <text x="46" y="153" font-size="12">CE   FCC</text>
    </g>
    <text x="43" y="198" font-size="12">${s3 ? 'S3 DevKitC' : c3 ? 'C3 DevKitM' : 'ESP32 V1'}</text>
    ${
      s3
        ? `<rect x="54" y="305" width="62" height="60" fill="#172129" stroke="#adb5bc" stroke-width="5" stroke-dasharray="3 2"/>
      <text x="64" y="340" font-size="12">CP2102</text>`
        : ''
    }
    <g transform="translate(0 ${height - 360})">
    <rect x="65" y="237" width="40" height="40" transform="rotate(45 85 257)" fill="#0c1118" stroke="#687078" stroke-width="3" stroke-dasharray="2 2"/>
    <circle cx="84" cy="242" r="2" fill="#85909a"/>
    ${(s3 ? [38, 94] : [66])
      .map(
        (x) => `<rect x="${x}" y="328" width="38" height="37" fill="url(#metal)" rx="3"/>
    <rect x="${x + 4}" y="357" width="30" height="6" fill="#121621"/>`,
      )
      .join('')}
    <g transform="translate(0 ${s3 ? -38 : 0})">
    ${[29, 116].map((x, i) => `<rect x="${x}" y="321" width="24" height="26" fill="#b6bfc3" rx="3"/><circle cx="${x + 12}" cy="334" r="8" fill="#20242b"/><text x="${x}" y="317">${i ? 'BOOT' : 'EN'}</text>`).join('')}</g></g>`;
  return `<svg width="254" height="${height}" overflow="visible" font-family="monospace" font-size="9" fill="#e2e8ef">
    ${metal}
    <rect width="254" height="${height}" rx="9" fill="#202b34" stroke="#101b26" stroke-width="2"/>
    ${[12, 242].flatMap((x) => [11, height - 11].map((y) => `<circle cx="${x}" cy="${y}" r="6" fill="#dfe6ee" stroke="#afa582" stroke-width="2"/>`)).join('')}
    ${[5, 232].map((x) => `<rect x="${x}" y="23" width="17" height="${height - 50}" fill="#0b131e" rx="3"/>`).join('')}
    <g transform="translate(42 0)">
    ${Array.from({ length: 24 }, (_, i) => `<g transform="translate(${38 + (i % 6) * 16},${208 + Math.floor(i / 6) * 27})"><rect width="10" height="6" fill="#adbbc3"/><rect x="2" width="6" height="6" fill="${i % 3 ? '#151b24' : '#bca681'}"/></g>`).join('')}
    ${chip}</g></svg><div class="builtin"></div>`;
}
