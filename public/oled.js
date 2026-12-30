// SSD1306 page RAM: each data byte represents eight vertical pixels.
export function oledBus(net) {
  const displays = new Map();
  function transmit(secondary, bytes) {
    const ids = net.i2c('oled', secondary);
    for (const id of ids) {
      if (!displays.has(id)) displays.set(id, controller());
      displays.get(id).write(bytes);
    }
    return ids.length ? 0 : 2;
  }
  function flush(frames) {
    for (const [id, display] of displays) {
      const image = display.frame();
      if (image) frames.set(id, image);
    }
  }
  return { transmit, flush };
}

function controller() {
  const ram = new Uint8Array(1024);
  let x = 0,
    page = 0,
    left = 0,
    right = 127,
    top = 0,
    bottom = 7,
    mode = 2;
  let enabled = false,
    inverted = false,
    dirty = false,
    pending = 0,
    op,
    args;
  function command(byte) {
    if (pending) {
      args.push(byte);
      if (--pending) return;
      if (op === 0x20) mode = args[0];
      if (op === 0x21) {
        left = x = args[0] & 127;
        right = args[1] & 127;
      }
      if (op === 0x22) {
        top = page = args[0] & 7;
        bottom = args[1] & 7;
      }
    } else if (byte <= 15) x = (x & 0xf0) | byte;
    else if (byte <= 31) x = (x & 15) | ((byte & 15) << 4);
    else if (byte >= 0xb0 && byte <= 0xb7) page = byte & 7;
    else if (byte === 0xae || byte === 0xaf) {
      enabled = byte === 0xaf;
      dirty = true;
    } else if (byte === 0xa6 || byte === 0xa7) {
      inverted = byte === 0xa7;
      dirty = true;
    } else {
      op = byte;
      args = [];
      if (byte === 0x21 || byte === 0x22) pending = 2;
      if ([0x20, 0x81, 0x8d, 0xa8, 0xd3, 0xd5, 0xd9, 0xda, 0xdb].includes(byte)) pending = 1;
    }
  }
  function data(byte) {
    if (x < 128) ram[page * 128 + x] = byte;
    dirty = true;
    if (mode === 2) x = (x + 1) & 127;
    else if (mode === 1) {
      if (++page > bottom) {
        page = top;
        if (++x > right) x = left;
      }
    } else if (++x > right) {
      x = left;
      if (++page > bottom) page = top;
    }
  }
  return {
    write(bytes) {
      let i = 0;
      while (i < bytes.length) {
        const control = bytes[i++];
        const end = control & 0x80 ? Math.min(i + 1, bytes.length) : bytes.length;
        while (i < end) (control & 0x40 ? data : command)(bytes[i++]);
      }
    },
    frame() {
      if (!dirty) return;
      dirty = false;
      const image = new ImageData(128, 64);
      if (enabled)
        for (let i = 0; i < ram.length; i++) {
          for (let bit = 0; bit < 8; bit++) {
            if (Boolean(ram[i] & (1 << bit)) === inverted) continue;
            const pixel = (i >> 7) * 1024 + bit * 128 + (i & 127);
            image.data.set([185, 245, 255, 255], pixel * 4);
          }
        }
      return image;
    },
  };
}
