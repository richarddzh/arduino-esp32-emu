import { readFileSync } from 'node:fs';
import { parentPort } from 'node:worker_threads';
import { runClang } from '@yowasp/clang';
import { boards, hardware } from './public/circuit.js';
import { librarySources } from './libraries.js';

const header = readFileSync(new URL('Arduino.h', import.meta.url), 'utf8');
const u8g2 = readFileSync(new URL('U8g2lib.h', import.meta.url), 'utf8');
const aliases = [
  'Wire',
  'Adafruit_GFX',
  'Adafruit_SSD1306',
  'Adafruit_ST7735',
  'Adafruit_ST7789',
  'Adafruit_ST77xx',
  'RTClib',
  'SD',
  'SoftwareSerial',
  'HardwareSerial',
  'Audio',
  'SPI',
];
function targetHeader(board, variant) {
  const { flash, psram } = hardware(board, variant);
  const { analog, led, bus, spi, cs, chip } = boards[board];
  const pins = {
    LED_BUILTIN: led,
    SDA: bus[0],
    SCL: bus[1],
    SCK: spi[0],
    MOSI: spi[1],
    MISO: spi[2],
    SS: cs,
  };
  analog.forEach((n, i) => (pins[`A${i}`] = n));
  if (chip) {
    for (const pin of [...boards[board].left, ...boards[board].right])
      if (Number.isInteger(pin)) pins[`D${pin}`] = pin;
  }
  if (!chip) for (let i = 0; i < (boards[board].r4 ? 20 : 14); i++) pins[`D${i}`] = i;
  const defines = chip
    ? [
        'ESP32',
        'ARDUINO_ARCH_ESP32',
        `CONFIG_IDF_TARGET_${chip.replace('-', '')}`,
        `CONFIG_ESPTOOLPY_FLASHSIZE_${flash}MB`,
      ]
    : board === 'uno'
      ? ['ARDUINO_AVR_UNO', 'ARDUINO_ARCH_AVR']
      : [
          board === 'unor4wifi' ? 'ARDUINO_UNOWIFIR4' : 'ARDUINO_UNOR4_MINIMA',
          'ARDUINO_ARCH_RENESAS_UNO',
        ];
  if (psram) defines.push('BOARD_HAS_PSRAM');
  if (board === 'minima') defines.push('ARDUINO_MINIMA');
  return [
    ...defines.map((name) => `#define ${name} 1`),
    ...Object.entries(pins).map(([name, value]) => `constexpr int ${name}=${value};`),
    ...(chip
      ? [
          `#define PINLAB_CHIP "${chip}"`,
          `#define PINLAB_FLASH ${flash}u`,
          `#define PINLAB_PSRAM ${psram}u`,
        ]
      : []),
  ].join('\n');
}
export async function compile(code, board, variant, libraries = []) {
  const files = {
    ...(board === 'unor4wifi' ? { 'Arduino_LED_Matrix.h': '#include "Arduino.h"' } : {}),
    'Target.h': targetHeader(board, variant),
    'Arduino.h': header,
    'U8g2lib.h': u8g2,
    'DFRobotDFPlayerMini.h': `#pragma once
#include "Arduino.h"
constexpr int TimeOut=0, WrongStack=1, DFPlayerCardInserted=2, DFPlayerCardRemoved=3,
  DFPlayerCardOnline=4, DFPlayerUSBInserted=8, DFPlayerUSBRemoved=9;
constexpr int Busy=1, Sleeping=2, SerialWrongStack=3, CheckSumNotMatch=4,
  FileIndexOut=5, FileMismatch=6, Advertise=7;`,
    ...Object.fromEntries(aliases.map((name) => [`${name}.h`, '#include "Arduino.h"'])),
    'sketch.cpp': `#include "Arduino.h"
#line 1 "sketch.ino"
${code}
extern "C" void initSketch() { setup(); }
extern "C" void tick() { loop(); }`,
  };
  const includes = [],
    sources = [];
  function collect(tree, path) {
    for (const [name, data] of Object.entries(tree)) {
      const file = `${path}/${name}`;
      if (typeof data === 'object' && !ArrayBuffer.isView(data)) collect(data, file);
      else if (/\.(cc|cpp|cxx)$/i.test(name)) sources.push(file);
      else if (name.endsWith('.c')) sources.push('-x', 'c', file, '-x', 'c++');
    }
  }
  libraries.forEach((tree, i) => {
    const path = `lib${i}`;
    files[path] = tree;
    includes.push(`-I${path}`);
    collect(tree, path);
  });
  const errors = [];
  try {
    const result = await runClang(
      [
        'clang++',
        // Clang defaults to GNU++17; a global -std=c++17 also applies to -x c.
        ...(sources.includes('c') ? [] : ['-std=c++17']),
        '-I.',
        ...includes,
        '-Os',
        '-fno-exceptions',
        '-mexec-model=reactor',
        '-Wl,--export=initSketch',
        '-Wl,--export=tick',
        'sketch.cpp',
        ...sources,
      ],
      files,
      {
        stderr: (bytes) => {
          if (bytes) errors.push(Buffer.from(bytes));
        },
        fetchProgress() {},
      },
    );
    return result['a.out'];
  } catch (error) {
    throw new Error(Buffer.concat(errors).toString() || error.message);
  }
}
parentPort?.on('message', async ({ code, board, variant, libraries }) => {
  try {
    parentPort.postMessage({
      wasm: await compile(code, board, variant, await librarySources(libraries)),
    });
  } catch (error) {
    parentPort.postMessage({ error: error.message });
  }
});
