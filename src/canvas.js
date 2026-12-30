import { boards, endpoint, hardware, pinRoles, caps, layouts, keyColors } from '../public/circuit.js';
import { boardArt } from './board.js';
import { breadboard, componentArt } from './components.js';
import { labelLayout } from './labels.js';

const $ = (s) => document.querySelector(s);
const viewport = $('#viewport'),
  scene = $('#scene');
const colors = ['#008258', '#cf6500', '#7435ce', '#006dc7', '#cd1267'];
const ns = 'http://www.w3.org/2000/svg';
const measure = document.createElement('canvas').getContext('2d');
measure.font = 'bold 19px Consolas, monospace';
function labelWidth(p) {
  return Math.ceil(Math.max(...p.pins.map((name) => measure.measureText(name).width))) + 10;
}
export function size(p) {
  if (p.id === 'm' && boards[p.board].r4) return [420, 328];
  if (p.id === 'm' && p.board === 'c3zero') return [230, 282];
  if (p.id === 'm')
    return boards[p.board].uno ? [396, 294] : [254, boards[p.board].chip === 'ESP32-S3' ? 507 : 360];
  if (p.model === 'breadboard') return [734, 434];
  const width = labelWidth(p);
  switch (p.model) {
    case 'tft':
      return [Math.max(396, 345 + width), 234];
    case 'st7789':
      return [342, Math.max(562, width + 494)];
    case 'ds3231':
      return [Math.max(252, width * 4 + 20), 398];
    case 'amp':
      return [Math.max(254, 4 * width + 25), 274];
    case 'dfplayer':
      return [Math.max(344, 2 * width + 188), 344];
    case 'speaker':
      return [Math.max(194, width + 164), 139];
    case 'inmp':
      return [Math.max(226, width * 2 + 126), 216];
    case 'inmpV829':
      return [Math.max(232, width * 3 + 60), 232];
    case 'pcf':
      return [Math.max(284, width + 208), 201];
    case 'sd':
      return [Math.max(280, width + 213), 190];
    case 'pcb':
      return [Math.max(230, width + 60), 48 + p.pins.length * 26];
    case 'key':
    case 'button':
      return [Math.max(152, width + 138), 102];
    case 'oled':
      return [Math.max(270, 4 * width + 68), 265];
    case 'oledSlot':
      return [Math.max(299, 4 * width + 98), 275];
    case 'led':
      return [Math.max(84, width * 2 + 12), 134];
    case 'stick':
      return [Math.max(302, width + 264), 230];
    case 'pushbutton':
      return [Math.max(255, width + 202), 200];
    case 'mx':
      return [Math.max(160, layouts[p.layout].cols * 132 + 24), p.layout === '2×2' ? 362 : 230];
    default:
      return [Math.max(234, width + 192), Math.max(152, 48 + p.pins.length * 26)];
  }
}
function element(parent, tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}
function place(el, x, y) {
  el.style.left = x + 'px';
  el.style.top = y + 'px';
}
function wireColor(wire, i) {
  if (wire.some((e) => /^(m:GND|\d+:[TB]-\d)/.test(e))) return '#38475b';
  if (wire.some((e) => /^m:(VIN|3V3|5V)/.test(e))) return '#dc243a';
  return colors[i % colors.length];
}

