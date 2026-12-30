import { circuit } from './circuit.js';
import { colorDisplay } from './tft.js';
import { clockBus } from './clock.js';
import { mediaBus } from './media.js';
import { oledBus } from './oled.js';
import { serialQueue } from './serial.js';

self.onmessage = async ({ data: { project, wasm, inputs, rx } }) => {
  const queue = serialQueue(rx);
  const net = circuit(project, inputs);
  const oled = oledBus(net);
  const media = mediaBus(project, net, inputs, (playback) => postMessage({ playback }));
  const writes = new Map();
  const clock = clockBus(
    project,
    net,
    (id, bytes) => writes.set(id, bytes),
    (id, offset) => postMessage({ adjustment: [id, offset] }),
  );
  const tft = colorDisplay(net, 'tft');
  const st7789 = colorDisplay(net, 'st7789');
  const canvas = new OffscreenCanvas(128, 64);
  const ctx = canvas.getContext('2d');
  const decoder = new TextDecoder();
  let x = 0,
    y = 0,
    size = 1,
    serial = '',
    last = 0,
    start,
    memory;
  const frames = new Map(),
    rows = new Map(),
    sounds = new Map();
  ctx.fillStyle = '#b9f5ff';
  ctx.textBaseline = 'top';
  function flush() {
    media.poll();
    oled.flush(frames);
    tft.flush(frames);
    st7789.flush(frames);
    postMessage({
      lights: net.lights(),
      signals: net.signals(),
      serial,
      frames: [...frames],
      rows: [...rows],
      sounds: [...sounds],
      writes: [...writes],
    });
    frames.clear();
    rows.clear();
    sounds.clear();
    writes.clear();
    serial = '';
    last = performance.now();
  }
  function string(ptr) {
    const bytes = new Uint8Array(memory.buffer, ptr);
    const end = bytes.subarray(0, 65536).indexOf(0);
    if (end < 0) throw Error('字符串过长或没有结束符');
    return decoder.decode(bytes.subarray(0, end));
  }
  function advance(c) {
    return (/[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff01-\uff60]/u.test(c) ? 12 : 6) * size;
  }
  const lab = {
    ...net,
    oledWidth: ptr => Array.from(string(ptr)).reduce((width,c)=>width+advance(c),0),
    dfCommand: media.dfCommand,
    tfOpen: (ptr) => media.open(string(ptr)),
    tfRead: media.read,
    audioFile: (b, l, d, ptr, v) => media.audioFile(b, l, d, ptr ? string(ptr) : null, v),
    i2cTransfer(secondary, address, ptr, len, read) {
      const bytes = new Uint8Array(memory.buffer, ptr, len);
      if (address === 0x3c) return read ? 0 : oled.transmit(secondary, bytes);
      return read ? clock.receive(secondary, address, bytes) : clock.transmit(secondary, address, bytes);
    },
    rtcOutput: clock.output,
    adjustClock: clock.adjust,
    serialInput: (consume) => (consume ? queue.read() : queue.available()),
    micros: () => Math.floor((performance.now() - start) * 1000) >>> 0,
    tftDraw: tft.draw,
    st7789Draw: st7789.draw,
    time: () => performance.now() - start,
    wait(ms) {
      const end = performance.now() + (ms >>> 0);
      do {
        if (performance.now() - last >= 16 || ms >= 16) flush();
        Atomics.wait(inputs, inputs.length - 1, 0, Math.min(32, Math.max(0, end - performance.now())));
      } while (performance.now() < end);
    },
    print(channel, ptr) {
      const text = string(ptr);
      if (channel === 2) return tft.print(text);
      if (channel === 3) return st7789.print(text);
      if (!channel) {
        serial = (serial + text).slice(-8192);
        if (performance.now() - last > 32) flush();
        return;
      }
      ctx.font = `${size * 10}px monospace`;
      for (const c of text) {
        const width = advance(c);
        if (c === '\n' || x + width > 128) {
          x = 0;
          y += 10 * size;
        }
        if (c === '\n') continue;
        ctx.fillText(c, x, y);
        x += width;
      }
    },
    oledRect(x, y, w, h, color) {
      if (!color) return ctx.clearRect(x, y, w, h);
      ctx.save();
      ctx.fillStyle = '#b9f5ff';
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    },
    screen(op, a, b, c) {
      switch (op) {
        case 0:
          ctx.clearRect(0, 0, 128, 64);
          break;
        case 1:
          x = a;
          y = b;
          break;
        case 2:
          size = Math.max(1, Math.min(8, a));
          break;
        case 3:
          ctx.fillStyle = a ? '#b9f5ff' : '#000';
          break;
        case 4:
          for (const id of net.i2c('oled', a)) frames.set(id, ctx.getImageData(0, 0, 128, 64));
          break;
        case 5:
          net.setBus(a, b);
          break;
        case 6:
          ctx.save();
          ctx.fillStyle = c ? '#b9f5ff' : '#000';
          ctx.fillRect(a, b, 1, 1);
          ctx.restore();
          break;
        case 7:
          if (b >= 0 && b < 8) for (const id of net.devices('matrix', [a])) rows.set(`${id}:${b}`, c);
          break;
        case 8:
          if (project.board === 'unor4wifi' && a >= 0 && a < 8) rows.set(`m:${a}`, b);
          break;
      }
    },
    device(kind, arg) {
      if (kind === 1) return net.i2c('oled', arg).length > 0;
      if (kind === 2) return net.i2c('rtc', arg).length > 0;
      if (kind === 3) return clock.now(arg);
      if (kind === 8) return clock.lostPower(arg);
      if (kind === 4) return media.mount(arg);
      if (kind === 6) return net.i2c('pcf').length > 0;
      if (kind === 7) return net.i2c('pcf').length ? Math.floor(Date.now() / 1000) : 0;
      return 0;
    },
    sound(pin, hz, ms) {
      for (const id of net.amplifiers(pin)) sounds.set(id, { hz, ms });
    },
  };
  try {
    const { instance } = await WebAssembly.instantiate(wasm, {
      lab,
      wasi_snapshot_preview1: { fd_close: () => 8, fd_seek: () => 8, fd_write: () => 8 },
    });
    memory = instance.exports.memory;
    start = performance.now();
    instance.exports._initialize();
    instance.exports.initSketch();
    while (true) {
      instance.exports.tick();
      if (performance.now() - last >= 16) flush();
      Atomics.wait(inputs, inputs.length - 1, 0, 1);
    }
  } catch (error) {
    postMessage({ error: error.message });
  }
};
