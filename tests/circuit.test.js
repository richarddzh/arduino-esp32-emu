import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { circuit, definition, parsePCB, validate, pinRoles } from '../public/circuit.js';
import { example, part } from '../src/examples.js';
import { parseHex } from '../src/hex.js';
import { clockBus } from '../public/clock.js';
import { mediaBus } from '../public/media.js';
import { router } from '../src/routing.js';

test('routing stays straight in free space and takes a short detour around an intervening display', () => {
  const a = { id: 1, x: 0, y: 10, w: 60, h: 60 },
    b = { id: 2, x: 360, y: 10, w: 60, h: 60 };
  const from = { p: a, x: 60, y: 30, side: 'right' },
    to = { p: b, x: 0, y: 30, side: 'left' };
  assert.equal(router([a, b])(from, to, 0).segments.length, 1);
  const screen = { id: 3, x: 160, y: 0, w: 120, h: 100 };
  const { segments } = router([a, screen, b])(from, to, 0);
  assert.ok(segments.every((s) => s.x + s.w <= 160 || s.x >= 280 || s.y + s.h <= 0 || s.y >= 100));
  assert.ok(segments.reduce((length, s) => length + s.w + s.h, 0) <= 420);
  assert.ok(segments.length <= 5);
});

function setup(project) {
  const inputs = new Int32Array(new SharedArrayBuffer((project.parts.length * 3 + 2) * 4));
  const net = circuit(validate(project), inputs);
  function set(index, value) {
    inputs[index] = value;
    Atomics.add(inputs, 0, 1);
  }
  return { net, set };
}
test('DFPlayer requires a card, crossed UART and power; BUSY follows playback independently of speaker', () => {
  const project = example('esp32', 'dfplayer');
  const inputs = new Int32Array(new SharedArrayBuffer(32));
  const events = [];
  const net = circuit(validate(project), inputs);
  const bus = mediaBus(project, net, inputs, (e) => events.push(e));
  const cmd = (op, arg) => bus.dfCommand(16, 17, op, arg);
  assert.equal(bus.dfCommand(17, 16, 0), 0);
  assert.equal(cmd(0), 1);
  assert.equal(net.read(4), 1);
  cmd(6, 40);
  assert.equal(cmd(67), 30);
  cmd(18, 3);
  assert.equal(events.at(-1).file.name, '0003.wav');
  assert.equal(events.at(-1).audible, true);
  assert.equal(net.read(4), 0);
  cmd(14);
  assert.equal(net.read(4), 1);
  cmd(13);
  assert.equal(net.read(4), 0);
  Atomics.store(inputs, 1, events.at(-1).token);
  assert.equal(cmd(100), 3);
  assert.equal(net.read(4), 1);
  project.wires.pop();
  project.wires.push(['m:5', '1:IO2']);
  Atomics.add(inputs, 0, 1);
  net.write(5, 0);
  bus.poll();
  net.write(5, 1);
  bus.poll();
  assert.equal(cmd(76), 4);
  assert.equal(events.at(-1).audible, false);
  assert.equal(net.read(4), 0);
  project.parts[0].demo = false;
  assert.equal(mediaBus(project, net, inputs, () => {}).dfCommand(16, 17, 0), 0);
  project.wires.shift();
  Atomics.add(inputs, 0, 1);
  assert.equal(cmd(0), 0);
});
test('S3 audio shares clocks and needs the external supply return', () => {
  const project = example('esp32s3', 's3audio');
  const { net, set } = setup(project);
  assert.deepEqual(net.amplifiers(6, 4, 5), [1]);
  assert.equal(net.cardId(10), 5);
  set(11, 1221);
  assert.equal(net.microphone(4, 5, 7, false), 1221);
  net.mode(14, 2);
  assert.equal(net.read(14), 1);
  set(16, 1);
  assert.equal(net.read(14), 0);
  project.wires = project.wires.filter((w) => !w.includes('3:GND'));
  assert.deepEqual(setup(project).net.amplifiers(6, 4, 5), []);
});
test('DFPlayer accepts a series resistor on RX in either direction', () => {
  const p = example('minima', 'dfplayer');
  p.parts.push(part('resistor1k', 3, 0, 0));
  p.wires[1] = ['m:3', '3:A'];
  p.wires[2] = ['m:2', '1:TX'];
  assert.equal(setup(p).net.player(2, 3), undefined);
  p.wires.push(['3:B', '1:RX']);
  assert.equal(setup(p).net.player(2, 3), 1);
  p.parts[2].pins.reverse();
  assert.equal(setup(p).net.player(2, 3), 1);
});
test('breadboard columns stop at the trench, rails stay independent, layout survives reload', () => {
  const p = example('esp32', 'breadboard');
  const bb = p.parts[0];
  assert.equal(new Set(bb.pins).size, 400);
  const { net } = setup(JSON.parse(JSON.stringify(p)));
  net.write(2, 1);
  assert.equal(net.lights()[2], 255);
  for (const [end, contact] of [
    [1, 'F12'],
    [1, 'E13'],
    [3, 'B-23'],
    [3, 'T+23'],
  ]) {
    const copy = structuredClone(p);
    copy.wires[end][0] = `1:${contact}`;
    const disconnected = setup(copy).net;
    disconnected.write(2, 1);
    assert.equal(disconnected.lights()[2], 0, contact);
  }
});
test('S3 octal memory blocks reserved GPIO, including prewired projects', () => {
  const p = example('esp32s3', 'blink');
  p.variant = 'N8R16';
  assert.throws(() => setup(p).net.write(35, 1), /占用/);
  p.wires[0][0] = 'm:35';
  assert.throws(() => validate(p), /引脚/);
  p.variant = 'N8R2';
  const { net } = setup(p);
  net.write(35, 1);
  assert.equal(net.lights()[1], 255);
  assert.throws(() => validate({ ...p, variant: 'N99' }), /PSRAM/);
});
test('INMP441 checks channel and signal wiring, MAX98357A needs a speaker and enabled SD', () => {
  const { net, set } = setup(example('esp32', 'inmp'));
  set(2, 1960);
  assert.equal(net.microphone(4, 5, 18, 0), 1960);
  assert.equal(net.microphone(4, 5, 18, 1), -1);
  assert.equal(net.microphone(5, 4, 18, 0), -1);
  const p = example('esp32s3', 'media');
  assert.deepEqual(setup(p).net.amplifiers(17), [3]);
  p.wires.push(['3:SD', 'm:GND']);
  assert.deepEqual(setup(p).net.amplifiers(17), []);
  p.wires.splice(-2);
  assert.deepEqual(setup(p).net.amplifiers(17), []);
});
test('Minima duplicated I2C headers and 14-bit conversion share physical ADC inputs', () => {
  const p = example('minima');
  p.wires[2][0] = 'm:SCL';
  p.wires[3][0] = 'm:SDA';
  assert.deepEqual(setup(p).net.i2c('oled'), [1]);
  assert.deepEqual(pinRoles('minima', 'SDA'), pinRoles('minima', 18));
  const { net, set } = setup(example('minima', 'analog'));
  set(2, 16383);
  assert.equal(net.adc(14), 1023);
  net.resolution(12);
  assert.equal(net.adc(14), 4095);
  net.resolution(14);
  assert.equal(net.adc(14), 16383);
});
test('R4 WiFi Qwiic contacts are separate from Wire on A4/A5', () => {
  const p = example('unor4wifi');
  p.wires.splice(0, 4, ['m:GND5', '1:GND'], ['m:3V3_2', '1:VCC'], ['m:26', '1:SCL'], ['m:27', '1:SDA']);
  const { net } = setup(p);
  assert.deepEqual(net.i2c('oled'), []);
  assert.deepEqual(net.i2c('oled', true), [1]);
});
test('ST7735 requires SPI directions and follows its BLK contact', () => {
  const p = example('esp32', 'tft');
  p.wires[7][0] = 'm:25';
  const { net } = setup(p);
  assert.deepEqual(net.tft(5, 16, 17, 23, 18), [{ id: 1, brightness: 0 }]);
  net.pwm(25, 140);
  assert.deepEqual(net.tft(5, 16, 17, 23, 18), [{ id: 1, brightness: 140 }]);
  assert.deepEqual(net.tft(5, 16, 17, 18, 23), []);
});
test('DS3231 breakout routes the second header and EEPROM wraps inside 32-byte pages', () => {
  const p = example('esp32', 'ds3231');
  p.wires.forEach((w) => (w[1] += '2'));
  const { net } = setup(p);
  const saved = [];
  const bus = clockBus(p, net, (id, bytes) => saved.push([id, bytes]));
  const send = (...bytes) => bus.transmit(false, 0x57, Uint8Array.from(bytes));
  assert.equal(bus.transmit(false, 0x68, Uint8Array.of(0)), 0);
  assert.equal(bus.receive(false, 0x68, new Uint8Array(7)), 7);
  assert.equal(send(0x0f, 0xff, 0xab, 0xcd), 0);
  assert.equal(saved[0][1][4095], 0xab);
  assert.equal(saved[0][1][4064], 0xcd);
  send(0x0f, 0xff);
  const pair = new Uint8Array(2);
  assert.equal(bus.receive(false, 0x57, pair), 2);
  assert.deepEqual([...pair], [0xab, 0xff]);
  assert.equal(bus.transmit(false, 0x56, new Uint8Array()), 2);
});
test('RTC keeps time without VCC and Wire exposes oscillator status and BCD time', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 1, 1) });
  const p = example('uno', 'ds3231');
  const bus = () =>
    clockBus(
      p,
      setup(p).net,
      () => {},
      (id, offset) => {
        p.parts[0].clockOffset = offset;
      },
    );
  const rtc = bus();
  const send = (...bytes) => rtc.transmit(false, 0x68, Uint8Array.from(bytes));
  assert.equal(rtc.lostPower(false), true);
  assert.equal(send(0, 0x59, 0x59, 0x23, 1, 0x28, 0x02, 0x36), 0);
  assert.equal(rtc.lostPower(false), false);
  const [power] = p.wires.splice(1, 1);
  assert.equal(bus().now(false), 0);
  t.mock.timers.tick(2000);
  p.wires.push(power);
  const rebooted = bus();
  assert.equal(rebooted.now(false), Date.UTC(2036, 1, 29, 0, 0, 1) / 1000);
  const bytes = new Uint8Array(7);
  rebooted.receive(false, 0x68, bytes);
  assert.equal(bytes[0], 1);
  assert.equal(bytes[4], 0x29);
});
test('three-pin switch needs power and supports both output polarities', () => {
  for (const activeLow of [false, true]) {
    const project = example('esp32', 'pushbutton');
    project.parts[0].activeLow = activeLow;
    const { net, set } = setup(project);
    assert.equal(net.read(4), Number(activeLow));
    set(1, 1);
    assert.equal(net.read(4), Number(!activeLow));
    project.wires.splice(1, 1);
    const unpowered = setup(project);
    unpowered.set(1, 1);
    assert.equal(unpowered.net.read(4), 0);
  }
});
test('MX keys close their own contacts independently and in combination', () => {
  const p = example('esp32', 'mx');
  const { net, set } = setup(p);
  net.mode(4, 2);
  net.mode(5, 2);
  for (const [mask, expected] of [
    [0, [1, 1]],
    [1, [0, 1]],
    [3, [0, 0]],
    [2, [1, 0]],
    [0, [1, 1]],
  ]) {
    set(1, mask);
    assert.deepEqual([net.read(4), net.read(5)], expected);
  }
  assert.throws(() => definition({ ...p.parts[0], pairs: ['AB', 'CZ'] }), /触点/);
});
test('both OLED outlines accept identical bus wiring', () => {
  const p = example('minima');
  p.parts[0] = part('oledSlot', 1, 0, 0);
  assert.deepEqual(setup(p).net.i2c('oled'), [1]);
});
for (const board of ['uno', 'esp32']) {
  test(`${board}: active-low key and disconnected LED`, () => {
    const p = example(board);
    const { net, set } = setup(p);
    const key = board === 'uno' ? 2 : 4,
      led = board === 'uno' ? 13 : 2;
    net.mode(key, 2);
    assert.equal(net.read(key), 1);
    set(4, 1);
    assert.equal(net.read(key), 0);
    net.write(led, 1);
    assert.equal(net.lights()[3], 255);
    set(4, 0);
    assert.equal(net.read(key), 1);
    p.wires.pop();
    const other = setup(p).net;
    other.write(led, 1);
    assert.equal(other.lights()[3], 0);
    assert.equal(other.lights().builtin, 255);
  });
  test(`${board}: bus wiring and analog input`, () => {
    const p = example(board);
    assert.deepEqual(setup(p).net.i2c('oled'), [1]);
    p.wires.splice(2, 1);
    assert.deepEqual(setup(p).net.i2c('oled'), []);
    const { net, set } = setup(example(board, 'analog'));
    set(2, 813);
    assert.equal(net.adc(board === 'uno' ? 14 : 36), 813);
  });
}
test('KiCad same-net pads route output and ground without cross-connecting them', () => {
  const p = example('uno', 'blink');
  const board = parsePCB(
    readFileSync(new URL('../examples/bridge.kicad_pcb', import.meta.url), 'utf8'),
    'Bridge',
  );
  p.parts.push({ ...board, id: 2, x: 10, y: 10 });
  p.wires = [
    ['m:13', '2:J1.1 SIGNAL'],
    ['2:J2.1 SIGNAL', '1:A'],
    ['m:GND', '2:J2.2 GND'],
    ['2:J1.2 GND', '1:K'],
  ];
  const { net } = setup(p);
  net.write(13, 1);
  assert.equal(net.lights()[1], 255);
  net.write(13, 0);
  assert.equal(net.lights()[1], 0);
  assert.throws(() => parsePCB('(kicad_pcb (footprint)', 'Broken'));
});
test('custom XOR: truth table, power and combinational feedback', () => {
  const xor = JSON.parse(readFileSync(new URL('../examples/xor.json', import.meta.url)));
  const p = {
    board: 'uno',
    code: '',
    parts: [{ ...xor, id: 1, x: 0, y: 0 }],
    wires: [
      ['1:GND', 'm:GND'],
      ['1:A', 'm:3'],
      ['1:B', 'm:4'],
      ['1:Y', 'm:5'],
    ],
  };
  const off = setup(p).net;
  off.write(3, 1);
  assert.equal(off.read(5), 0);
  p.wires.push(['1:VCC', 'm:5V']);
  const { net } = setup(p);
  for (let i = 0; i < 4; i++) {
    net.write(3, i >> 1);
    net.write(4, i & 1);
    assert.equal(net.read(5), Number(i === 1 || i === 2));
  }
  p.wires.push(['1:Y', '1:A']);
  assert.throws(() => setup(p).net.read(5), /反馈环/);
  assert.throws(() => definition({ ...xor, table: '01' }), /真值表/);
});
test('invalid imported endpoints, pin aliases and Intel HEX are rejected', () => {
  const p = example('esp32');
  p.wires.push(['m:999', '1:VCC']);
  assert.throws(() => validate(p), /引脚/);
  assert.throws(() => definition({ name: 'K', model: 'key', pins: ['A', 'A'] }));
  assert.throws(() => parseHex(':02000000FFCF00\n:00000001FF'), /校验和/);
  assert.throws(() => parseHex(':020000040001F9\n:02000000FFCF30\n:00000001FF'), /Flash/);
});