function route(start, end, i) {
  const [a, b] = start.side === 'hole' || end.p.id === 'm' ? [end, start] : [start, end];
  const x = a.x + a.p.x,
    y = a.y + a.p.y,
    u = b.x + b.p.x,
    v = b.y + b.p.y;
  const gap = 22 + (i % 6) * 8;
  const exit = (point, px, py) => {
    const [w, h] = size(point.p);
    if (point.side === 'left') return [point.p.x - gap, py];
    if (point.side === 'right') return [point.p.x + w + gap, py];
    if (point.side === 'top') return [px, point.p.y - gap];
    if (point.side === 'bottom') return [px, point.p.y + h + gap];
    return [px, py];
  };
  if (a.side === 'hole') return `M${x} ${y}Q${(x + u) / 2} ${Math.min(y, v) - 38} ${u} ${v}`;
  const [sx, sy] = exit(a, x, y),
    [ex, ey] = exit(b, u, v);
  const [aw, ah] = size(a.p),
    [, bh] = size(b.p);
  const across = a.side === 'left' ? u > x : a.side === 'right' ? u < x : false;
  const around = a.side === 'top' ? v > y : a.side === 'bottom' ? v < y : false;
  const entry = b.side === 'left' ? x > u : b.side === 'right' ? x < u : false;
  const from = `M${x} ${y}L${sx} ${sy}`,
    to = `L${ex} ${ey}L${u} ${v}`;
  const below = a.p.y + ah + gap;
  if (b.side === 'hole') {
    const track = around ? a.p.x + aw + gap : sx;
    const bend = a.p.y + ah < b.p.y ? Math.min(b.p.y - 10, below) : sy;
    const offset = b.y > 100 ? (b.y === 108 ? -11 : 11) : 0;
    return `${from}H${track}V${bend}H${u + offset}V${v}${to}`;
  }
  if (entry) {
    const bottom = Math.max(b.p.y + bh, a.p.y + ah) + gap;
    const track = around ? a.p.x + aw + gap : sx;
    return `${from}H${track}V${bottom}H${ex}${to}`;
  }
  if (b.side === 'top' || b.side === 'bottom') {
    const track = around ? (u > x ? Math.min(a.p.x + aw + gap, b.p.x - 10) : a.p.x - gap) : sx;
    const bend = across ? (b.side === 'top' ? Math.min(ey, a.p.y - gap) : Math.max(ey, below)) : ey;
    const lane = b.p.x - gap;
    if (bend === ey) return `${from}H${track}V${bend}H${ex}${to}`;
    return `${from}H${track}V${bend}H${lane}V${ey}H${ex}${to}`;
  }
  if (across || around) {
    const track = around ? (u > x ? a.p.x + aw + gap : a.p.x - gap) : sx;
    return `${from}H${track}V${across ? below : sy}H${ex}${to}`;
  }
  const mid = sx + (ex - sx) * (0.28 + (i % 4) * 0.14);
  return `${from}H${mid}V${ey}${to}`;
}

