import { circuit } from './circuit.js';
import { colorDisplay } from './tft.js';
import { clockBus } from './clock.js';

self.onmessage = async ({ data: { project, wasm, inputs } }) => {
  const net = circuit(project, inputs);
  const writes = new Map();
  const clock = clockBus(project, net, (id, bytes) => writes.set(id, bytes));
  const tft = colorDisplay(net, 'tft');
  const st7789 = colorDisplay(net, 'st7789');
  const canvas = new OffscreenCanvas(128, 64);
  const ctx = canvas.getContext('2d');
  const decoder = new TextDecoder();
  let x = 0,
    y = 0,
    size = 1,
    card = false,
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
  const lab = {
    ...net,
    i2cTransfer(secondary, address, ptr, len, read) {
      const bytes = new Uint8Array(memory.buffer, ptr, len);
      return read ? clock.receive(secondary, address, bytes) : clock.transmit(secondary, address, bytes);
    },
    rtcOutput: clock.output,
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
      const bytes = new Uint8Array(memory.buffer, ptr);
      const end = bytes.subarray(0, 65536).indexOf(0);
      if (end < 0) throw Error('字符串过长或没有结束符');
      const text = decoder.decode(bytes.subarray(0, end));
      if (channel === 2) return tft.print(text);
      if (channel === 3) return st7789.print(text);
      if (!channel) {
        serial = (serial + text).slice(-8192);
        if (performance.now() - last > 32) flush();
        return;
      }
      ctx.font = `${size * 10}px monospace`;
      for (const c of text) {
        if (c === '\n' || x + 6 * size > 128) {
          x = 0;
          y += 10 * size;
        }
        if (c === '\n') continue;
        ctx.fillText(c, x, y);
        x += 6 * size;
      }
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
      if (kind === 3) return net.i2c('rtc', arg).length ? Math.floor(Date.now() / 1000) : 0;
      if (kind === 4) card = net.card(arg);
      if (kind === 6) return net.i2c('pcf').length > 0;
      if (kind === 7) return net.i2c('pcf').length ? Math.floor(Date.now() / 1000) : 0;
      return card;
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
