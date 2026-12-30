function rgb565(value) {
  const r = (value >> 11) & 31,
    g = (value >> 5) & 63,
    b = value & 31;
  return `rgb(${(r * 255) / 31},${(g * 255) / 63},${(b * 255) / 31})`;
}

export function colorDisplay(net, model) {
  const portrait = model === 'st7789';
  const width = portrait ? 240 : 160,
    height = portrait ? 320 : 128;
  const ctx = new OffscreenCanvas(width, height).getContext('2d');
  const rotations = [
    [1, 0, 0, 1, 0, 0],
    [0, 1, -1, 0, width, 0],
    [-1, 0, 0, -1, width, height],
    [0, -1, 1, 0, 0, height],
  ];
  let pins,
    dirty = false,
    rotation = 0,
    x = 0,
    y = 0,
    size = 1,
    ink = '#fff';
  const backlights = new Map();
  ctx.textBaseline = 'top';
  function draw(op, u, v, a, b, color) {
    switch (op) {
      case 0:
        pins = [u, v, a, b, color, model];
        if (!net.tft(...pins).length)
          throw Error(`${portrait ? 'ST7789' : 'ST7735'} 未连接：检查电源、SCL/SDA、RESET、DC/A0、CS`);
        draw(1, 0);
        return;
      case 1:
        rotation = (u + (portrait ? 0 : 3)) % 4;
        ctx.setTransform(...rotations[rotation]);
        return;
      case 7:
        x = u;
        y = v;
        return;
      case 8:
        size = Math.max(1, Math.min(12, u));
        return;
      case 9:
        ink = rgb565(color);
        return;
      case 10:
        throw Error(`ST7789 初始化尺寸 ${u}×${v} 不匹配，请使用 init(240, 320) 后再设置旋转`);
    }
    ctx.fillStyle = ctx.strokeStyle = rgb565(color);
    if (op === 2) ctx.fillRect(u, v, a, b);
    else if (op === 3) ctx.strokeRect(u + 0.5, v + 0.5, a - 1, b - 1);
    else {
      ctx.beginPath();
      if (op === 4) {
        ctx.moveTo(u + 0.5, v + 0.5);
        ctx.lineTo(a + 0.5, b + 0.5);
      } else ctx.arc(u, v, Math.max(0, a), 0, Math.PI * 2);
      if (op === 5) ctx.fill();
      else ctx.stroke();
    }
    dirty = true;
  }
  function print(text) {
    ctx.fillStyle = ink;
    ctx.font = `${10 * size}px monospace`;
    for (const c of text) {
      if (c === '\n' || x + 6 * size > (rotation % 2 ? height : width)) {
        x = 0;
        y += 10 * size;
      }
      if (c === '\n') continue;
      ctx.fillText(c, x, y);
      x += 6 * size;
    }
    dirty = true;
  }
  function flush(frames) {
    if (!pins) return;
    for (const { id, brightness } of net.tft(...pins)) {
      if (!dirty && backlights.get(id) === brightness) continue;
      backlights.set(id, brightness);
      const frame = ctx.getImageData(0, 0, width, height);
      if (brightness !== 255)
        for (let i = 3; i < frame.data.length; i += 4) frame.data[i] *= brightness / 255;
      frames.set(id, frame);
    }
    dirty = false;
  }
  return { draw, print, flush };
}