export function workspace(get, checkpoint, save, setInput, chooseCard) {
  let zoom = 1,
    tx = 0,
    ty = 0,
    drag,
    pending,
    selected,
    points = new Map();
  function transform() {
    scene.style.setProperty('--legend', `${Math.max(16, Math.min(19, 13 / zoom))}px`);
    scene.style.transform = `translate(${tx}px,${ty}px) scale(${zoom})`;
    $('#percent').textContent = Math.round(zoom * 100) + '%';
  }
  function fit() {
    let left = 0,
      top = 0,
      right = 800,
      bottom = 580;
    for (const p of [...get().parts, boardPart()]) {
      const [w, h] = size(p);
      left = Math.min(left, p.x - 35);
      top = Math.min(top, p.y - 78);
      right = Math.max(right, p.x + w + 74);
      bottom = Math.max(bottom, p.y + h + 84);
    }
    zoom = Math.min(viewport.clientWidth / (right - left), viewport.clientHeight / (bottom - top), 1.6);
    tx = (viewport.clientWidth - (left + right) * zoom) / 2;
    ty = (viewport.clientHeight - (top + bottom) * zoom) / 2;
    transform();
  }
  function freeSpace(w, h) {
    const boxes = [boardPart(), ...get().parts].map((p) => {
      const [width, height] = size(p);
      return { x: p.x, y: p.y, right: p.x + width, bottom: p.y + height };
    });
    const x = 36;
    let y = Math.max(...boxes.map((b) => b.bottom)) + 78;
    for (const row of [66, ...boxes.map((b) => b.bottom + 78)].sort((a, b) => a - b)) {
      for (const col of [x, ...boxes.map((b) => b.right + 52)].sort((a, b) => a - b)) {
        if (col + w > Math.max(800, ...boxes.map((b) => b.right))) continue;
        if (
          boxes.every(
            (b) =>
              col + w + 45 <= b.x || col >= b.right + 45 || row + h + 70 <= b.y || row >= b.bottom + 70,
          )
        )
          return { x: col, y: row };
      }
    }
    return { x, y };
  }
  function scale(k, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
    const next = Math.max(0.1, Math.min(4, zoom * k));
    tx = x - ((x - tx) * next) / zoom;
    ty = y - ((y - ty) * next) / zoom;
    zoom = next;
    transform();
  }
  $('#fit').onclick = fit;
  $('#plus').onclick = () => scale(1.2);
  $('#minus').onclick = () => scale(1 / 1.2);
  viewport.onwheel = (e) => {
    e.preventDefault();
    const r = viewport.getBoundingClientRect();
    scale(e.deltaY > 0 ? 1 / 1.1 : 1.1, e.clientX - r.left, e.clientY - r.top);
  };
  let screenWidth = viewport.clientWidth,
    screenHeight = viewport.clientHeight;
  new ResizeObserver(() => {
    if (window.matchMedia('print').matches) return;
    if (viewport.clientWidth === screenWidth && viewport.clientHeight === screenHeight) return;
    screenWidth = viewport.clientWidth;
    screenHeight = viewport.clientHeight;
    fit();
  }).observe(viewport);
  function select(target) {
    selected = target;
    pending = null;
    $('#hint').textContent = '';
    scene
      .querySelectorAll('.selected,.pending')
      .forEach((el) => el.classList.remove('selected', 'pending'));
    target?.el.classList.add('selected');
    $('#remove').disabled = !target;
  }
  function connect(id, el) {
    if (!pending) {
      select(null);
      pending = id;
      el.classList.add('pending');
      $('#hint').textContent = `${el.title} → 选择另一引脚 · Esc 取消`;
      return;
    }
    const project = get();
    if (pending !== id && !project.wires.some((w) => w.includes(pending) && w.includes(id))) {
      checkpoint();
      project.wires.push([pending, id]);
      save();
    }
    render();
  }
  const info = $('#wireInfo');
  const hideInfo = () => {
    info.textContent = '';
  };
  function pin(parent, p, id, label, x, y, side, group) {
    const el = element(parent, 'button', 'pin ' + side);
    el.title = p.name + ' · ' + label;
    el.setAttribute('aria-label', el.title);
    el.dataset.endpoint = id;
    if (!group) {
      const text = element(el, 'span', '', label);
      if (['VIN', 'VCC', '5V', '3V3', 'VDD', 'V+'].includes(label)) text.classList.add('vcc');
      if (label === 'GND' || label === 'G−') text.classList.add('gnd');
    }
    function highlight(enabled) {
      if (group)
        for (const name of group) points.get(`${p.id}:${name}`).el.classList.toggle('common', enabled);
      if (!enabled) return hideInfo();
      const details = [];
      if (p.model === 'tft' || p.model === 'st7789') {
        details.push(
          [
            '地',
            '电源',
            'SPI 时钟 SCK',
            'SPI 数据 MOSI',
            '复位',
            '数据 / 命令 DC',
            '片选 CS',
            '背光 PWM',
          ][p.pins.indexOf(label)],
        );
      }
      if (group) details.push(`${group[0]} ↔ ${group.at(-1)}`);
      if (p.id === 'm') {
        const number = /^m:\d+$/.test(id);
        const value = number ? Number(id.slice(2)) : id.slice(2);
        if (number && !boards[p.board].r4)
          details.push(boards[p.board].uno ? `D${value}` : `GPIO ${value}`);
        details.push(...pinRoles(p.board, value).filter((role) => role !== label));
      }
      info.textContent = [el.title, ...details].join(' · ');
    }
    el.onpointerenter = () => highlight(true);
    el.onpointerleave = el.onblur = () => highlight(false);
    el.onfocus = () => {
      if (el.matches(':focus-visible')) highlight(true);
    };
    place(el, x, y);
    points.set(id, { p, x, y, el, side });
    el.onclick = () => connect(id, el);
    return el;
  }
  function boardPart() {
    const project = get();
    const board = project.board;
    return {
      id: 'm',
      board,
      name: boards[board].name,
      ...(project.position ||
        (boards[board].uno ? { x: 32, y: 135 } : { x: 61, y: board === 's3dual' ? 106 : 85 })),
    };
  }
  function partBox(p, w, h) {
    const el = element($('#parts'), 'div', `part ${p.model || 'mcu'}`);
    el.id = `part-${p.id}`;
    el.dataset.ref = p.id === 'm' ? 'MCU' : `U${p.id}`;
    place(el, p.x, p.y);
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.ondblclick = (e) => {
      if (e.target.closest('button,input')) return;
      const box = viewport.getBoundingClientRect();
      const x = (e.clientX - box.left - tx) / zoom,
        y = (e.clientY - box.top - ty) / zoom;
      zoom = Math.max(1.35, zoom);
      tx = box.width / 2 - x * zoom;
      ty = box.height / 2 - y * zoom;
      transform();
    };
    el.onpointerdown = (e) => {
      if (e.target.closest('button,input')) return;
      select(p.id === 'm' ? null : { p, el });
      startDrag(e, p, el);
    };
    return el;
  }
  function drawClock(el, p, w) {
    const flip = element(el, 'button', 'flip');
    const update = () => {
      el.classList.toggle('flipped', !!p.flipped);
      flip.textContent = p.flipped ? '查看芯片面' : '查看电池面';
      for (const name of p.pins) {
        const pt = points.get(`${p.id}:${name}`);
        pt.x = p.flipped ? w - pt.front : pt.front;
        place(pt.el, pt.x, pt.y);
      }
    };
    p.pins.forEach((name, i) => {
      const top = i >= 6;
      const slot = [5, 4, 2, 3, 1, 0, 3, 2, 0, 1][i];
      const x = w / 2 + (slot - (top ? 1.5 : 2.5)) * (top ? 44 : 38);
      const id = endpoint(p, i);
      const contact = pin(
        el,
        p,
        id,
        top ? name.replace(/2$/, '') : name,
        x,
        top ? 17 : 384,
        top ? 'top' : 'bottom',
      );
      contact.title += top ? ' · 扩展排针' : ' · 主排针';
      contact.setAttribute('aria-label', contact.title);
      points.get(id).front = x;
    });
    update();
    flip.onclick = () => {
      checkpoint(false);
      p.flipped = !p.flipped;
      update();
      drawWires();
      save();
    };
  }
  function drawBoard() {
    const p = boardPart(),
      el = partBox(p, ...size(p));
    const uno = boards[p.board].uno;
    const { variant, reserved } = hardware(p.board, get().variant);
    el.classList.add(uno ? 'uno' : p.board);
    el.innerHTML = boardArt(p.board, variant);
    element(el, 'div', 'label', p.name);
    const board = boards[get().board];
    if (board.r4) {
      el.classList.add('r4');
      if (board.extra) {
        const labels = ['OFF', 'GND', 'VRTC', 'SCL1', 'SDA1', '3V3', 'GND'];
        board.extra.forEach((v, i) => {
          if (i < 3) pin(el, p, `m:${v}`, labels[i], 105 + i * 17, 314, 'bottom');
          else pin(el, p, `m:${v}`, labels[i], 408, 184 + (i - 3) * 20, 'right');
        });
      }
      board.right.forEach((v, i) => {
        const label =
          v === 'GND2'
            ? 'GND'
            : v === 1
              ? 'TX1'
              : v === 0
                ? 'RX0'
                : [3, 5, 6, 9, 10, 11].includes(v)
                  ? `~${v}`
                  : String(v);
        pin(el, p, `m:${v}`, label, 116 + i * 15.5 + (i >= 10 ? 12 : 0), 14, 'top');
      });
      board.left.forEach((v, i) => {
        const label = typeof v === 'number' ? `A${v - 14}` : v === 'GND3' ? 'GND' : v;
        pin(el, p, `m:${v}`, label, 161 + i * 16.7 + (i >= 8 ? 12 : 0), 314, 'bottom');
      });
      return;
    }
    if (uno) {
      ['GND2', ...board.right].forEach((v, i) => {
        pin(el, p, `m:${v}`, i === 0 ? 'GND' : String(v), 48 + i * 21 + (i > 6 ? 9 : 0), 15, 'top');
      });
      board.left
        .filter((v) => v !== 'GND2')
        .forEach((v, i) => {
          pin(
            el,
            p,
            `m:${v}`,
            typeof v === 'number' ? `A${v - 14}` : v,
            86 + i * 25 + (i >= 5 ? 24 : 0),
            279,
            'bottom',
          );
        });
      return;
    }
    for (const side of ['left', 'right'])
      board[side].forEach((v, i) => {
        const label =
          boards[p.board].chip === 'ESP32-S3' && v === 43
            ? 'TX'
            : boards[p.board].chip === 'ESP32-S3' && v === 44
              ? 'RX'
              : String(v)
                  .replace(/^GND\d+$/, 'GND')
                  .replace(/_2$/, '');
        const zero = p.board === 'c3zero';
        const contact = pin(
          el,
          p,
          `m:${v}`,
          label,
          side === 'left' ? 13 : size(p)[0] - 13,
          zero ? 21 + i * 30 : 31 + i * 21,
          side,
        );
        if (reserved.includes(v)) {
          contact.title += ' · 八线存储器占用';
          contact.setAttribute('aria-label', contact.title);
          contact.setAttribute('aria-disabled', 'true');
          contact.onclick = null;
        }
      });
  }
  function press(el, p, index = 0) {
    let started, timer;
    const toggle = (down) => {
      clearTimeout(timer);
      if (!el.isConnected) return;
      const mask = p.values?.[0] || 0;
      const bit = 1 << index;
      el.classList.toggle('down', down);
      el.setAttribute('aria-pressed', String(down));
      setInput(p, 0, down ? mask | bit : mask & ~bit);
    };
    el.setAttribute('aria-pressed', 'false');
    el.onpointerdown = (e) => {
      e.preventDefault();
      started = performance.now();
      el.setPointerCapture(e.pointerId);
      toggle(true);
    };
    // Keep short taps visible through a sketch's polling interval.
    el.onlostpointercapture = () => {
      const remaining = 55 - (performance.now() - started);
      if (remaining > 0) timer = setTimeout(() => toggle(false), remaining);
      else toggle(false);
    };
    el.onpointercancel = () => toggle(false);
    el.onkeydown = (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        toggle(true);
      }
    };
    el.onkeyup = (e) => {
      if (e.key === ' ' || e.key === 'Enter') toggle(false);
    };
    el.onblur = () => toggle(false);
  }
  function joystick(el, p) {
    const cap = element(el, 'button', 'cap');
    const max = boards[get().board].adc;
    cap.title = '拖动摇杆 · 松开回中 · 单击或按空格触发 K';
    cap.setAttribute('aria-label', '摇杆 X/Y · K');
    cap.setAttribute('aria-pressed', 'false');
    element(el, 'div', 'power-light');
    const adc = (value) => Math.round(((Math.min(1, Math.max(-1, value)) + 1) * max) / 2);
    function axes(x, y) {
      // Constrain the cap to its circular socket; each potentiometer saturates independently.
      const travel = 26 / Math.max(1, Math.hypot(x, y));
      cap.style.setProperty('--dx', `${x * travel}px`);
      cap.style.setProperty('--dy', `${y * travel}px`);
      setInput(p, 1, adc(x), adc(y));
    }
    axes(0, 0);
    function click(value) {
      cap.classList.toggle('down', Boolean(value));
      cap.setAttribute('aria-pressed', String(Boolean(value)));
      setInput(p, 0, value);
    }
    let origin, timer;
    cap.onpointerdown = (e) => {
      if (origin || e.button !== 0) return;
      clearTimeout(timer);
      click(0);
      origin = { x: e.clientX, y: e.clientY, pointer: e.pointerId };
      cap.setPointerCapture(e.pointerId);
      timer = setTimeout(() => {
        if (el.isConnected) click(1);
      }, 150);
    };
    cap.onpointermove = (e) => {
      if (origin?.pointer !== e.pointerId) return;
      const dx = e.clientX - origin.x,
        dy = e.clientY - origin.y;
      if (!origin.moved && Math.hypot(dx, dy) < 4) return;
      clearTimeout(timer);
      if (!origin.moved) {
        origin.moved = true;
        cap.classList.add('dragging');
        click(0);
      }
      axes(dx / (38 * zoom), dy / (38 * zoom));
    };
    cap.onlostpointercapture = (e) => {
      if (origin?.pointer !== e.pointerId) return;
      clearTimeout(timer);
      cap.classList.remove('dragging');
      if (origin.moved) {
        axes(0, 0);
        click(0);
      } else if (origin && !origin.cancelled && !p.values?.[0]) {
        click(1);
        timer = setTimeout(() => {
          if (el.isConnected) click(0);
        }, 240);
      } else click(0);
      origin = null;
    };
    cap.onpointercancel = (e) => {
      if (origin?.pointer === e.pointerId) origin.cancelled = true;
    };
    const arrows = new Set();
    function direction(e, pressed) {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      if (pressed) arrows.add(e.key);
      else arrows.delete(e.key);
      axes(
        Number(arrows.has('ArrowRight')) - Number(arrows.has('ArrowLeft')),
        Number(arrows.has('ArrowDown')) - Number(arrows.has('ArrowUp')),
      );
    }
    cap.onkeydown = (e) => {
      direction(e, true);
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        click(1);
      }
    };
    cap.onkeyup = (e) => {
      direction(e, false);
      if (e.key === ' ' || e.key === 'Enter') click(0);
    };
    cap.onblur = () => {
      clearTimeout(timer);
      if (arrows.size) {
        arrows.clear();
        axes(0, 0);
      }
      click(0);
    };
  }
  function drawPart(p) {
    const [w, h] = size(p),
      el = partBox(p, w, h);
    if (p.model !== 'breadboard') el.innerHTML = componentArt(p.model, w, h);
    element(el, 'div', 'label', p.name);
    if (p.model === 'sd' || p.model === 'dfplayer') {
      const name = p.card?.name ?? (p.demo ? '演示卡' : '');
      const slot = element(el, 'button', 'tf-slot');
      slot.title = name ? `TF 卡 · ${name} · 换卡或弹出` : '插入 TF 卡';
      slot.classList.toggle('inserted', !!name);
      element(slot, 'span', 'tf-shape', 'micro TF');
      element(slot, 'span', 'tf-name', name || '插入 TF 卡');
      slot.onclick = () => chooseCard(p);
      if (p.model === 'dfplayer') element(el, 'div', 'track', 'DFR0299');
    }
    if (p.model === 'ds3231') return drawClock(el, p, w);
    if (p.model === 'mx') {
      const { cols } = layouts[p.layout];
      p.colors.forEach((color, i) => {
        const button = element(el, 'button', 'mx-key');
        button.style.setProperty('--cap', keyColors[color][1]);
        button.title = `K${i + 1} · ${p.pairs[i].split('').join(' ↔ ')} · ${keyColors[color][0]}`;
        button.setAttribute('aria-label', button.title);
        place(button, (w - cols * 132) / 2 + (i % cols) * 132 + 3, 63 + Math.floor(i / cols) * 132);
        press(button, p, i);
      });
      element(el, 'div', 'mx-title', `MX-Key ${p.layout}`);
      p.pins.forEach((name, i) =>
        pin(el, p, endpoint(p, i), name, w / 2 + (i - (p.pins.length - 1) / 2) * 28, 21, 'top'),
      );
      return;
    }
    if (p.model === 'breadboard') {
      const groups = new Map();
      for (const group of p.nets) for (const name of group) groups.set(name, group);
      breadboard(el, (name, x, y) =>
        pin(el, p, `${p.id}:${name}`, name, x, y, 'hole', groups.get(name)),
      );
      return;
    }
    const oled = p.model === 'oled' || p.model === 'oledSlot';
    const key = ['button', 'key'].includes(p.model);
    if (p.model === 'pushbutton') {
      el.style.setProperty('--cap', caps[p.color][1]);
      const button = element(el, 'button', 'press');
      button.title = `${caps[p.color][0]}色 · 按下输出 ${p.activeLow ? 'LOW' : 'HIGH'}`;
      button.setAttribute('aria-label', button.title);
      press(button, p);
    } else if (key) {
      const button = element(el, 'button', 'press');
      button.setAttribute('aria-label', p.model === 'key' ? 'KEY' : '按下');
      press(button, p);
    } else if (p.model === 'led') element(el, 'div', 'bulb');
    else if (p.model === 'matrix' || oled || p.model === 'tft' || p.model === 'st7789') {
      const canvas = element(el, 'canvas', '');
      [canvas.width, canvas.height] = oled
        ? [128, 64]
        : p.model === 'tft'
          ? [160, 128]
          : p.model === 'st7789'
            ? [240, 320]
            : [124, 124];
      if (p.model === 'st7789') canvas.style.top = `${h - 470}px`;
      if (p.model === 'matrix') {
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#492a36';
        for (let i = 0; i < 64; i++) {
          ctx.beginPath();
          ctx.arc(10 + (i % 8) * 15, 10 + Math.floor(i / 8) * 15, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (p.model === 'stick') joystick(el, p);
    else if (['mic', 'inmp', 'inmpV829'].includes(p.model)) {
      const input = element(element(el, 'div', 'control'), 'input', '');
      input.type = 'range';
      input.max = boards[get().board].adc;
      input.title = p.model.startsWith('inmp') ? 'SD' : p.pins[2];
      input.value = p.values?.[1] ?? Math.round(input.max / 2);
      input.oninput = () => setInput(p, 1, Number(input.value));
    }
    p.pins.forEach((name, i) => {
      if (p.model === 'dfplayer') {
        const left = i < 8;
        pin(
          el,
          p,
          endpoint(p, i),
          name,
          left ? 21 : w - 21,
          23 + (left ? i : 15 - i) * 42.5,
          left ? 'left' : 'right',
        );
        return;
      }
      if (p.model === 'pushbutton') {
        pin(el, p, endpoint(p, i), name, w - 17, 68 + 32 * i, 'right');
        return;
      }
      if (p.model === 'stick') {
        const alias = ['G−', 'V+', 'X', 'Y', 'K'][i];
        const contact = pin(
          el,
          p,
          endpoint(p, i),
          ['GND', 'VCC', 'VRX', 'VRY', 'SW'][i] === name ? alias : name,
          w - 14,
          68 + i * 26,
          'right',
        );
        contact.title += ` · ${name}`;
        contact.setAttribute('aria-label', contact.title);
        return;
      }
      if (p.model === 'st7789') {
        pin(el, p, endpoint(p, i), name, w / 2 + (i - 3.5) * 32, 14, 'top');
        return;
      }
      if (p.model === 'tft') {
        pin(el, p, endpoint(p, i), name, w - 14, 215 - i * 28, 'right');
        return;
      }
      if (p.model === 'amp') {
        if (i >= 7) {
          pin(
            el,
            p,
            endpoint(p, i),
            name,
            w / 2 + (i === 7 ? -1 : 1) * Math.max(31, labelWidth(p) / 2),
            47,
            'top',
          );
          return;
        }
        const slot = [5, 6, 1, 0, 2, 3, 4][i];
        const contact = pin(el, p, endpoint(p, i), name, 23 + (slot * (w - 46)) / 6, h - 35, 'bottom');
        if (slot % 2) contact.classList.add('alternate');
        return;
      }
      if (p.model === 'inmpV829') {
        const top = [2, 3, 5].includes(i);
        pin(
          el,
          p,
          endpoint(p, i),
          name,
          w / 2 + [1, 0, -1, 0, -1, 1][i] * Math.max(51, labelWidth(p)),
          top ? 50 : 182,
          top ? 'top' : 'bottom',
        );
        return;
      }
      if (p.model === 'inmp') {
        const left = [4, 1, 0].includes(i);
        pin(
          el,
          p,
          endpoint(p, i),
          name,
          left ? 43 : w - 43,
          68 + [2, 1, 0, 1, 0, 2][i] * 40,
          left ? 'left' : 'right',
        );
        return;
      }
      if (p.model === 'pcf' || p.model === 'sd') {
        const order = p.model === 'pcf' ? [5, 4, 3, 2, 1, 0] : [5, 4, 2, 1, 0, 3];
        pin(el, p, endpoint(p, i), name, w - 14, 30 + 26 * order[i], 'right');
        return;
      }
      if (oled)
        pin(el, p, endpoint(p, i), name, w / 2 + (i - 1.5) * Math.max(43, labelWidth(p)), 17, 'top');
      else if (p.model === 'led')
        pin(
          el,
          p,
          endpoint(p, i),
          name,
          w / 2 + ((i - (p.pins.length - 1) / 2) * (w - 12)) / 2,
          h - 11 - (p.model === 'led' ? 10 * i : 0),
          'bottom',
        );
      else pin(el, p, endpoint(p, i), name, 12, key ? 26 + i * 50 : 37 + i * 26, 'left');
    });
  }
  function pinName(point) {
    const raw = point.el.dataset.endpoint.split(':')[1];
    const label = point.el.querySelector('span')?.textContent || raw;
    if (point.p.id !== 'm') return `U${point.p.id}.${label}`;
    if (/^\d+$/.test(raw)) return boards[point.p.board].uno ? `D${raw}` : `IO${raw}`;
    return label;
  }
  function annotate(lines) {
    const parts = [boardPart(), ...get().parts].map((p) => {
      const [w, h] = size(p);
      const label = $(`#part-${p.id} .label`);
      label.dataset.ref = label.parentElement.dataset.ref;
      return {
        x: p.x,
        y: p.y,
        w,
        h,
        label,
        top: p.board === 's3dual' ? 56 : p.model === 'mx' ? 24 : p.id === 'm' ? 10 : 0,
        bottom: p.model === 'inmpV829' ? 32 : p.model === 'ds3231' ? 26 : 8,
      };
    });
    const placeTag = labelLayout(parts, lines);
    for (const { line, wire, i, color, short, full } of lines) {
      let box, caption;
      for (const text of [short, `#${i + 1}`]) {
        const w = Math.ceil(measure.measureText(text).width * 0.8) + 14,
          h = 22;
        box = placeTag(line, w, h);
        caption = text;
        if (box) break;
      }
      if (!box) continue;
      const tag = document.createElementNS(ns, 'g');
      tag.setAttribute('class', 'wire-tag');
      tag.setAttribute('transform', `translate(${box.x} ${box.y})`);
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('width', box.w);
      rect.setAttribute('height', box.h);
      rect.setAttribute('rx', 5);
      rect.setAttribute('stroke', color);
      const text = document.createElementNS(ns, 'text');
      text.setAttribute('x', box.w / 2);
      text.setAttribute('y', 16);
      text.textContent = caption;
      tag.append(rect, text);
      tag.setAttribute('aria-label', full);
      tag.onpointerdown = () => select({ wire, el: line });
      tag.onpointermove = line.onpointermove;
      tag.onpointerleave = line.onpointerleave;
      $('#wires').append(tag);
    }
  }
  function drawWires() {
    $('#wires').replaceChildren();
    const lines = [];
    get().wires.forEach((wire, i) => {
      const [a, b] = wire.map((id) => points.get(id));
      const color = wireColor(wire, i);
      for (const pt of [a, b]) {
        pt.el.classList.add('linked');
        pt.el.style.setProperty('--wire', color);
      }
      const line = document.createElementNS(ns, 'path');
      line.setAttribute('d', route(a, b, i));
      line.setAttribute('stroke', color);
      line.setAttribute('stroke-width', '3.5');
      line.setAttribute('class', 'wire');
      const full = `#${i + 1}　${a.el.title} ↔ ${b.el.title}`;
      line.setAttribute('aria-label', full);
      const outline = line.cloneNode();
      outline.setAttribute('class', 'wire-outline');
      outline.setAttribute('stroke', 'white');
      outline.setAttribute('stroke-width', '6');
      line.onpointerdown = () => select({ wire, el: line });
      line.onpointermove = () => {
        $('#wireInfo').textContent = full;
        line.classList.add('traced');
      };
      line.onpointerleave = () => {
        $('#wireInfo').textContent = '';
        line.classList.remove('traced');
      };
      $('#wires').append(outline, line);
      lines.push({ line, wire, i, color, short: `${pinName(a)} ↔ ${pinName(b)}`, full });
    });
    if (!drag) annotate(lines);
  }
  function preparePrint() {
    const project = get();
    const sheet = $('#paper');
    sheet.replaceChildren();
    const board = boards[project.board];
    const variant = hardware(project.board, project.variant).variant;
    element(sheet, 'h2', '', `PinLab · ${board.name} ${variant || ''} · 接线表`);
    element(sheet, 'p', '', '按引脚名称或 # 序号查找连线 · 丝印面视图，非等比例加工图');
    const table = element(sheet, 'table', '');
    const header = table.createTHead().insertRow();
    for (const text of ['序号', '端点一', '端点二']) element(header, 'th', '', text);
    const body = table.createTBody();
    const describe = (id) => {
      const { p, el } = points.get(id);
      const ref = p.id === 'm' ? 'MCU' : `U${p.id}`;
      const pinName = id.slice(id.indexOf(':') + 1);
      const label = el.querySelector('span')?.textContent || pinName;
      const alias = label === pinName ? '' : ` (${pinName})`;
      return `${ref} · ${p.name} · ${label}${alias}`;
    };
    project.wires.forEach(([a, b], i) => {
      const row = body.insertRow();
      for (const text of [i + 1, describe(a), describe(b)]) row.insertCell().textContent = text;
    });
    const boxes = [boardPart(), ...project.parts].map((p) => {
      const [w, h] = size(p);
      const label = $(`#part-${p.id} .label`);
      label.dataset.ref = label.parentElement.dataset.ref;
      const half = Math.max(w, measure.measureText(`${label.dataset.ref} · ${p.name}`).width + 30) / 2;
      return {
        left: p.x + w / 2 - half - 76,
        top: p.y - 105,
        right: p.x + w / 2 + half + 76,
        bottom: p.y + h + 80,
      };
    });
    const x = Math.min(...boxes.map((r) => r.left)),
      y = Math.min(...boxes.map((r) => r.top));
    const w = Math.max(...boxes.map((r) => r.right)) - x,
      h = Math.max(...boxes.map((r) => r.bottom)) - y;
    const k = Math.min(1030 / w, 690 / h);
    scene.style.setProperty(
      '--print-view',
      `translate(${(1030 - w * k) / 2 - x * k}px,${(690 - h * k) / 2 - y * k}px) scale(${k})`,
    );
  }
  window.addEventListener('beforeprint', preparePrint);
  function render() {
    hideInfo();
    select(null);
    points.clear();
    $('#parts').replaceChildren();
    drawBoard();
    get().parts.forEach(drawPart);
    drawWires();
    $('#count').textContent = `${get().parts.length} 个元件 · ${get().wires.length} 条连线`;
  }
  function startDrag(e, p, el) {
    viewport.setPointerCapture(e.pointerId);
    drag = { p, el, x: p ? p.x : tx, y: p ? p.y : ty, sx: e.clientX, sy: e.clientY };
  }
  viewport.onpointerdown = (e) => {
    if (e.target === viewport || e.target === scene) {
      select(null);
      startDrag(e);
    }
  };
  viewport.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.sx,
      dy = e.clientY - drag.sy;
    if (drag.p) {
      if (!drag.moved) {
        checkpoint(false);
        drag.moved = true;
      }
      drag.p.x = drag.x + dx / zoom;
      drag.p.y = drag.y + dy / zoom;
      if (drag.p.id === 'm') get().position = { x: drag.p.x, y: drag.p.y };
      place(drag.el, drag.p.x, drag.p.y);
      drawWires();
    } else {
      tx = drag.x + dx;
      ty = drag.y + dy;
      transform();
    }
  };
  viewport.onlostpointercapture = () => {
    const moved = drag?.moved;
    drag = null;
    if (moved) {
      save();
      drawWires();
    }
  };
  function remove() {
    if (!selected) return;
    checkpoint();
    const project = get();
    if (selected.p) {
      project.parts = project.parts.filter((p) => p !== selected.p);
      project.wires = project.wires.filter((w) => !w.some((e) => e.startsWith(selected.p.id + ':')));
    } else project.wires = project.wires.filter((w) => w !== selected.wire);
    render();
    save();
  }
  $('#remove').onclick = remove;
  document.addEventListener('keydown', (e) => {
    if ($('dialog').open || e.target.closest('#code,textarea,input')) return;
    if (e.key === 'Escape') select(null);
    if (e.key === 'Delete') remove();
  });
  return { render, fit, freeSpace };
}
