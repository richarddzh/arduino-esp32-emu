import { test, expect } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.part')).toHaveCount(4);
});
for (const board of ['esp32', 'uno', 'minima', 'esp32s3', 'esp32c3', 'c3zero', 's3dual', 'unor4wifi'])
  test(`${board}: press, display, serial, stop`, async ({ page }) => {
    await page.selectOption('#board', board);
    await page.click('#probe');
    await page.click('#run');
    await expect(page.locator('#serial')).toContainText('Ready', { timeout: 20000 });
    await expect(page.locator('#serial')).not.toContainText('not found');
    const pixels = () => page.locator('canvas').evaluate((c) => c.toDataURL());
    await expect
      .poll(() =>
        page.locator('canvas').evaluate((c) =>
          c
            .getContext('2d')
            .getImageData(0, 0, 128, 64)
            .data.some((v) => v),
        ),
      )
      .toBe(true);
    const before = await pixels();
    await page.locator('.press').hover();
    await page.mouse.down();
    await expect(page.locator('#serial')).toContainText('Count: 1');
    await expect(page.locator('.bulb')).not.toHaveCSS('box-shadow', 'none');
    await expect(page.locator('#signals')).toContainText('OUTHIGH');
    await expect.poll(pixels).not.toBe(before);
    await page.mouse.up();
    await expect(page.locator('.bulb')).toHaveCSS('box-shadow', 'none');
    await expect(page.locator('#serial')).not.toContainText('Count: 2');
    await page.click('#run');
    await expect(page.locator('#status')).toHaveText('已停止');
  });

