import test from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../compiler.js';
import { example } from '../src/examples.js';
import { boards, validate } from '../public/circuit.js';

test('examples have valid endpoints and compile on each target', async () => {
  for (const board of Object.keys(boards))
    for (const kind of [
      'counter',
      'u8g2',
      'blink',
      'breadboard',
      'clock',
      'analog',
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
    ]) {
      const bytes = await compile(validate(example(board, kind)).code, board);
      assert.ok(WebAssembly.validate(bytes), `${board}/${kind}`);
    }
});
test('Arduino library sources link nested C and C++ files with the sketch', async () => {
  const bytes = await compile(
    `#include <Counter.h>
    void setup(){ countPin(4); }
    void loop(){}`,
    'esp32',
    undefined,
    [
      {
        'Counter.h': 'void countPin(int);',
        'Counter.cpp':
          '#include <Arduino.h>\n#include "detail/count.h"\nvoid countPin(int p){ digitalWrite(p,count()); }',
        detail: { 'count.h': 'extern "C" int count();', 'count.c': 'int count(void){ return 23; }' },
      },
    ],
  );
  let output;
  const { instance } = await WebAssembly.instantiate(bytes, {
    lab: { write: (pin, n) => (output = [pin, n]) },
  });
  instance.exports._initialize();
  instance.exports.initSketch();
  assert.deepEqual(output, [4, 23]);
});
test('ESP profiles control target macros, memory queries and PSRAM detection', async () => {
  for (const [board, variant, expected] of [
    ['esp32s3', 'N8R16', 816],
    ['esp32s3', 'N16R8', 1608],
    ['esp32c3', 'N4', 400],
    ['c3zero', 'N4', 400],
  ]) {
    const bytes = await compile(
      `
      #if !defined(CONFIG_IDF_TARGET_ESP32S3) && !defined(CONFIG_IDF_TARGET_ESP32C3)
      #error Target missing
      #endif
      void setup(){
        int size=100*(ESP.getFlashChipSize()>>20);
        #ifdef BOARD_HAS_PSRAM
        if(psramFound()) size+=ESP.getPsramSize()>>20;
        #endif
        digitalWrite(2,size);
      }
      void loop(){}`,
      board,
      variant,
    );
    let result;
    const { instance } = await WebAssembly.instantiate(bytes, {
      lab: {
        write(pin, n) {
          result = n;
        },
      },
    });
    instance.exports.initSketch();
    assert.equal(result, expected);
  }
});
test('C++ serial output handles char buffers, numbers and board conditionals', async () => {
  const code = `
void setup() {
#ifdef ESP32
  Serial.print("ESP32:");
#endif
  Serial.print(LED_BUILTIN);
  Serial.printf(" %d ", 17);
  Serial.println(1.25);
}
void loop() {}`;
  for (const board of ['uno', 'esp32']) {
    let output = '';
    const { instance } = await WebAssembly.instantiate(await compile(code, board), {
      lab: {
        print(channel, ptr) {
          const bytes = new Uint8Array(instance.exports.memory.buffer, ptr);
          output += new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
        },
      },
      wasi_snapshot_preview1: { fd_write: () => 8, fd_seek: () => 8, fd_close: () => 8 },
    });
    instance.exports._initialize();
    instance.exports.initSketch();
    assert.equal(output, `${board === 'uno' ? '13' : 'ESP32:2'} 17 1.25\n`);
  }
});
