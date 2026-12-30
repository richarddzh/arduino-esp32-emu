const uno = {
  left: ['RESET', '3V3', '5V', 'GND', 'GND2', 'VIN', 14, 15, 16, 17, 18, 19],
  right: [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
  led: 13,
  key: 2,
  adc: 1023,
  analog: [14, 15, 16, 17, 18, 19],
  bus: [18, 19],
  spi: [13, 11, 12],
  cs: 10,
  uno: true,
};
export const boards = {
  esp32: {
    name: 'ESP32 DevKit V1',
    left: ['EN', 36, 39, 34, 35, 32, 33, 25, 26, 27, 14, 12, 13, 'GND', 'VIN'],
    right: [23, 22, 1, 3, 21, 19, 18, 5, 17, 16, 4, 2, 15, 'GND2', '3V3'],
    led: 2,
    adc: 4095,
    bus: [21, 22],
    spi: [18, 23, 19],
    cs: 5,
    key: 4,
    analog: [36, 39],
    audio: [26, 25, 27],
    chip: 'ESP32',
    variants: { N4: [4, 0], N8: [8, 0], N16: [16, 0] },
  },
  esp32c3: {
    name: 'ESP32-C3-DevKitM-1',
    chip: 'ESP32-C3',
    left: ['GND', '3V3', '3V3_2', 2, 3, 'GND3', 'RST', 'GND4', 0, 1, 10, 'GND5', '5V', '5V_2', 'GND6'],
    right: ['GND7', 21, 20, 'GND8', 9, 8, 'GND9', 7, 6, 5, 4, 'GND10', 18, 19, 'GND2'],
    led: 8,
    key: 3,
    adc: 4095,
    analog: [0, 1, 2, 3, 4, 5],
    bus: [8, 9],
    spi: [4, 6, 5],
    cs: 7,
    audio: [2, 3, 10],
    variants: { N4: [4, 0] },
  },
  c3zero: {
    name: 'ESP32-C3-Zero',
    chip: 'ESP32-C3',
    left: ['5V', 'GND', '3V3', 0, 1, 2, 3, 4, 5],
    right: [21, 20, 19, 18, 10, 9, 8, 7, 6],
    led: 10,
    key: 3,
    adc: 4095,
    analog: [0, 1, 2, 3, 4, 5],
    bus: [8, 9],
    spi: [4, 6, 5],
    cs: 7,
    audio: [2, 3, 10],
    variants: { N4: [4, 0] },
  },
  esp32s3: {
    name: 'ESP32-S3-DevKitC-1 v1.1',
    chip: 'ESP32-S3',
    left: [
      '3V3',
      '3V3_2',
      'RST',
      4,
      5,
      6,
      7,
      15,
      16,
      17,
      18,
      8,
      3,
      46,
      9,
      10,
      11,
      12,
      13,
      14,
      '5V',
      'GND',
    ],
    right: [
      'GND3',
      43,
      44,
      1,
      2,
      42,
      41,
      40,
      39,
      38,
      37,
      36,
      35,
      0,
      45,
      48,
      47,
      21,
      20,
      19,
      'GND4',
      'GND2',
    ],
    led: 38,
    key: 4,
    adc: 4095,
    analog: Array.from({ length: 20 }, (_, i) => i + 1),
    bus: [8, 9],
    spi: [12, 11, 13],
    cs: 10,
    audio: [15, 16, 17],
    variants: {
      N8R8: [8, 8],
      N8: [8, 0],
      N8R2: [8, 2],
      N16R8: [16, 8],
      N32R16V: [32, 16],
      N8R16: [8, 16],
    },
  },
  uno: { ...uno, name: 'Arduino Uno R3' },
  minima: {
    ...uno,
    name: 'Arduino Uno R4 Minima',
    r4: true,
    adc: 16383,
    ports: [
      'P301',
      'P302',
      'P105',
      'P104',
      'P103',
      'P102',
      'P106',
      'P107',
      'P304',
      'P303',
      'P112',
      'P109',
      'P110',
      'P111',
      'P014',
      'P000',
      'P001',
      'P002',
      'P101',
      'P100',
    ],
    left: ['BOOT', 'IOREF', 'RESET', '3V3', '5V', 'GND', 'GND3', 'VIN', ...uno.analog],
    right: ['SCL', 'SDA', 'AREF', 'GND2', ...uno.right],
  },
};
boards.unor4wifi = {
  ...boards.minima,
  name: 'Arduino Uno R4 WiFi',
  ports: [
    'P301',
    'P302',
    'P104',
    'P105',
    'P106',
    'P107',
    'P111',
    'P112',
    'P304',
    'P303',
    'P103',
    'P411',
    'P410',
    'P102',
    'P014',
    'P000',
    'P001',
    'P002',
    'P101',
    'P100',
  ],
  extra: ['OFF', 'GND4', 'VRTC', 26, 27, '3V3_2', 'GND5'],
};
boards.s3dual = {
  ...boards.esp32s3,
  name: 'ESP32-S3 双 USB-C',
  led: 48,
  defaultVariant: 'N16R8',
};
export function pinRoles(board, pin) {
  const config = boards[board];
  const labels = [];
  if (config.r4) {
    if (pin === 26) return ['Qwiic', 'P400', 'IIC_SCL', '3.3 V'];
    if (pin === 27) return ['Qwiic', 'P401', 'IIC_SDA', '3.3 V'];
    if (pin === 'SCL') pin = 19;
    if (pin === 'SDA') pin = 18;
    if (!Number.isInteger(pin)) return labels;
    labels.push(`D${pin}`, config.ports[pin]);
    if (pin >= 14)
      labels.push(`A${pin - 14}`, ['AN009', 'AN000', 'AN001', 'AN002', 'AN021', 'AN022'][pin - 14]);
    const functions = {
      0: 'SCI_RXD2',
      1: 'SCI_TXD2',
      10: 'SSLB0',
      11: 'COPIB',
      12: 'CIPOB',
      13: 'RSPCKB',
      18: 'IIC_SDA1',
      19: 'IIC_SCL1',
    };
    if (functions[pin])
      labels.push(
        board === 'unor4wifi' && pin >= 10 && pin <= 13
          ? functions[pin].replace('B', 'A')
          : functions[pin],
      );
  }
  if (config.uno) {
    if (pin === 0) labels.push('RX');
    if (pin === 1) labels.push('TX');
    if ([3, 5, 6, 9, 10, 11].includes(pin)) labels.push('PWM');
    if (config.r4 && pin === 14) labels.push('DAC');
  }
  if (pin === config.led) labels.push(config.led === 13 || board === 'esp32' ? 'LED' : 'RGB LED');
  const bus = config.bus.indexOf(pin),
    spi = [...config.spi, config.cs].indexOf(pin);
  if (bus !== -1) labels.push(['SDA', 'SCL'][bus]);
  if (spi !== -1) labels.push(['SCK', 'MOSI', 'MISO', 'SS'][spi]);
  if (config.chip === 'ESP32-S3') {
    if (pin >= 1 && pin <= 20) labels.push(`ADC${pin <= 10 ? 1 : 2}_CH${(pin - 1) % 10}`);
    if (pin >= 1 && pin <= 14) labels.push(`TOUCH${pin}`);
    if (pin >= 0 && pin <= 21) labels.push('RTC');
    const role = {
      0: 'BOOT',
      17: 'U1TXD',
      18: 'U1RXD',
      19: 'USB D−',
      20: 'USB D+',
      39: 'MTCK',
      40: 'MTDO',
      41: 'MTDI',
      42: 'MTMS',
      43: 'U0TXD',
      44: 'U0RXD',
    };
    if (role[pin]) labels.push(role[pin]);
  }
  if (config.chip === 'ESP32-C3') {
    const role = { 9: 'BOOT', 18: 'USB D−', 19: 'USB D+', 20: 'U0RXD', 21: 'U0TXD' };
    if (role[pin]) labels.push(role[pin]);
    if (pin >= 0 && pin <= 5) labels.push(pin === 5 ? 'ADC2_CH0' : `ADC1_CH${pin}`);
  }
  return labels;
}
export function hardware(board, variant) {
  if (typeof board !== 'string' || !Object.hasOwn(boards, board)) throw Error('未知开发板');
  const config = boards[board];
  if (!config.variants) {
    if (variant !== undefined) throw Error('该开发板不支持 ESP 存储配置');
    return { reserved: [] };
  }
  variant ??= config.defaultVariant ?? Object.keys(config.variants)[0];
  if (typeof variant !== 'string' || !Object.hasOwn(config.variants, variant))
    throw Error('不支持的 Flash / PSRAM 组合');
  const [flash, psram] = config.variants[variant];
  return {
    variant,
    flash,
    psram,
    reserved: config.chip === 'ESP32-S3' && psram >= 8 ? [35, 36, 37] : [],
  };
}
export const models = {
  breadboard: ['面包板', '400 孔 · 30 列 · 4 条独立电源轨'],
  button: ['按钮', 'SIG GND'],
  pushbutton: ['大按键模块', 'OUT VCC GND'],
  key: ['机械键轴', 'A B'],
  mx: ['青轴键盘模块', 'A B C D'],
  led: ['LED 指示灯', 'A K'],
  oled: ['OLED 128×64', 'GND VCC SCL SDA'],
  oledSlot: ['OLED 128×64 长圆孔', 'GND VCC SCL SDA'],
  tft: ['1.8″ TFT · ST7735', 'GND VCC SCL SDA RES DC CS BLK'],
  st7789: ['2.4″ TFT · ST7789', 'GND VCC SCL SDA RESET A0 CS BL'],
  stick: ['摇杆', 'GND VCC VRX VRY SW'],
  mic: ['模拟麦克风', 'GND VCC OUT'],
  inmp: ['INMP441', 'GND VDD SCK WS SD L/R'],
  inmpV829: ['INMP441 V829 横排', 'GND VDD SCK WS SD L/R'],
  rtc: ['RTC DS3231', 'GND VCC SCL SDA'],
  ds3231: ['DS3231 + AT24C32', 'GND VCC SCL SDA SQW 32K GND2 VCC2 SCL2 SDA2'],
  pcf: ['RTC PCF8563T', 'GND VCC SCL SDA INT CLK'],
  sd: ['TF 读卡器', 'GND VCC SCK MOSI MISO CS'],
  dfplayer: [
    'DFRobot DFPlayer Mini · DFR0299',
    'VCC RX TX DAC_R DAC_L SPK2 GND SPK1 IO1 GND2 IO2 ADKEY1 ADKEY2 USB+ USB- BUSY',
  ],
  matrix: ['LED 点阵 8×8', 'GND VCC DIN'],
  amp: ['MAX98357A', 'GND VIN BCLK LRC DIN GAIN SD OUT- OUT+'],
  speaker: ['扬声器 4Ω', '− +'],
  supply5v: ['独立 5V 电源', 'GND 5V'],
  resistor1k: ['1 kΩ 电阻', 'A B'],
  logic: ['数字逻辑', ''],
  pcb: ['KiCad PCB', ''],
};

export const terminalBanks = ['ABCDE', 'FGHIJ'];
export const rails = ['T+', 'T-', 'B+', 'B-'];
const strips = [
  ...terminalBanks.flatMap((bank) =>
    Array.from({ length: 30 }, (_, i) => [...bank].map((row) => `${row}${i + 1}`)),
  ),
  ...rails.map((rail) => Array.from({ length: 25 }, (_, i) => `${rail}${i + 1}`)),
];

export const caps = {
  red: ['红', '#fa3932'],
  orange: ['橙', '#ff8521'],
  yellow: ['黄', '#ffd329'],
  green: ['绿', '#1abb66'],
  blue: ['蓝', '#2587ed'],
  white: ['白', '#f0f3f7'],
  black: ['黑', '#373b42'],
};
export const keyColors = {
  ...caps,
  mint: ['薄荷', '#b1efda'],
  pink: ['粉', '#f4acca'],
  purple: ['紫', '#b587e9'],
  gray: ['灰', '#9097a0'],
  clear: ['透明', '#effaff66'],
};
export const layouts = {
  X1: { cols: 1, pins: 'A B', pairs: ['AB'], colors: ['orange'] },
  X2: { cols: 2, pins: 'A B C D', pairs: ['AB', 'CD'], colors: ['yellow', 'yellow'] },
  X3: { cols: 3, pins: 'A B C D E', pairs: ['AC', 'BC', 'DE'], colors: ['blue', 'pink', 'mint'] },
  X4: {
    cols: 4,
    pins: 'A B C D E F',
    pairs: ['AC', 'BC', 'DF', 'EF'],
    colors: ['blue', 'mint', 'red', 'pink'],
  },
  '2×2': {
    cols: 2,
    pins: 'A B C D',
    pairs: ['AC', 'AD', 'BC', 'BD'],
    colors: ['blue', 'yellow', 'purple', 'red'],
  },
};
export function definition({
  name,
  model,
  pins,
  nets = [],
  table,
  color = 'red',
  activeLow = false,
  layout = 'X2',
  pairs,
  colors,
}) {
  if (!Object.hasOwn(models, model) || typeof name !== 'string' || !name.trim() || name.length > 48)
    throw Error('请检查元件名称和模型');
  // The board's physical contacts are fixed, including after project import.
  if (model === 'breadboard') return { name, model, pins: strips.flat(), nets: strips };
  if (model === 'mx' && (typeof layout !== 'string' || !Object.hasOwn(layouts, layout)))
    throw Error('未知键盘布局');
  const count = (model === 'mx' ? layouts[layout].pins : models[model][1]).split(' ').length;
  if (
    !Array.isArray(pins) ||
    !pins.length ||
    pins.length > 128 ||
    (!['pcb', 'logic'].includes(model) &&
      pins.length !== count &&
      !(model === 'amp' && [5, 7].includes(pins.length))) ||
    new Set(pins).size !== pins.length ||
    pins.some((p) => typeof p !== 'string' || !p.trim() || p.length > 64 || p.includes(':'))
  )
    throw Error('引脚必须唯一，数量须匹配模型（PCB 最多 128 脚）');
  if (
    !Array.isArray(nets) ||
    nets.some((group) => !Array.isArray(group) || group.some((p) => !pins.includes(p)))
  )
    throw Error('元件内部网络包含未知引脚');
  if (model === 'mx') {
    const preset = layouts[layout];
    colors ??= preset.colors;
    pairs ??= preset.pairs;
    if (
      !Array.isArray(colors) ||
      colors.length !== preset.colors.length ||
      colors.some((c) => typeof c !== 'string' || !Object.hasOwn(keyColors, c))
    )
      throw Error('每个键位需要一种有效帽色');
    if (
      !Array.isArray(pairs) ||
      pairs.length !== preset.pairs.length ||
      pairs.some(
        (pair) =>
          typeof pair !== 'string' ||
          pair.length !== 2 ||
          pair[0] === pair[1] ||
          [...pair].some((pin) => !pins.includes(pin)),
      )
    )
      throw Error('每个键位需要两个不同的有效触点，例如 AB');
    return { name, model, pins, nets, layout, colors, pairs };
  }
  if (model === 'pushbutton') {
    if (typeof color !== 'string' || !Object.hasOwn(caps, color) || typeof activeLow !== 'boolean')
      throw Error('按键颜色或输出极性无效');
    return { name, model, pins, nets, color, activeLow };
  }
  if (model === 'ds3231')
    return { name, model, pins, nets: pins.slice(0, 4).map((pin, i) => [pin, pins[i + 6]]) };
  if (model === 'logic') {
    const inputs = pins.length - 3;
    if (
      inputs < 1 ||
      inputs > 8 ||
      typeof table !== 'string' ||
      !/^[01]+$/.test(table) ||
      table.length !== 2 ** inputs
    )
      throw Error('数字逻辑需要 GND、VCC、1~8 个输入和一个输出，真值表长度应为 2 的输入数次方');
    return { name, model, pins, nets, table };
  }
  return { name, model, pins, nets };
}

export function parsePCB(text, name) {
  const stack = [[]];
  for (const [token] of text.matchAll(/"(?:\\.|[^"\\])*"|[()]|[^\s()"]+/g)) {
    if (token === '(') {
      const node = [];
      stack.at(-1).push(node);
      stack.push(node);
    } else if (token === ')') {
      if (stack.length < 2) throw Error('PCB 括号不匹配');
      stack.pop();
    } else stack.at(-1).push(token.startsWith('"') ? token.slice(1, -1) : token);
  }
  const [root] = stack[0];
  if (stack.length !== 1 || root?.[0] !== 'kicad_pcb') throw Error('不是有效的 KiCad PCB');
  const children = (node, tag) => node.filter((c) => Array.isArray(c) && c[0] === tag);
  const pins = [],
    groups = new Map();
  for (const footprint of [...children(root, 'footprint'), ...children(root, 'module')]) {
    const ref =
      children(footprint, 'property').find((c) => c[1] === 'Reference')?.[2] ??
      children(footprint, 'fp_text').find((c) => c[1] === 'reference')?.[2];
    if (!/^(J|P|TP|CN)\d+$/i.test(ref)) continue;
    for (const pad of children(footprint, 'pad')) {
      if (!pad[1]) continue;
      const net = children(pad, 'net')[0];
      const label = `${ref}.${pad[1]}` + (net?.[2] ? ` ${net[2].replaceAll(':', '_')}` : '');
      if (!pins.includes(label)) pins.push(label);
      if (!net || net[1] === '0' || !net[1]) continue;
      if (!groups.has(net[1])) groups.set(net[1], []);
      groups.get(net[1]).push(label);
    }
  }
  if (!pins.length) throw Error('没有找到 J、P、CN 或 TP 编号的连接器焊盘');
  return definition({ name, model: 'pcb', pins, nets: [...groups.values()] });
}