test('R4 WiFi drives the onboard matrix and exposes RA4M1 and Qwiic roles', async ({ page }) => {
  await page.selectOption('#board', 'unor4wifi');
  await page.getByTitle('Arduino Uno R4 WiFi · SCL1').hover();
  await expect(page.locator('.pin-info')).toContainText('P400');
  await page.getByTitle('Arduino Uno R4 WiFi · 13', { exact: true }).hover();
  await expect(page.locator('.pin-info')).toContainText('P102');
  await page.click('#examples');
  await page.getByText('板载 12×8 LED 点阵').click();
  await page.click('#run');
  await expect(page.locator('.onboard .on')).toHaveCount(8, { timeout: 15000 });
  const positions = () =>
    page.locator('.onboard .on').evaluateAll((els) => els.map((el) => el.getAttribute('x')));
  const first = await positions();
  await expect.poll(positions).not.toEqual(first);
});
test('pin legends, shared breadboard strips, hole wiring and saved layout', async ({ page }) => {
  await page.click('#examples');
  await page.getByText('面包板 + LED 闪烁').click();
  await expect(page.locator('.hole')).toHaveCount(400);
  const target = page.getByTitle('面包板 · A12', { exact: true });
  await target.hover();
  await expect(page.locator('.hole.common')).toHaveCount(5);
  await expect(page.locator('.pin-info')).toContainText('A12 ↔ E12');
  await page.getByTitle('面包板 · B+1', { exact: true }).hover();
  await expect(page.locator('.hole.common')).toHaveCount(25);
  await page.click('#run');
  await expect(page.locator('.bulb')).not.toHaveCSS('box-shadow', 'none', { timeout: 15000 });
  await page.getByTitle('面包板 · F12', { exact: true }).click();
  await page.getByTitle('面包板 · G13', { exact: true }).click();
  await expect(page.locator('.wire')).toHaveCount(5);
  await page.reload();
  await expect(page.locator('.wire')).toHaveCount(5);
  await expect(page.locator('.hole.linked')).toHaveCount(6);
});
test('S3 profile persists across example load and selects the right compilation target', async ({
  page,
}) => {
  await page.selectOption('#board', 'esp32s3');
  await page.selectOption('#variant', 'N8R16');
  await page.click('#examples');
  await page.getByText('板卡与存储容量').click();
  await page.reload();
  await expect(page.locator('#variant')).toHaveValue('N8R16');
  await expect(page.locator('.pin[aria-disabled=true]')).toHaveCount(3);
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('PSRAM: 16 MB', { timeout: 15000 });
  await page.selectOption('#variant', 'N8');
  await expect(page.locator('.pin[aria-disabled=true]')).toHaveCount(0);
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('PSRAM: 0 MB');
});
test('model pin labels are visible, non-overlapping and never ellipsized', async ({ page }) => {
  for (const name of ['机械键轴', 'TF 读卡器', 'DFPlayer Mini', 'INMP441', 'RTC 时钟', '摇杆坐标']) {
    await page.click('#examples');
    await page.locator('#content button').filter({ hasText: name }).click();
    const errors = await page.locator('.part').evaluateAll((parts) =>
      parts.flatMap((part) => {
        const labels = [...part.querySelectorAll('.pin span')];
        if (labels.length !== part.querySelectorAll('.pin').length) return [part.className];
        return labels
          .filter((el, i) => {
            const rect = el.getBoundingClientRect();
            return (
              !rect.width ||
              !rect.height ||
              el.scrollWidth > el.clientWidth + 1 ||
              labels.slice(0, i).some((other) => {
                const r = other.getBoundingClientRect();
                return (
                  Math.min(r.right, rect.right) > Math.max(r.left, rect.left) + 1 &&
                  Math.min(r.bottom, rect.bottom) > Math.max(r.top, rect.top) + 1
                );
              })
            );
          })
          .map((el) => el.parentElement.title);
      }),
    );
    expect(errors).toEqual([]);
  }
});
test('custom component, wiring, undo, PCB import and persistence', async ({ page }) => {
  await page.click('#custom');
  await page.locator('.primary').click();
  const pin = page.locator('[title="MX Switch · COM"]');
  await pin.click();
  await page.locator('[title="ESP32 DevKit V1 · 5"]').click();
  await expect(page.locator('.wire')).toHaveCount(9);
  await page.click('#undo');
  await expect(page.locator('.wire')).toHaveCount(8);
  await page.click('#pcb');
  await page.setInputFiles('#file', 'examples/bridge.kicad_pcb');
  await expect(page.locator('.pcb .pin')).toHaveCount(4);
  await page.reload();
  await expect(page.locator('.pcb .pin')).toHaveCount(4);
  await expect(pin).toBeVisible();
});
test('V829 and slotted OLED retain logical connections despite different physical layouts', async ({
  page,
}) => {
  for (const [kind, model, expected] of [
    ['INMP441', 'inmpV829', '2048'],
    ['机械键轴', 'oledSlot', 'Ready'],
  ]) {
    await page.click('#examples');
    await page.locator('#content button').filter({ hasText: kind }).click();
    const p = await page.evaluate(() => JSON.parse(localStorage.getItem('pinlab.project.v1')));
    p.parts[0].model = model;
    await page.click('#open');
    await page.getByText('PinLab 工程').click();
    await page.setInputFiles('#file', {
      name: 'model.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(p)),
    });
    await expect(page.locator(`.${model}`)).toBeVisible();
    if (model === 'inmpV829') {
      const order = await page
        .locator('.inmpV829 .pin')
        .evaluateAll((pins) =>
          pins
            .sort((a, b) => a.offsetTop - b.offsetTop || a.offsetLeft - b.offsetLeft)
            .map((el) => el.textContent),
        );
      expect(order).toEqual(['SCK', 'WS', 'L/R', 'SD', 'VDD', 'GND']);
    }
    await page.click('#run');
    await expect(page.locator('#serial')).toContainText(expected, { timeout: 15000 });
    await expect(page.locator('#serial')).not.toContainText('not found');
  }
});
test('ST7789 portrait header, full resolution and animated lower half', async ({ page }) => {
  await page.click('#examples');
  await page.getByText(/ST7789/).click();
  const labels = await page
    .locator('.st7789 .pin')
    .evaluateAll((pins) => pins.sort((a, b) => a.offsetLeft - b.offsetLeft).map((el) => el.textContent));
  expect(labels).toEqual(['GND', 'VCC', 'SCL', 'SDA', 'RESET', 'A0', 'CS', 'BL']);
  await page.click('#run');
  const screen = page.locator('.st7789 canvas');
  const sample = () =>
    screen.evaluate((el) => {
      const ctx = el.getContext('2d');
      const col = ctx.getImageData(17, 178, 1, 82).data;
      return {
        width: el.width,
        height: el.height,
        alpha: ctx.getImageData(239, 319, 1, 1).data[3],
        bar: col.findIndex((v, i) => i % 4 === 1 && v > 150),
      };
    });
  await expect.poll(async () => (await sample()).alpha, { timeout: 15000 }).toBe(255);
  const first = await sample();
  expect([first.width, first.height]).toEqual([240, 320]);
  expect(first.bar).toBeGreaterThan(0);
  await expect.poll(async () => (await sample()).bar).not.toBe(first.bar);
});
test('ST7735 renders RGB565 colors and a moving object in landscape', async ({ page }) => {
  await page.click('#examples');
  await page.getByText(/ST7735/).click();
  const labels = await page
    .locator('.tft .pin')
    .evaluateAll((pins) => pins.sort((a, b) => a.offsetTop - b.offsetTop).map((el) => el.textContent));
  expect(labels).toEqual(['BLK', 'CS', 'DC', 'RES', 'SDA', 'SCL', 'VCC', 'GND']);
  await page.click('#run');
  const sample = () =>
    page.locator('.tft canvas').evaluate((el) => {
      const ctx = el.getContext('2d');
      const row = ctx.getImageData(0, 74, 160, 1).data;
      return {
        blue: Array.from(ctx.getImageData(10, 38, 1, 1).data),
        x: row.findIndex((v, i) => i % 4 === 0 && v === 255),
      };
    });
  await expect.poll(async () => (await sample()).x, { timeout: 15000 }).toBeGreaterThan(0);
  const first = await sample();
  expect(first.blue).toEqual([0, 0, 255, 255]);
  await expect.poll(async () => (await sample()).x).not.toBe(first.x);
});
test('DS3231 breakout flips without changing connections and persists EEPROM contents', async ({
  page,
}) => {
  await page.click('#examples');
  await page.getByText(/DS3231 蓝板/).click();
  await expect(page.locator('.ds3231 .pin')).toHaveCount(10);
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('Boot: 1\n', { timeout: 15000 });
  await page.click('.flip');
  await expect(page.locator('.battery-face')).toBeVisible();
  await expect(page.locator('#serial')).toContainText(' UTC');
  await page.reload();
  await expect(page.locator('.battery-face')).toBeVisible();
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('Boot: 2\n');
});
test('stick drag changes both axes, centers on release and keeps key independent', async ({ page }) => {
  await page.click('#examples');
  await page.getByText('摇杆坐标与按键').click();
  await expect(page.locator('.stick input')).toHaveCount(0);
  await page.click('#run');
  const serial = page.locator('#serial');
  await expect(serial).toContainText('X:2048  Y:2048  SW:1', { timeout: 15000 });
  await expect(page.locator('.power-light')).toHaveClass(/on/);
  const cap = page.locator('.cap');
  const rect = await cap.boundingBox();
  await cap.hover();
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width, rect.y);
  await expect(cap).toHaveClass(/dragging/);
  await expect(serial).toContainText('X:4095  Y:0  SW:1');
  await page.mouse.up();
  await expect(cap).not.toHaveClass(/dragging/);
  await page.click('#clear');
  await expect(serial).toContainText('X:2048  Y:2048  SW:1');
  await cap.focus();
  await page.keyboard.down('Space');
  await expect(serial).toContainText('SW:0');
  await page.keyboard.up('Space');
});
test('MX X2 counts both keys and saves custom 2×2 colors and contacts', async ({ page }) => {
  await page.click('#examples');
  await page.getByText('青轴 X2 · 加减计数器').click();
  await page.click('#run');
  const serial = page.locator('#serial');
  await expect(serial).toContainText('K1:', { timeout: 15000 });
  for (const [index, count] of [
    [0, -1],
    [1, 0],
  ]) {
    await page.locator('.mx-key').nth(index).hover();
    await page.mouse.down();
    await expect(serial).toContainText(`Count: ${count}`);
    await page.mouse.up();
  }
  await page.click('#add');
  await page.locator('#content button').filter({ hasText: '青轴键盘模块' }).click();
  await page.getByLabel('键盘布局').selectOption('2×2');
  await page.getByLabel('K4 帽色').selectOption('purple');
  await page.getByLabel('K4 触点').fill('BC');
  await page.getByText('添加到画布').click();
  await page.reload();
  await expect(page.locator('.mx-key')).toHaveCount(6);
  await expect(page.getByTitle('K4 · B ↔ C · 紫')).toBeVisible();
});
test('large button drives LED while held and accepts a different cap and polarity', async ({ page }) => {
  await page.click('#examples');
  await page.getByText('三针大按键 · 控制 LED').click();
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('Released', { timeout: 15000 });
  await page.locator('.pushbutton .press').hover();
  await page.mouse.down();
  await expect(page.locator('.bulb')).not.toHaveCSS('box-shadow', 'none');
  await page.mouse.up();
  await expect(page.locator('.bulb')).toHaveCSS('box-shadow', 'none');
  await page.click('#add');
  await page.getByText('大按键模块', { exact: false }).last().click();
  await expect(page.locator('.cap-option')).toHaveCount(7);
  await page.getByLabel('按键有效电平').selectOption('low');
  await page.getByText('蓝色', { exact: true }).click();
  await page.reload();
  await expect(page.getByTitle('蓝色 · 按下输出 LOW')).toBeVisible();
});
test('wire and module captions stay clear of every wire, including dense layouts', async ({ page }) => {
  for (const name of ['机械键轴', 'TF 读卡器', '面包板 + LED', '摇杆与大按键']) {
    await page.click('#examples');
    await page.locator('#content button').filter({ hasText: name }).click();
    const tags = page.locator('.wire-tag');
    await expect(tags).toHaveCount(await page.locator('.wire').count());
    if (name === '面包板 + LED') await expect(tags.first()).toContainText('U1.A12');
    const misplaced = await tags.evaluateAll((tags) =>
      tags
        .filter((tag, index) => {
          const rect = tag.getBoundingClientRect();
          if (!tag.textContent.includes(' ↔ ') || !rect.width || !rect.height) return true;
          const overlap = [...document.querySelectorAll('.part'), ...tags.slice(0, index)].some((el) => {
            const box = el.getBoundingClientRect();
            return (
              rect.left < box.right &&
              rect.right > box.left &&
              rect.top < box.bottom &&
              rect.bottom > box.top
            );
          });
          const line = document.querySelectorAll('.wire')[index];
          const pts = line
            .getAttribute('d')
            .slice(1)
            .split('L')
            .map((point) => {
              const [x, y] = point.split(' ').map(Number);
              return new DOMPoint(x, y).matrixTransform(line.getScreenCTM());
            });
          const vertical = rect.height > rect.width;
          const center = vertical ? (rect.top + rect.bottom) / 2 : (rect.left + rect.right) / 2;
          return (
            overlap ||
            !pts.slice(1).some((point, j) => {
              const a = pts[j],
                axis = vertical ? 'y' : 'x';
              return (
                (vertical ? a.x === point.x : a.y === point.y) &&
                center >= Math.min(a[axis], point[axis]) - 1 &&
                center <= Math.max(a[axis], point[axis]) + 1
              );
            })
          );
        })
        .map((tag) => tag.textContent),
    );
    expect(misplaced).toEqual([]);
    const collisions = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.label,.wire-tag')]
        .filter((el) => getComputedStyle(el).visibility !== 'hidden')
        .map((el) => el.getBoundingClientRect());
      return [...document.querySelectorAll('.wire')]
        .filter((line) => {
          const matrix = line.getScreenCTM();
          for (let i = 0; i <= line.getTotalLength(); i += 2) {
            const { x, y } = line.getPointAtLength(i).matrixTransform(matrix);
            if (
              boxes.some((b) => x > b.left - 1 && x < b.right + 1 && y > b.top - 1 && y < b.bottom + 1)
            )
              return true;
          }
          return false;
        })
        .map((line) => line.getAttribute('aria-label'));
    });
    expect(collisions).toEqual([]);
  }
  const tag = page.locator('.wire-tag').first();
  await tag.hover();
  await expect(page.locator('#wireInfo')).toContainText('↔');
  await page.click('#wireLabels');
  await expect(tag).toBeHidden();
});
test('serial adjustment clears DS3231 lostPower and survives a restart', async ({ page }) => {
  await page.click('#examples');
  await page.getByText(/DS3231 蓝板/).click();
  await page.click('#open');
  await page.getByText('Arduino 草图').click();
  await page.setInputFiles('#file', {
    name: 'clock.ino',
    mimeType: 'text/plain',
    buffer: Buffer.from(`#include <RTClib.h>
RTC_DS3231 rtc;
void setup(){
  rtc.begin();
  if(rtc.lostPower()) Serial.println(F("SET TIME"));
}
void loop(){
  if(Serial.available()>=20){
    char line[20]={};
    for(int i=0;i<19;i++) line[i]=Serial.read();
    Serial.read();
    DateTime dt(line);
    if(dt.isValid()) rtc.adjust(dt);
    else Serial.println("invalid");
  }
  if(!rtc.lostPower()){
    char stamp[]="YYYY-MM-DD hh:mm:ss";
    Serial.println(rtc.now().toString(stamp));
  }
  delay(100);
}`),
  });
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('SET TIME', { timeout: 15000 });
  const input = page.locator('#serialInput');
  await input.fill('2035-02-29T11:12:13');
  await input.press('Enter');
  await expect(page.locator('#serial')).toContainText('invalid');
  await input.fill('2036-02-29T11:12:13');
  await input.press('Enter');
  await expect(page.locator('#serial')).toContainText('2036-02-29 11:12:13');
  await page.reload();
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('2036-02-29 11:12:');
  await expect(page.locator('#serial')).not.toContainText('SET TIME');
});
test('joystick and button drive the screen through the sketch', async ({ page }) => {
  await page.click('#examples');
  await page.getByText('摇杆与大按键 · 彩屏联动').click();
  await page.click('#run');
  const pixel = (x) =>
    page
      .locator('.st7789 canvas')
      .evaluate((canvas, x) => [...canvas.getContext('2d').getImageData(x, 166, 1, 1).data], x);
  await expect.poll(() => pixel(120), { timeout: 15000 }).toEqual([0, 255, 255, 255]);
  const cap = page.locator('.cap');
  await cap.hover();
  await page.mouse.down();
  const box = await cap.boundingBox();
  await page.mouse.move(box.x + box.width + 20, box.y + box.height / 2);
  await expect.poll(() => pixel(220)).toEqual([0, 255, 255, 255]);
  await page.mouse.up();
  await expect.poll(() => pixel(120)).toEqual([0, 255, 255, 255]);
  await page.locator('.pushbutton .press').hover();
  await page.mouse.down();
  await expect.poll(() => pixel(120)).toEqual([255, 0, 0, 255]);
  await page.mouse.up();
  await expect.poll(() => pixel(120)).toEqual([0, 255, 255, 255]);
});
test('canvas background defaults to plain white and persists separately from the project', async ({
  page,
}) => {
  const viewport = page.locator('#viewport');
  const background = page.getByLabel('画布背景');
  await expect(viewport).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(viewport).toHaveCSS('background-image', 'none');
  await background.selectOption('gray');
  await expect(viewport).toHaveCSS('background-color', 'rgb(240, 243, 247)');
  await background.selectOption('dots');
  await page.reload();
  await expect(background).toHaveValue('dots');
  await expect(viewport).toHaveCSS('background-image', /radial-gradient/);
  await page.emulateMedia({ media: 'print' });
  await expect(viewport).toHaveCSS('background-image', 'none');
  await page.emulateMedia({ media: 'screen' });
  await background.selectOption('white');
  await expect(viewport).toHaveCSS('background-image', 'none');
  expect(await page.evaluate(() => localStorage.getItem('pinlab.project.v1'))).toBeNull();
});
test('monochrome print fits the circuit after zooming and lists each wire', async ({ page }) => {
  await page.click('#plus');
  await page.click('#plus');
  await page.click('#mono');
  await expect(page.locator('#scene')).toHaveCSS('filter', 'grayscale(1)');
  const before = await page.locator('#scene').evaluate((el) => el.style.transform);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#paper tbody tr')).toHaveCount(8);
  await expect(page.locator('#paper')).toContainText('U1 · OLED 128×64 · SCL');
  await expect(page.locator('#code')).toBeHidden();
  const styles = await page.locator('.wire').evaluateAll((lines) =>
    lines.map((line) => {
      const { strokeDasharray, strokeWidth } = getComputedStyle(line);
      return { strokeDasharray, strokeWidth };
    }),
  );
  expect(styles.every((s) => s.strokeDasharray === 'none' && s.strokeWidth === '3.5px')).toBe(true);
  const clipped = await page.locator('#viewport').evaluate((view) => {
    const bounds = view.getBoundingClientRect();
    return [...view.querySelectorAll('.part,.label,.wire,.pin span')].some((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.left < bounds.left || r.top < bounds.top || r.right > bounds.right || r.bottom > bounds.bottom
      );
    });
  });
  expect(clipped).toBe(false);
  await page.emulateMedia({ media: 'screen' });
  await expect.poll(() => page.locator('#scene').evaluate((el) => el.style.transform)).toBe(before);
});
test('local TF card moves between DFPlayer and MAX98357A and produces non-silent output', async ({
  page,
}, info) => {
  const folder = info.outputPath('music-card');
  mkdirSync(join(folder, 'mp3'), { recursive: true });
  writeFileSync(join(folder, 'demo.txt'), 'Mounted local TF');
  const wav = Buffer.alloc(44 + 16000);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(16000, 40);
  for (let i = 0; i < 8000; i++)
    wav.writeInt16LE(Math.round(16000 * Math.sin((i * Math.PI) / 10)), 44 + 2 * i);
  writeFileSync(join(folder, 'mp3', '0001.wav'), wav);
  await page.evaluate(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (node, ...args) {
      if (node === this.context.destination) {
        window.meter = this.context.createAnalyser();
        connect.call(this, window.meter);
      }
      return connect.call(this, node, ...args);
    };
  });
  const audible = () =>
    page.evaluate(() => {
      if (!window.meter) return false;
      const data = new Float32Array(2048);
      window.meter.getFloatTimeDomainData(data);
      return data.some((x) => Math.abs(x) > 0.02);
    });
  await page.click('#examples');
  await page.getByText(/DFPlayer Mini/).click();
  await page.click('.tf-slot');
  await page.setInputFiles('#content input[type=file]', folder);
  await page.getByText('插入 U1', { exact: false }).click();
  await expect(page.locator('.tf-slot')).toContainText('music-card');
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('Tracks: 1', { timeout: 20000 });
  await expect.poll(audible).toBe(true);
  await expect(page.locator('#serial')).toContainText('Finished: 1 BUSY: 1');
  expect(await page.evaluate(() => localStorage.getItem('pinlab.project.v1'))).not.toContain(
    'music-card',
  );
  await page.click('.tf-slot');
  await page.getByText('弹出 · music-card').click();
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('Check TF card');
  await page.click('#run');
  await page.evaluate(() => (window.meter = null));
  await page.click('#examples');
  await page.getByText(/TF 读卡器/).click();
  await page.click('.tf-slot');
  await page.getByText('插入 U1', { exact: false }).click();
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('Mounted local TF');
  await expect.poll(audible).toBe(true);
});
for (const engine of ['wasm', 'avr'])
  test(`U8g2 ${engine} draws text inside the frame on the wired OLED`, async ({ page }) => {
    test.skip(engine === 'avr' && !process.env.PINLAB_AVR, 'Requires Arduino CLI, arduino:avr and U8g2');
    test.setTimeout(120000);
    await page.selectOption('#board', 'uno');
    await page.click('#examples');
    await page.getByText(/U8g2/).click();
    await page.selectOption('#backend', engine);
    await page.click('#run');
    await expect(page.locator('#status')).toContainText(engine === 'avr' ? 'AVR' : 'Wasm', {
      timeout: 90000,
    });
    await expect
      .poll(
        () =>
          page.locator('.oled canvas').evaluate((canvas) => {
            const ctx = canvas.getContext('2d');
            return (
              ctx.getImageData(0, 0, 1, 1).data[3] === 255 &&
              ctx.getImageData(5, 5, 115, 20).data.some((value) => value)
            );
          }),
        { timeout: 15000 },
      )
      .toBe(true);
  });
