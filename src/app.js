import { EditorView, basicSetup } from 'codemirror';
import { cpp } from '@codemirror/lang-cpp';
import { oneDark } from '@codemirror/theme-one-dark';
import {
  createElement,
  Cpu,
  BookOpen,
  FolderOpen,
  Download,
  Play,
  Square,
  Terminal,
  Trash2,
  Plus,
  Box,
  CircuitBoard,
  Undo2,
  Minus,
  Maximize,
  LifeBuoy,
  X,
  Activity,
  Printer,
  Contrast,
  Tag,
} from 'lucide';
import {
  boards,
  models,
  definition,
  parsePCB,
  validate,
  hardware,
  caps,
  keyColors,
  layouts,
} from '../public/circuit.js';
import { example, part } from './examples.js';
import { workspace, size } from './canvas.js';
import { parseHex } from './hex.js';
import { playback } from './playback.js';
import { serialQueue } from '../public/serial.js';

const $ = (s) => document.querySelector(s);
const icons = {
  cpu: Cpu,
  book: BookOpen,
  folder: FolderOpen,
  download: Download,
  play: Play,
  terminal: Terminal,
  trash: Trash2,
  plus: Plus,
  box: Box,
  board: CircuitBoard,
  undo: Undo2,
  minus: Minus,
  fit: Maximize,
  help: LifeBuoy,
  close: X,
  probe: Activity,
  print: Printer,
  contrast: Contrast,
  tag: Tag,
};
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => el.replaceWith(createElement(icons[el.dataset.icon])));
const dialog = $('dialog'),
  content = $('#content'),
  serial = $('#serial');
const key = 'pinlab.project.v1';
let project = example('esp32'),
  history = [],
  session,
  audio;