export const endpoint = (part, i) => `${part.id}:${part.pins[i]}`;
export function validLibraries(names) {
  return (
    names === undefined ||
    (Array.isArray(names) &&
      names.length <= 64 &&
      names.every((name) => typeof name === 'string' && name.trim() && name.length <= 100))
  );
}
export function validate(project) {
  if (
    !Object.hasOwn(boards, project.board) ||
    typeof project.code !== 'string' ||
    !validLibraries(project.libraries) ||
    !Array.isArray(project.parts) ||
    !Array.isArray(project.wires) ||
    project.parts.length > 100
  )
    throw Error('工程格式不正确');
  const validCoordinate = (n) => Number.isFinite(n) && Math.abs(n) <= 100000;
  if (
    project.position !== undefined &&
    (!validCoordinate(project.position?.x) || !validCoordinate(project.position?.y))
  )
    throw Error('开发板位置无效');
  if (project.position) project.position = { x: project.position.x, y: project.position.y };
  const board = boards[project.board];
  const { reserved } = hardware(project.board, project.variant);
  const ends = new Set(
    [...board.left, ...board.right, ...(board.extra || [])]
      .filter((p) => !reserved.includes(p))
      .map((p) => `m:${p}`),
  );
  const ids = new Set();
  for (const p of project.parts) {
    Object.assign(p, definition(p));
    if (p.model === 'ds3231' && p.eeprom !== undefined) {
      if (
        !p.eeprom ||
        typeof p.eeprom !== 'object' ||
        Array.isArray(p.eeprom) ||
        Object.entries(p.eeprom).some(
          ([index, value]) =>
            !/^(0|[1-9]\d{0,3})$/.test(index) ||
            Number(index) >= 4096 ||
            !Number.isInteger(value) ||
            value < 0 ||
            value > 255,
        )
      )
        throw Error('AT24C32 存储内容无效');
    }
    delete p.values;
    if (
      p.clockOffset !== undefined &&
      (!Number.isSafeInteger(p.clockOffset) || Math.abs(p.clockOffset) > 4e12)
    )
      throw Error('RTC 校时偏移无效');
    delete p.card;
    if (p.demo !== undefined && typeof p.demo !== 'boolean') throw Error('演示卡状态无效');
    if (
      !Number.isSafeInteger(p.id) ||
      p.id <= 0 ||
      p.id > 1000000 ||
      ids.has(p.id) ||
      !validCoordinate(p.x) ||
      !validCoordinate(p.y)
    )
      throw Error('元件编号或位置无效');
    ids.add(p.id);
    p.pins.forEach((_, i) => ends.add(endpoint(p, i)));
  }
  if (project.wires.some((w) => !Array.isArray(w) || w.length !== 2 || w.some((e) => !ends.has(e))))
    throw Error('接线引用了不存在的引脚');
  return project;
}