test('library manager enables an installed ArduinoJson library in the Wasm sketch', async ({ page }) => {
  test.skip(!process.env.PINLAB_ARDUINOJSON, 'Requires Arduino CLI and ArduinoJson 7');
  await page.click('#libraries');
  await page.getByLabel(/ArduinoJson ·/).check();
  await page.click('#close');
  await page.reload();
  await page.click('#open');
  await page.getByText('Arduino 草图').click();
  await page.setInputFiles('#file', {
    name: 'json.ino',
    mimeType: 'text/plain',
    buffer: Buffer.from(`#include <ArduinoJson.h>
void setup() {
  JsonDocument doc;
  deserializeJson(doc, R"({"value":42})");
  Serial.println(doc["value"].as<int>());
}
void loop(){ delay(100); }`),
  });
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('42', { timeout: 20000 });
});
test('analog and TF models', async ({ page }) => {
  await page.click('#examples');
  await page.getByText(/TF 读卡器/).click();
  await page.click('#run');
  await expect(page.locator('#serial')).toContainText('Hello from PinLab TF!', { timeout: 20000 });
  await page.locator('.mic input').fill('3699');
  await expect(page.locator('#serial')).toContainText('MIC: 3699');
});
test('compile diagnostics and terminating a non-yielding sketch', async ({ page }) => {
  async function sketch(code) {
    await page.click('#open');
    await page.getByText('Arduino 草图').click();
    await page.setInputFiles('#file', {
      name: 'test.ino',
      mimeType: 'text/plain',
      buffer: Buffer.from(code),
    });
    await page.click('#run');
  }
  await sketch('void setup(){ broken; } void loop(){}');
  await expect(page.locator('#serial')).toContainText('sketch.ino:1', { timeout: 20000 });
  await sketch('void setup(){} void loop(){while(true){digitalWrite(2,HIGH);}}');
  await expect(page.locator('#status')).toContainText('运行中');
  await page.click('#run');
  await expect(page.locator('#status')).toHaveText('已停止');
});
test('Uno AVR executes GPIO instructions', async ({ page }) => {
  await page.selectOption('#board', 'uno');
  await page.click('#open');
  await page.getByText('运行 Uno 固件').click();
  // SBI DDRB,5; SBI PORTB,5; RJMP -1
  const hex = process.env.UNO_HEX
    ? readFileSync(process.env.UNO_HEX)
    : Buffer.from(':06000000259A2D9AFFCFa6\n:00000001FF');
  await page.setInputFiles('#file', { name: 'blink.hex', mimeType: 'text/plain', buffer: hex });
  await expect(page.locator('#status')).toContainText('AVR');
  await expect(page.locator('.bulb')).not.toHaveCSS('box-shadow', 'none');
  if (process.env.UNO_HEX) {
    await expect(page.locator('#serial')).toContainText('Uno ready');
    await expect(page.locator('.bulb')).toHaveCSS('box-shadow', 'none');
  }
});