const voices = new Map();
function log(text, error = false) {
  serial.classList.toggle('error', error);
  serial.textContent = (serial.textContent + text).slice(-30000);
  serial.scrollTop = serial.scrollHeight;
}
function report(error) {
  log(`\n${error.message}\n`, true);
}
function load(data) {
  if (data.version !== 1) throw Error('不支持的工程版本');
  const loaded = validate(data);
  // Older readers always had a virtual demo.txt.
  for (const p of loaded.parts) if (p.model === 'sd' && p.demo === undefined) p.demo = true;
  return loaded;
}
try {
  const stored = localStorage.getItem(key);
  if (stored) project = load(JSON.parse(stored));
} catch (error) {
  report(error);
}
function serialize() {
  return JSON.stringify(
    { ...project, version: 1, parts: project.parts.map(({ values, card, ...p }) => p) },
    null,
    2,
  );
}
function save() {
  try {
    localStorage.setItem(key, serialize());
    $('#saved').textContent = '已保存到本机';
  } catch (error) {
    $('#saved').textContent = '保存失败，请导出';
    report(error);
  }
}
const editor = new EditorView({
  doc: project.code,
  parent: $('#editor'),
  extensions: [
    basicSetup,
    cpp(),
    oneDark,
    EditorView.theme({
      '&': { backgroundColor: '#121a29' },
      '.cm-gutters': { backgroundColor: '#121a29' },
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        project.code = update.state.doc.toString();
        if (session) stop('代码已修改');
        save();
      }
    }),
  ],
});
function checkpoint(topology = true, wholeProject = false) {
  if (topology && session) stop('电路已修改');
  history.push({ snapshot: structuredClone(project), wholeProject });
  if (history.length > 50) history.shift();
  $('#undo').disabled = false;
}
function setInput(p, slot, ...values) {
  p.values ??= [];
  values.forEach((value, i) => {
    p.values[slot + i] = value;
  });
  if (session) {
    const offset = 1 + project.parts.indexOf(p) * 3 + slot;
    values.forEach((value, i) => Atomics.store(session.inputs, offset + i, value));
    Atomics.add(session.inputs, 0, 1);
  }
}
const cards = [];
const canvas = workspace(() => project, checkpoint, save, setInput, chooseCard);
const background = $('#background');
const backgroundKey = 'pinlab.background';
try {
  const saved = localStorage.getItem(backgroundKey);
  if ([...background.options].some((option) => option.value === saved)) background.value = saved;
} catch (error) {
  report(error);
}
$('#viewport').dataset.background = background.value;
background.onchange = () => {
  $('#viewport').dataset.background = background.value;
  try {
    localStorage.setItem(backgroundKey, background.value);
  } catch (error) {
    report(error);
  }
};
$('#mono').onclick = () => {
  const active = $('#viewport').classList.toggle('monochrome');
  $('#mono').setAttribute('aria-pressed', String(active));
};
$('#print').onclick = () => window.print();
$('#wireLabels').onclick = () => {
  const hidden = $('#scene').classList.toggle('hide-tags');
  $('#wireLabels').setAttribute('aria-pressed', String(!hidden));
};
for (const [id, board] of Object.entries(boards)) $('#board').add(new Option(board.name, id));
function show() {
  $('#board').value = project.board;
  $('#backend').hidden = project.board !== 'uno';
  const selector = $('#variant'),
    variants = boards[project.board].variants;
  selector.hidden = !variants;
  selector.replaceChildren();
  if (variants) {
    const { variant, flash, psram } = hardware(project.board, project.variant);
    for (const id of Object.keys(variants))
      selector.add(new Option(id === 'N8R16' ? `${id} · 自定义` : id, id));
    selector.value = variant;
    selector.title = `Flash ${flash} MB · PSRAM ${psram} MB`;
  }
  $('#undo').disabled = !history.length;
  canvas.render();
  canvas.fit();
}
show();
$('#backend').onchange = () => stop('已切换仿真引擎');
$('#variant').onchange = (e) => {
  const variant = e.target.value;
  const { reserved } = hardware(project.board, variant);
  const unused = project.wires.filter((w) =>
    w.some((end) => reserved.some((pin) => end === `m:${pin}`)),
  );
  if (unused.length) {
    e.target.value = hardware(project.board, project.variant).variant;
    report(Error('该配置占用 GPIO 35、36、37。请先移除这些引脚的连线。'));
    return;
  }
  replace({ ...project, variant });
};
function replace(next, record = true) {
  if (record) checkpoint(true, true);
  else stop();
  project = next;
  editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: project.code } });
  serial.textContent = '';
  show();
  save();
  dialog.close();
}
$('#undo').onclick = () => {
  if (!history.length) return;
  const { snapshot, wholeProject } = history.pop();
  if (!wholeProject) snapshot.code = project.code;
  replace(snapshot, false);
};
$('#board').onchange = (e) => {
  const board = e.target.value;
  if (board === project.board) return;
  const next = example(board);
  const current =
    !project.position &&
    [
      'counter',
      'u8g2',
      'blink',
      'breadboard',
      'analog',
      'clock',
      'media',
      'dfplayer',
      'memory',
      'inmp',
      'tft',
      'st7789',
      'ds3231',
      'pushbutton',
      'mx',
      'controls',
    ].find((k) => {
      const original = example(project.board, k);
      return (
        original.code === project.code &&
        JSON.stringify(original.wires) === JSON.stringify(project.wires) &&
        original.parts.length === project.parts.length &&
        project.parts.every((p, i) => {
          const { values, ...saved } = p;
          return JSON.stringify(saved) === JSON.stringify(original.parts[i]);
        })
      );
    });
  if (current) replace(example(board, current));
  else {
    $('#board').value = project.board;
    modal('切换开发板');
    paragraph('保留当前代码和元件，移除开发板接线；或打开新板的计数器示例。');
    action('保留代码和元件', () =>
      replace({
        ...project,
        board,
        variant: undefined,
        parts: project.parts.map(({ values, ...part }) => part),
        wires: project.wires.filter((w) => !w.some((e) => e.startsWith('m:'))),
      }),
    );
    action('载入计数器示例', () => replace(next));
  }
};
function state(text, running) {
  $('#serialInput').disabled = !session?.worker;
  $('#status').textContent = text;
  $('#status').classList.toggle('live', running);
  $('#run').classList.toggle('active', running);
  $('#run').replaceChildren(createElement(running ? Square : Play), running ? '停止仿真' : '运行仿真');
}
function stop(reason = '已停止') {
  session?.worker?.terminate();
  session?.controller.abort();
  session = null;
  for (const v of voices.values()) v.stop();
  voices.clear();
  audio?.close();
  audio = null;
  document.querySelectorAll('.track').forEach((el) => (el.textContent = 'DFR0299'));
  state(reason, false);
  lights({});
  $('#signals').textContent = '运行后显示 GPIO 信号';
}
$('#signals').textContent = '运行后显示 GPIO 信号';
$('#signals').onwheel = (e) => e.stopPropagation();
$('#probe').onclick = () => {
  const panel = $('#signals');
  panel.hidden = !panel.hidden;
  $('#probe').setAttribute('aria-pressed', String(!panel.hidden));
};
function showSignals(signals) {
  const panel = $('#signals');
  if (panel.hidden) return;
  if (!panel.childElementCount) {
    panel.replaceChildren();
    for (const { pin } of signals) {
      const row = document.createElement('div');
      row.append(`IO ${pin}`, document.createElement('span'), document.createElement('b'));
      panel.append(row);
    }
  }
  signals.forEach(({ mode, adc, value }, i) => {
    const [label, data] = panel.children[i].children;
    const text = adc ? `ADC ${value}` : value === 255 ? 'HIGH' : value === 0 ? 'LOW' : `PWM ${value}`;
    if (label.textContent !== mode) label.textContent = mode;
    if (data.textContent !== text) {
      data.textContent = text;
      data.classList.toggle('high', value > 0);
    }
  });
}
function lights(values) {
  $('.builtin').style.background = values.builtin ? '#4bcaff' : '';
  for (const el of document.querySelectorAll('.power-light'))
    el.classList.toggle('on', Boolean(values[el.parentElement.id.slice(5)]));
  for (const el of document.querySelectorAll('.bulb')) {
    const value = values[el.parentElement.id.slice(5)] || 0;
    el.style.boxShadow = value ? `0 0 ${(30 * value) / 255}px #ff3446` : '';
    el.style.filter = `brightness(${0.68 + value / 255})`;
  }
}
function frame({
  lights: values,
  signals,
  serial: text,
  frames = [],
  rows = [],
  sounds = [],
  writes = [],
  error,
}) {
  if (error) {
    stop('运行出错');
    report(Error(error));
    return;
  }
  if (text) log(text);
  if (writes.length) {
    for (const [id, bytes] of writes) project.parts.find((p) => p.id === id).eeprom = bytes;
    save();
  }
  lights(values);
  showSignals(signals);
  for (const [id, img] of frames) $(`#part-${id} canvas`).getContext('2d').putImageData(img, 0, 0);
  for (const [key, bits] of rows) {
    const [id, row] = key.split(':');
    if (id === 'm') {
      const cells = $('.onboard').children;
      for (let i = 0; i < 12; i++)
        cells[row * 12 + i].classList.toggle('on', Boolean(bits & (2048 >> i)));
      continue;
    }
    const ctx = $(`#part-${id} canvas`).getContext('2d');
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = bits & (128 >> i) ? '#ff374b' : '#492a36';
      ctx.beginPath();
      ctx.arc(10 + i * 15, 10 + row * 15, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const [id, { hz, ms }] of sounds) {
    voices.get(id)?.stop();
    if (hz <= 0) continue;
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    gain.gain.value = 0.04;
    osc.frequency.value = Math.min(16000, hz);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    voices.set(id, osc);
    if (ms > 0) osc.stop(audio.currentTime + ms / 1000);
  }
}
async function run(hex) {
  stop();
  serial.textContent = '';
  const active = { controller: new AbortController() };
  session = active;
  try {
    if (!crossOriginIsolated) throw Error('需要跨源隔离，请用本地服务打开页面');
    if (project.parts.some((p) => ['amp', 'dfplayer'].includes(p.model))) audio = new AudioContext();
    const inputs = (active.inputs = new Int32Array(
      new SharedArrayBuffer(4 * (project.parts.length * 3 + 2)),
    ));
    project.parts.forEach((p, i) => {
      const mid = Math.round(boards[project.board].adc / 2);
      inputs.set([p.values?.[0] || 0, p.values?.[1] ?? mid, p.values?.[2] ?? mid], 1 + i * 3);
    });
    const play = playback(audio, inputs, report);
    document
      .querySelectorAll('canvas')
      .forEach((el) => el.getContext('2d').clearRect(0, 0, el.width, el.height));
    document.querySelectorAll('.onboard .on').forEach((cell) => cell.classList.remove('on'));
    let wasm;
    if (!hex) {
      state('编译中…', true);
      const { code, board, variant, libraries } = project;
      const avr = board === 'uno' && $('#backend').value === 'avr';
      const result = await fetch(avr ? '/uno' : '/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, board, variant, libraries }),
        signal: active.controller.signal,
      });
      if (!result.ok) throw Error(await result.text());
      if (avr) {
        hex = await result.text();
        parseHex(hex);
      } else wasm = await result.arrayBuffer();
    }
    if (session !== active) return;
    const worker = (active.worker = new Worker(hex ? 'avr.js' : 'runner.js', { type: 'module' }));
    const rx = new Int32Array(new SharedArrayBuffer(4 * 1026));
    active.queue = serialQueue(rx);
    worker.onmessage = (e) => {
      if (session !== active) return;
      if (e.data.adjustment) {
        const [id, offset] = e.data.adjustment;
        project.parts.find((p) => p.id === id).clockOffset = offset;
        save();
      } else if (e.data.playback) play(e.data.playback);
      else frame(e.data);
    };
    worker.onerror = (e) => {
      if (session === active) {
        stop('运行出错');
        report(Error(e.message));
      }
    };
    worker.postMessage({ inputs, project, wasm, hex, rx });
    state(hex ? '运行中 · AVR' : '运行中 · Wasm', true);
  } catch (error) {
    if (session === active) {
      stop('启动失败');
      report(error);
    }
  }
}
$('#run').onclick = () => (session ? stop() : run());
$('#clear').onclick = () => (serial.textContent = '');
$('#serialInput').onkeydown = (e) => {
  if (e.key !== 'Enter' || e.isComposing || !session?.queue) return;
  try {
    session.queue.send(e.target.value);
    e.target.value = '';
  } catch (error) {
    report(error);
  }
};
$('#save').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([serialize()], { type: 'application/json' }));
  link.download = `pinlab-${project.board}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
function modal(title) {
  $('h2').textContent = title;
  content.replaceChildren();
  dialog.showModal();
}
function paragraph(text) {
  const p = document.createElement('p');
  p.textContent = text;
  content.append(p);
  return p;
}
function action(name, fn, detail = '') {
  const btn = document.createElement('button');
  btn.textContent = name;
  if (detail) {
    const small = document.createElement('small');
    small.textContent = detail;
    btn.append(small);
  }
  btn.onclick = fn;
  content.append(btn);
  return btn;
}
$('#close').onclick = () => dialog.close();
$('#libraries').onclick = () => {
  modal('Arduino 库管理');
  paragraph(
    'Uno R3 可切换到「AVR 固件」，由 Arduino CLI 根据 #include 自动选择原版库并运行，无需勾选。只编译可信草图。',
  );
  paragraph(
    '按完整库名安装到本机 Arduino 用户库。勾选工程所需的源码库及依赖；依赖硬件的库不一定能在 Wasm 运行。',
  );
  paragraph(
    '内置仿真接口无需安装：U8g2lib.h、Adafruit_SSD1306.h、RTClib.h、SD.h、DFRobotDFPlayerMini.h、Audio.h 等。',
  );
  const input = document.createElement('input');
  input.className = 'lib-name';
  input.placeholder = '库名，例如 U8g2 或 ArduinoJson';
  content.append(input);
  const install = action('安装到本机', () => refresh(input.value.trim()));
  const status = paragraph('');
  const list = document.createElement('div');
  content.append(list);
  function render(libs) {
    list.replaceChildren();
    const enabled = new Set(project.libraries);
    for (const name of new Set([...enabled, ...libs.map((l) => l.name)])) {
      const lib = libs.find((l) => l.name === name);
      const label = document.createElement('label');
      label.style.display = 'block';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = enabled.has(name);
      const builtin = [
        'U8g2',
        'Adafruit SSD1306',
        'Adafruit GFX Library',
        'RTClib',
        'DFRobotDFPlayerMini',
      ].includes(name);
      box.disabled = builtin && !box.checked;
      label.append(box, ` ${name} · ${lib?.version ?? '未安装'}${builtin ? ' · 内置接口' : ''}`);
      label.title = lib?.headers.join(', ') ?? '';
      box.onchange = () => {
        if (box.checked && enabled.size >= 64) {
          box.checked = false;
          status.textContent = '每个工程最多启用 64 个库';
          return;
        }
        checkpoint();
        if (box.checked) enabled.add(name);
        else enabled.delete(name);
        project.libraries = [...enabled];
        save();
      };
      list.append(label);
    }
  }
  async function refresh(name) {
    if (name === '') {
      status.textContent = '请输入完整库名';
      return;
    }
    install.disabled = true;
    status.textContent = name ? '正在安装…' : '正在读取已安装的库…';
    try {
      const response = await fetch('/libraries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw Error(await response.text());
      const libs = await response.json();
      render(libs);
      status.textContent = name
        ? `已安装 ${name}，请勾选需要的源码库。`
        : `本机已安装 ${libs.length} 个用户库`;
    } catch (error) {
      status.textContent = error.message;
    } finally {
      install.disabled = false;
    }
  }
  render([]);
  refresh();
};
$('#examples').onclick = () => {
  modal('载入示例 · ' + boards[project.board].name);
  paragraph('替换当前电路和代码，可用撤销恢复。');
  if (project.board === 'unor4wifi')
    action('板载 12×8 LED 点阵', () => replace(example(project.board, 'onboard')));
  if (project.board === 'esp32s3')
    action('S3 N16R8 · 音频工作台', () => replace(example(project.board, 's3audio')));
  for (const [k, title] of Object.entries({
    counter: '机械键轴 + OLED 计数器',
    u8g2: 'U8g2 · SSD1306 显示',
    controls: '摇杆与大按键 · 彩屏联动',
    breadboard: '面包板 + LED 闪烁',
    blink: 'LED 闪烁',
    analog: '摇杆坐标与按键',
    clock: 'RTC 时钟 + LED 点阵',
    media: boards[project.board].uno ? 'TF 读卡器 + 麦克风' : 'TF 读卡器 + 麦克风 + MAX98357A',
    dfplayer: 'DFPlayer Mini · TF 卡与扬声器',
    memory: '板卡与存储容量',
    inmp: 'INMP441 麦克风电平',
    tft: 'ST7735 · 1.8″ SPI 彩屏',
    st7789: 'ST7789 · 2.4″ SPI 彩屏',
    ds3231: 'DS3231 蓝板 · 时钟与 EEPROM',
    pushbutton: '三针大按键 · 控制 LED',
    mx: '青轴 X2 · 加减计数器',
  }))
    action(title, () => replace({ ...example(project.board, k), variant: project.variant }));
};
function add(spec) {
  if (project.parts.length >= 100) {
    dialog.close();
    report(Error('工程最多支持 100 个元件'));
    return;
  }
  checkpoint();
  let id = 1;
  while (project.parts.some((p) => p.id === id)) id++;
  const { x, y } = canvas.freeSpace(...size(spec));
  project.parts.push({ ...spec, id, x, y, ...(spec.model === 'sd' ? { demo: false } : {}) });
  dialog.close();
  show();
  save();
}
function chooseKeyboard() {
  modal('机械青轴 · 配置键盘');
  paragraph('按从左到右、从上到下的顺序配置。触点对为模拟预设，请按实物通断测量修改。');
  const select = (parent, label, options) => {
    const el = document.createElement('select');
    el.setAttribute('aria-label', label);
    for (const [id, title] of options) el.add(new Option(title, id));
    parent.append(el);
    return el;
  };
  const layout = select(
    content,
    '键盘布局',
    Object.entries(layouts).map(([name, p]) => [name, `${name} · ${p.pins}`]),
  );
  layout.value = 'X2';
  const keys = document.createElement('div');
  content.append(keys);
  const message = paragraph('');
  message.className = 'error';
  function update() {
    keys.replaceChildren();
    const preset = layouts[layout.value];
    preset.colors.forEach((color, i) => {
      const row = document.createElement('div');
      row.className = 'key-config';
      row.textContent = `K${i + 1}`;
      const choice = select(
        row,
        `K${i + 1} 帽色`,
        Object.entries(keyColors).map(([key, [name]]) => [key, name]),
      );
      choice.value = color;
      choice.onchange = () => row.style.setProperty('--cap', keyColors[choice.value][1]);
      choice.onchange();
      const pair = document.createElement('input');
      pair.setAttribute('aria-label', `K${i + 1} 触点`);
      pair.maxLength = 2;
      pair.value = preset.pairs[i];
      row.append(pair);
      keys.append(row);
    });
  }
  layout.onchange = update;
  update();
  action('添加到画布', () => {
    try {
      add(
        definition({
          model: 'mx',
          name: `青轴 ${layout.value}`,
          layout: layout.value,
          pins: layouts[layout.value].pins.split(' '),
          colors: [...keys.querySelectorAll('select')].map((s) => s.value),
          pairs: [...keys.querySelectorAll('input')].map((p) => p.value.toUpperCase()),
        }),
      );
    } catch (error) {
      message.textContent = error.message;
    }
  }).className = 'primary';
}
function chooseCap() {
  modal('大按键模块 · 25.5 × 20 mm');
  paragraph('接线：OUT → 输入脚，VCC → 电源，GND → 地。选择极性后点击帽色添加。');
  const polarity = document.createElement('select');
  polarity.setAttribute('aria-label', '按键有效电平');
  polarity.add(new Option('按下 HIGH · 松开 LOW', 'high'));
  polarity.add(new Option('按下 LOW · 松开 HIGH', 'low'));
  content.append(polarity);
  for (const [color, [name, hex]] of Object.entries(caps)) {
    const button = action(`${name}色`, () =>
      add({ ...part('pushbutton', 0, 0, 0), color, activeLow: polarity.value === 'low' }),
    );
    button.style.setProperty('--cap', hex);
    button.className = 'cap-option';
  }
}
function chooseCard(target) {
  modal(target ? `U${target.id} · TF 卡槽` : 'TF 卡盒');
  paragraph('选择本地文件夹制卡。文件只在本页读取，不上传，不随工程保存。');
  function insert(part, card) {
    checkpoint();
    part.demo = card === 'demo';
    if (card && !part.demo) part.card = card;
    else delete part.card;
    dialog.close();
    canvas.render();
    save();
  }
  const slots = project.parts.filter((p) => ['sd', 'dfplayer'].includes(p.model));
  if (target && (target.card || target.demo))
    action(`弹出 · ${target.card?.name ?? '演示卡'}`, () => insert(target, null));
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.webkitdirectory = true;
  picker.hidden = true;
  picker.onchange = () => {
    const files = [...picker.files];
    if (!files.length) return;
    cards.unshift({
      id: crypto.randomUUID(),
      name: files[0].webkitRelativePath.split('/')[0],
      files: files.map((file) => ({
        path: file.webkitRelativePath.slice(file.webkitRelativePath.indexOf('/')),
        file,
      })),
    });
    chooseCard(target);
  };
  content.append(picker);
  action('从本地文件夹创建 TF 卡', () => picker.click());
  for (const card of cards) {
    const owner = slots.find((p) => p.card?.id === card.id);
    const row = document.createElement('div');
    row.className = 'tf-row';
    const icon = document.createElement('span');
    icon.className = 'tf-shape';
    icon.textContent = 'micro TF';
    const label = document.createElement('span');
    label.textContent = `${card.name} · ${card.files.length} 个文件`;
    row.append(icon, label);
    content.append(row);
    if (owner) action(`弹出 U${owner.id} · ${owner.name}`, () => insert(owner, null));
    else {
      for (const slot of target ? [target] : slots)
        action(`插入 U${slot.id} · ${slot.name}`, () => insert(slot, card));
      action('从卡盒移除', () => {
        cards.splice(cards.indexOf(card), 1);
        chooseCard(target);
      });
    }
  }
  if (target && !target.demo) action('插入演示卡', () => insert(target, 'demo'));
  if (!slots.length) paragraph('添加 TF 读卡器或 DFPlayer Mini 后，点击卡槽插卡。');
}
$('#add').onclick = () => {
  modal('元件库');
  action('TF 卡盒', () => chooseCard(), '从本地文件夹制卡、插卡与弹出');
  for (const [model, [name, pins]] of Object.entries(models))
    if (model === 'logic') action(name, () => custom(true), '自定义真值表');
    else if (model === 'mx') action(name, chooseKeyboard, 'X1 / X2 / X3 / X4 / 2×2');
    else if (model === 'pushbutton') action(name, chooseCap, '7 色 · OUT VCC GND');
    else if (model !== 'pcb') action(name, () => add(part(model, 0, 0, 0)), pins);
};
$('#custom').onclick = () => custom(false);
function custom(logic) {
  modal('自定义元件');
  paragraph(
    logic
      ? '顺序为地、电源、输入、输出。table 按输入从全 0 到全 1 排列，示例为异或门。'
      : '按数据手册填写引脚名，顺序对应元件库中的模型。nets 可声明内部短接。',
  );
  const area = document.createElement('textarea');
  area.value = JSON.stringify(
    logic
      ? { name: '74HC86 XOR', model: 'logic', pins: ['GND', 'VCC', 'A', 'B', 'Y'], table: '0110' }
      : { name: 'MX Switch', model: 'key', pins: ['COM', 'NO'] },
    null,
    2,
  );
  content.append(area);
  const message = paragraph('');
  message.className = 'error';
  action('添加到画布', () => {
    try {
      add(definition(JSON.parse(area.value)));
    } catch (error) {
      message.textContent = error.message;
    }
  }).className = 'primary';
  action(logic ? '切换到机械键轴模板' : '切换到数字逻辑模板', () => custom(!logic));
  action('导入元件 JSON', () => choose('.json', (text) => add(definition(JSON.parse(text)))));
}
function choose(accept, fn) {
  const input = $('#file');
  input.accept = accept;
  input.value = '';
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 16 * 1024 * 1024) throw Error('文件超过 16 MB');
      await fn(await file.text(), file.name);
    } catch (error) {
      dialog.close();
      report(error);
    }
  };
  input.click();
}
$('#pcb').onclick = () =>
  choose('.kicad_pcb', (text, name) =>
    add(parsePCB(text, name.replace(/\.kicad_pcb$/i, '').slice(0, 48))),
  );
$('#open').onclick = () => {
  modal('导入');
  action('PinLab 工程', () => choose('.json', (text) => replace(load(JSON.parse(text)))), '.json');
  action(
    'Arduino 草图',
    () => choose('.ino,.cpp', (code) => replace({ ...project, code })),
    '.ino / .cpp',
  );
  action(
    '运行 Uno 固件',
    () =>
      choose('.hex', (text) => {
        parseHex(text);
        if (project.board !== 'uno') throw Error('请先切换到 Arduino Uno R3');
        dialog.close();
        run(text);
      }),
    '.hex',
  );
};
$('#help').onclick = () => {
  modal('操作指南');
  paragraph('黑白圆圈切换灰度预览。打印会自动适配整张电路并附接线表，不受当前平移和缩放影响。');
  paragraph('点击运行仿真，然后按住橙色十字轴芯，观察 LED、OLED 与串口。修改草图或电路后重新运行。');
  paragraph(
    '点击 TF 读卡器或 DFPlayer 的卡槽，从文件夹制卡并插入。卡盒只在当前页面有效，换卡后重新运行。',
  );
  paragraph(
    '依次点击两个引脚接线，Esc 取消；选中连线或元件后按 Delete 删除。拖动空白平移，滚轮缩放，双击元件板面放大丝印。',
  );
  paragraph(
    '面包板每列 A–E、F–J 各自导通，中央槽隔离。上下各有独立的正负轨，需要自行接电源和地。悬停查看引脚全名和同组孔。',
  );
  paragraph('默认使用 Arduino API 级 Wasm。Uno R3 可切换到 AVR 固件编译运行原版库，或直接导入 HEX。');
  paragraph(
    '元件库列出引脚顺序，自定义 JSON 可替换名称和引脚。KiCad 导入识别 J、P、CN、TP 连接器及同网焊盘。',
  );
};