// Switches and PCB traces are bidirectional, like the wires on the canvas.
export function circuit({ board, variant, parts, wires }, inputs) {
  const config = boards[board];
  const { reserved } = hardware(board, variant);
  const outputs = new Map(),
    modes = new Map();
  const gpio = (pin) => `m:${pin}`;
  let adcBits = 10;
  const headers = [...config.left, ...config.right, ...(config.extra || [])];
  let roots,
    analog,
    version,
    bus = config.bus;
  function root(pin) {
    while (roots.has(pin)) pin = roots.get(pin);
    return pin;
  }
  function join(a, b) {
    a = root(a);
    b = root(b);
    if (a !== b) roots.set(a, b);
  }
  const connected = (a, b) => root(a) === root(b);
  const ground = (a) => connected(a, 'm:GND');
  const supplies = parts.filter((p) => p.model === 'supply5v');
  const power = (a) =>
    connected(a, 'm:3V3') ||
    supplies.some((p) => ground(endpoint(p, 0)) && connected(a, endpoint(p, 1)) && !ground(a));
  const powered = (p) => ground(endpoint(p, 0)) && power(endpoint(p, 1));
  function refresh() {
    const next = Atomics.load(inputs, 0);
    if (version === next) return;
    version = next;
    roots = new Map();
    analog = new Map();
    for (const pin of headers) {
      if (/^GND/.test(pin)) join('m:GND', gpio(pin));
      if (/^(3V3|VIN|5V)/.test(pin)) join('m:3V3', gpio(pin));
    }
    if (config.r4) {
      join('m:SDA', gpio(config.bus[0]));
      join('m:SCL', gpio(config.bus[1]));
      join('m:IOREF', 'm:5V');
    }
    for (const [a, b] of wires) join(a, b);
    parts.forEach((p, i) => {
      if (p.model === 'dfplayer') join(endpoint(p, 6), endpoint(p, 9));
      for (const group of p.nets)
        for (const pin of group.slice(1)) join(`${p.id}:${group[0]}`, `${p.id}:${pin}`);
      if (inputs[1 + i * 3]) {
        if (p.model === 'mx')
          p.pairs.forEach(([a, b], key) => {
            if (inputs[1 + i * 3] & (1 << key)) join(`${p.id}:${a}`, `${p.id}:${b}`);
          });
        if (['button', 'key'].includes(p.model)) join(endpoint(p, 0), endpoint(p, 1));
        if (p.model === 'stick') join(endpoint(p, 4), endpoint(p, 0));
      }
    });
    parts.forEach((p, i) => {
      if (p.model === 'pushbutton' && ground(endpoint(p, 2)) && power(endpoint(p, 1))) {
        const high = Boolean(inputs[1 + i * 3]) !== p.activeLow;
        join(endpoint(p, 0), endpoint(p, high ? 1 : 2));
      }
      if (!['stick', 'mic'].includes(p.model) || !powered(p)) return;
      analog.set(root(endpoint(p, 2)), inputs[2 + i * 3]);
      if (p.model === 'stick') analog.set(root(endpoint(p, 3)), inputs[3 + i * 3]);
    });
  }
  const gates = parts.filter((p) => p.model === 'logic');
  const clocks = parts.filter((p) => p.model === 'ds3231');
  const players = parts.filter((p) => p.model === 'dfplayer');
  const busy = new Set();
  const supplied = (p) => power(endpoint(p, 0)) && ground(endpoint(p, 6));
  function playerRx(input, tx) {
    return (
      connected(input, tx) ||
      parts.some(
        (p) =>
          p.model === 'resistor1k' &&
          [0, 1].some((i) => connected(input, endpoint(p, i)) && connected(tx, endpoint(p, 1 - i))),
      )
    );
  }
  function speaker(neg, pos) {
    return (
      !connected(neg, pos) &&
      parts.some(
        (s) => s.model === 'speaker' && connected(neg, endpoint(s, 0)) && connected(pos, endpoint(s, 1)),
      )
    );
  }
  const pins = headers.filter((p) => Number.isInteger(p) && !reserved.includes(p));
  function checkPin(pin) {
    if (reserved.includes(pin)) throw Error(`GPIO${pin} 已被八线存储器占用`);
  }
  function level(a, visiting = new Set(), resolved = new Map()) {
    refresh();
    if (ground(a)) return 0;
    if (power(a)) return 255;
    for (const [pin, value] of outputs) if (connected(a, gpio(pin))) return value;
    for (const p of players)
      if (supplied(p) && connected(a, endpoint(p, 15))) return busy.has(p.id) ? 0 : 255;
    for (const clock of clocks) {
      if (!powered(clock)) continue;
      if (clock.oscillator !== false && connected(a, endpoint(clock, 5)))
        return (Math.floor(performance.now() * 65.536) % 2) * 255;
      if (clock.square && connected(a, endpoint(clock, 4)))
        return (Math.floor((performance.now() * clock.square) / 500) % 2) * 255;
    }
    for (const gate of gates) {
      if (!powered(gate) || !connected(a, endpoint(gate, gate.pins.length - 1))) continue;
      if (resolved.has(gate)) return resolved.get(gate);
      if (visiting.has(gate)) throw Error(`组合逻辑存在反馈环：${gate.name}`);
      visiting.add(gate);
      let index = 0;
      for (let i = 2; i < gate.pins.length - 1; i++)
        index = index * 2 + Number(level(endpoint(gate, i), visiting, resolved) >= 128);
      visiting.delete(gate);
      const value = gate.table[index] === '1' ? 255 : 0;
      resolved.set(gate, value);
      return value;
    }
    for (const [pin, mode] of modes) if (mode === 2 && connected(a, gpio(pin))) return 255;
    return 0;
  }
  function devices(model, pins = []) {
    refresh();
    return parts
      .filter(
        (p) =>
          p.model === model &&
          powered(p) &&
          pins.every((pin, i) => connected(endpoint(p, i + 2), gpio(pin))),
      )
      .map((p) => p.id);
  }
  return {
    mode(pin, m) {
      checkPin(pin);
      modes.set(pin, m);
      if (m !== 1) outputs.delete(pin);
    },
    pwm(pin, value) {
      checkPin(pin);
      outputs.set(pin, Math.min(255, Math.max(0, value)));
    },
    write(pin, value) {
      checkPin(pin);
      outputs.set(pin, value ? 255 : 0);
    },
    read(pin) {
      checkPin(pin);
      return Number(level(gpio(pin)) >= 128);
    },
    resolution(bits) {
      if (!config.r4 || ![10, 12, 14].includes(bits)) throw Error('Uno R4 ADC 支持 10、12、14 位');
      adcBits = bits;
    },
    adc(pin) {
      checkPin(pin);
      refresh();
      const raw = analog.get(root(gpio(pin))) ?? Math.round((level(gpio(pin)) * config.adc) / 255);
      return config.r4 ? raw >> (14 - adcBits) : raw;
    },
    setBus(sda, scl) {
      bus = [sda, scl];
    },
    i2c(model, secondary = false) {
      if (secondary && board !== 'unor4wifi') return [];
      const pins = secondary ? [26, 27] : [bus[1], bus[0]];
      const matches = devices(model, pins);
      if (model === 'rtc') return matches.concat(devices('ds3231', pins));
      return model === 'oled' ? matches.concat(devices('oledSlot', pins)) : matches;
    },
    cardId(cs) {
      return devices('sd', [...config.spi, cs])[0];
    },
    card(cs) {
      return devices('sd', [...config.spi, cs]).length > 0;
    },
    player(rx, tx) {
      refresh();
      if (rx === tx || !pins.includes(rx) || !pins.includes(tx) || connected(gpio(rx), gpio(tx))) return;
      return players.find(
        (p) => supplied(p) && playerRx(endpoint(p, 1), gpio(tx)) && connected(endpoint(p, 2), gpio(rx)),
      )?.id;
    },
    playerKeys(p) {
      refresh();
      if (!supplied(p)) return 0;
      let mask = 0;
      for (const [bit, index] of [8, 10, 11, 12].entries()) {
        const a = endpoint(p, index);
        if (ground(a) || [...outputs].some(([pin, value]) => !value && connected(a, gpio(pin))))
          mask |= 1 << bit;
      }
      return mask;
    },
    playing(p, active) {
      refresh();
      if (active) busy.add(p.id);
      else busy.delete(p.id);
      const a = endpoint(p, 5),
        b = endpoint(p, 7);
      return supplied(p) && (speaker(a, b) || speaker(b, a));
    },
    tft(cs, dc, rst, mosi, sck, model = 'tft') {
      refresh();
      return parts
        .filter(
          (p) =>
            p.model === model &&
            powered(p) &&
            [sck, mosi, rst, dc, cs].every((pin, i) =>
              i === 2 && pin === -1 ? power(endpoint(p, 4)) : connected(endpoint(p, i + 2), gpio(pin)),
            ),
        )
        .map((p) => ({ id: p.id, brightness: level(endpoint(p, 7)) }));
    },
    microphone(sck, ws, sd, right) {
      const pins = [sck, ws, sd];
      const ids = devices('inmp', pins).concat(devices('inmpV829', pins));
      const index = parts.findIndex(
        (p) => ids.includes(p.id) && (right ? power : ground)(endpoint(p, 5)),
      );
      return index === -1 ? -1 : inputs[2 + index * 3];
    },
    amplifiers(pin, bclk = config.audio?.[0], lrc = config.audio?.[1]) {
      if (!config.audio) return [];
      const ids = devices('amp', [bclk, lrc, pin]);
      return parts
        .filter((p) => {
          if (!ids.includes(p.id) || (p.pins.length >= 7 && ground(endpoint(p, 6)))) return false;
          if (p.pins.length < 9) return true;
          return speaker(endpoint(p, 7), endpoint(p, 8));
        })
        .map((p) => p.id);
    },
    devices,
    signals() {
      refresh();
      return pins.map((pin) => {
        const id = gpio(pin);
        const adc = analog.get(root(id));
        const mode = outputs.has(pin) ? 'OUT' : modes.get(pin) === 2 ? 'PULLUP' : 'IN';
        return { pin, mode, value: adc ?? level(id), adc: adc !== undefined };
      });
    },
    lights() {
      const values = { builtin: level(gpio(config.led)) };
      for (const p of parts) if (p.model === 'stick') values[p.id] = powered(p) ? 255 : 0;
      for (const p of parts)
        if (p.model === 'led') {
          const cathode = endpoint(p, 1);
          const sink =
            ground(cathode) ||
            [...outputs.keys()].some((pin) => connected(cathode, gpio(pin))) ||
            gates.some((p) => powered(p) && connected(cathode, endpoint(p, p.pins.length - 1)));
          values[p.id] = sink ? Math.max(0, level(endpoint(p, 0)) - level(cathode)) : 0;
        }
      return values;
    },
  };
}
