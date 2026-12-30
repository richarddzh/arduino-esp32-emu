import { boards, definition, models } from '../public/circuit.js';

export function part(model, id, x, y) {
  const [name, pins] = models[model];
  return { model, id, x, y, ...definition({ model, name, pins: pins.split(' ') }) };
}

export function example(board, kind = 'counter') {
  const { uno, key, led, analog, cs, audio } = boards[board];
  const [sda, scl] = boards[board].bus;
  const power = uno ? '5V' : '3V3';
  const ground = board === 'c3zero' ? 'GND' : 'GND2';
  const s3 = boards[board].chip === 'ESP32-S3';
  const parts = [],
    wires = [];
  function add(model, x, y, pins) {
    const p = part(model, parts.length + 1, x, y);
    parts.push(p);
    pins.forEach((pin, i) => wires.push([`m:${pin === 'GND2' ? ground : pin}`, `${p.id}:${p.pins[i]}`]));
  }
  let code;
  if (kind === 'u8g2') {
    add('oled', 490, 90, ['GND2', power, scl, sda]);
    code = `#include <U8g2lib.h>
U8G2_SSD1306_128X64_NONAME_F_HW_I2C oled(U8G2_R0, U8X8_PIN_NONE);

void setup() {
  oled.begin();
  oled.setFont(u8g2_font_6x10_tf);
}

void loop() {
  oled.clearBuffer();
  oled.drawFrame(0, 0, 128, 64);
  oled.drawStr(10, 20, "Hello U8g2!");
  oled.setCursor(10, 44);
  oled.print(millis() / 1000);
  oled.sendBuffer();
  delay(200);
}`;
  } else if (kind === 'counter') {
    add('oled', 470, 73, ['GND2', power, scl, sda]);
    add('key', 478, 397, [key, 'GND2']);
    add('led', 658, 392, [led, 'GND2']);
    code = `#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 oled(128, 64, &Wire, -1);
const int KEY = ${key};
const int LED = ${led};
int count = 0;
bool last = false;

void setup() {
  Serial.begin(115200);
  pinMode(KEY, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Wire.begin();
  if (!oled.begin(SSD1306_SWITCHCAPVCC, 0x3C))
    Serial.println("OLED not found");
  Serial.println("Ready · Press the key");
}

void loop() {
  bool down = digitalRead(KEY) == LOW;
  digitalWrite(LED, down);
  if (down && !last) {
    count++;
    Serial.print("Count: ");
    Serial.println(count);
  }
  last = down;
  oled.clearDisplay();
  oled.setTextColor(WHITE);
  oled.setCursor(6, 5);
  oled.println("PINLAB  /  COUNTER");
  oled.setTextSize(3);
  oled.setCursor(6, 26);
  oled.print(count);
  oled.setTextSize(1);
  oled.display();
  delay(20);
}`;
  } else if (kind === 'blink' || kind === 'breadboard') {
    if (kind === 'breadboard') {
      add('breadboard', 32, s3 ? 675 : 520, []);
      add('led', 543, 200, []);
      wires.push([`m:${led}`, '1:A12'], ['1:E12', '2:A'], [`m:${ground}`, '1:T-3'], ['1:T-23', '2:K']);
    } else add('led', 532, 234, [led, 'GND2']);
    code = `void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(500);
  digitalWrite(LED_BUILTIN, LOW);
  delay(500);
}`;
  } else if (kind === 'analog') {
    add('stick', 485, 195, ['GND2', power, analog[0], analog[1], key]);
    code = `void setup() {
  Serial.begin(115200);
  pinMode(${key}, INPUT_PULLUP);
}

void loop() {
  Serial.printf("X:%d  Y:%d  SW:%d\\n",
    analogRead(A0), analogRead(A1),
    digitalRead(${key}));
  delay(200);
}`;
  } else if (kind === 'dfplayer') {
    const [rx, tx, busy] = uno ? [10, 11, 7] : board === 'esp32' || s3 ? [16, 17, 4] : [4, 5, 6];
    add('dfplayer', 530, 80, [board === 'esp32' ? 'VIN' : '5V', tx, rx]);
    parts[0].demo = true;
    add('speaker', 535, 520, []);
    wires.push([`m:${ground}`, '1:GND'], [`m:${busy}`, '1:BUSY'], ['1:SPK2', '2:−'], ['1:SPK1', '2:+']);
    code = `#include <DFRobotDFPlayerMini.h>
${
  uno
    ? `#include <SoftwareSerial.h>
SoftwareSerial playerSerial(${rx}, ${tx});`
    : 'HardwareSerial playerSerial(1);'
}
DFRobotDFPlayerMini player;
bool ready;

void setup() {
  Serial.begin(115200);
  playerSerial.begin(9600${uno ? '' : `, SERIAL_8N1, ${rx}, ${tx}`});
  pinMode(${busy}, INPUT);
  ready = player.begin(playerSerial);
  if (!ready) {
    Serial.println("Check TF card and RX/TX");
    return;
  }
  Serial.printf("Tracks: %d\\n", player.readFileCounts());
  player.volume(15);
  player.play(1);
}

void loop() {
  if (ready && player.available()) {
    if (player.readType() == DFPlayerPlayFinished) {
      Serial.printf("Finished: %d BUSY: %d\\n", player.read(), digitalRead(${busy}));
      player.next();
    } else Serial.println("Playback error");
  }
  delay(50);
}`;
  } else if (kind === 's3audio' && board === 'esp32s3') {
    add('amp', 264, 160, []);
    add('speaker', 488, -100, []);
    add('supply5v', -38, 420, []);
    add('inmp', 944, 42, ['GND3', '3V3', 4, 5, 7, 'GND3']);
    add('sd', 180, 675, ['GND', '3V3_2', 12, 11, 13, 10]);
    parts[4].demo = true;
    add('button', 1180, 756, [14, 'GND2']);
    wires.push(
      ['m:4', '1:BCLK'],
      ['m:5', '1:LRC'],
      ['m:6', '1:DIN'],
      ['1:OUT-', '2:−'],
      ['1:OUT+', '2:+'],
      ['3:5V', '1:VIN'],
      ['3:GND', '1:GND'],
      ['1:GND', 'm:GND'],
    );
    code = `#include <Audio.h>
#include <SD.h>
Audio audio;
bool last = HIGH;

void setup() {
  Serial.begin(115200);
  pinMode(14, INPUT_PULLUP);
  audio.setPinout(4, 5, 6);
  audio.setVolume(10);
  if (!SD.begin(10)) Serial.println("Check TF card");
}

void loop() {
  bool key = digitalRead(14);
  if (last && !key && !audio.connecttoFS(SD, "/"))
    Serial.println("Check TF card and speaker");
  last = key;
  audio.loop();
  Serial.printf("INMP441: %d\\n", inmp441Read(4, 5, 7, false));
  delay(40);
}`;
    return { board, variant: 'N16R8', position: { x: 785, y: 402 }, parts, wires, code };
  } else if (kind === 'media') {
    add('sd', 462, 55, ['GND2', power, ...boards[board].spi, cs]);
    parts[0].demo = true;
    add('mic', 462, 326, ['GND2', power, analog[0]]);
    if (!uno) {
      const y = s3 ? 720 : 620;
      add('amp', 90, y, ['GND2', power, ...audio]);
      add('speaker', 488, y + 45, []);
      wires.push(['3:OUT-', '4:−'], ['3:OUT+', '4:+']);
    }
    code = `#include <SD.h>
${
  uno
    ? ''
    : `#include <Audio.h>
Audio audio;
`
}

void setup() {
  Serial.begin(115200);
  if (!SD.begin()) {
    Serial.println("TF not found");
    return;
  }
  File f = SD.open("/demo.txt");
  while (f.available())
    Serial.print((char)f.read());
  f.close();${
    uno
      ? ''
      : `
  audio.setPinout(${audio.join(', ')});
  audio.setVolume(10);
  // "/" selects the first audio file on the card.
  if (!audio.connecttoFS(SD, "/")) Serial.println("Check audio file and speaker");`
  }
}

void loop() {
  ${uno ? '' : 'audio.loop();\n  '}int level = analogRead(A0);
  Serial.printf("MIC: %d\\n", level);${
    uno
      ? ''
      : `
  if (level > 3000) tone(${audio[2]}, 440, 100);`
  }
  delay(400);
}`;
  } else if (kind === 'inmp') {
    const sd = board === 'esp32' ? 18 : 6;
    add('inmp', 490, 185, [ground, '3V3', 4, 5, sd, ground]);
    code = `void setup() { Serial.begin(115200); }
void loop() {
  // SCK, WS, SD, left channel
  Serial.println(inmp441Read(4, 5, ${sd}, false));
  delay(150);
}`;
  } else if (kind === 'controls') {
    const [dc, rst, sw, button] = uno
      ? [9, 8, 2, 3]
      : s3
        ? [6, 7, 4, 5]
        : board === 'esp32'
          ? [16, 17, 4, 27]
          : [2, 3, 10, 9];
    add('st7789', 558, 123, [ground, '3V3', ...boards[board].spi.slice(0, 2), rst, dc, cs, '3V3']);
    add('stick', 40, 760, [ground, power, analog[0], analog[1], sw]);
    add('pushbutton', 521, 777, [button, power, ground]);
    code = `#include <Adafruit_ST7789.h>
Adafruit_ST7789 tft(SS, ${dc}, ${rst});
const int SW = ${sw}, BUTTON = ${button};
const int ADC_MAX = ${uno ? 1023 : 4095};

void setup() {
  Serial.begin(115200);
  pinMode(SW, INPUT_PULLUP);
  pinMode(BUTTON, INPUT);
  tft.init(240, 320);
  tft.fillScreen(ST77XX_BLACK);
  tft.setTextSize(2);
  tft.setCursor(18, 16);
  tft.print("XY / INPUT TEST");
}

void loop() {
  int x = map(analogRead(A0), 0, ADC_MAX, 20, 220);
  int y = map(analogRead(A1), 0, ADC_MAX, 66, 266);
  bool pressed = digitalRead(BUTTON);
  bool center = !digitalRead(SW);
  tft.fillRect(0, 42, 240, 278, ST77XX_BLACK);
  tft.drawRect(8, 54, 224, 224, ST77XX_BLUE);
  tft.drawLine(120, 54, 120, 277, 0x3186);
  tft.drawLine(8, 166, 231, 166, 0x3186);
  tft.fillCircle(x, y, 10, pressed ? ST77XX_RED : ST77XX_CYAN);
  if (center) tft.drawCircle(x, y, 15, ST77XX_YELLOW);
  tft.setCursor(16, 290);
  tft.printf("X%3d Y%3d K%d B%d", x, y, center, pressed);
  delay(25);
}`;
  } else if (kind === 'tft' || kind === 'st7789') {
    const [dc, rst] = uno ? [9, 8] : s3 ? [6, 7] : board === 'esp32' ? [16, 17] : [2, 3];
    add(kind, kind === 'st7789' ? 526 : 472, kind === 'st7789' ? 110 : 155, [
      ground,
      '3V3',
      ...boards[board].spi.slice(0, 2),
      rst,
      dc,
      cs,
      '3V3',
    ]);
    code =
      kind === 'st7789'
        ? `#include <Adafruit_ST7789.h>
Adafruit_ST7789 tft(SS, ${dc}, ${rst});
const uint16_t bg = 0x0843;

void setup() {
  tft.init(240, 320);
  tft.setRotation(0);
  tft.fillScreen(bg);
  tft.setTextColor(ST77XX_CYAN);
  tft.setTextSize(2);
  tft.setCursor(16, 16);
  tft.print("PINLAB  /  SPI");
  tft.setTextColor(ST77XX_WHITE);
  tft.setTextSize(4);
  tft.setCursor(16, 55);
  tft.print("ST7789");
  tft.setTextSize(2);
  tft.setCursor(16, 104);
  tft.print("240 x 320");
  for (int i = 0; i < 208; i++) {
    uint16_t c = tft.color565(i, 220-i, 240);
    tft.drawLine(16+i, 140, 16+i, 157, c);
  }
  tft.setCursor(16, 280);
  tft.print("RGB565  /  2.4 in");
}

void loop() {
  float t = millis() * 0.004;
  tft.fillRect(16, 178, 208, 82, bg);
  for (int i = 0; i < 26; i++) {
    int h = 42 + 35*sin(t + i*0.35);
    tft.fillRect(16+i*8, 260-h, 6, h,
      tft.color565(30+i*7, 228, 180));
  }
  delay(40);
}`
        : `#include <Adafruit_ST7735.h>
Adafruit_ST7735 tft(SS, ${dc}, ${rst});

void setup() {
  tft.initR(INITR_BLACKTAB);
  tft.setRotation(1);
  tft.fillScreen(ST77XX_BLACK);
  tft.setTextColor(ST77XX_CYAN);
  tft.setTextSize(2);
  tft.setCursor(12, 9);
  tft.print("PinLab");
  tft.drawRect(10, 38, 140, 72, ST77XX_BLUE);
}

void loop() {
  int x = 21 + (millis() / 20) % 118;
  tft.fillRect(11, 39, 138, 70, ST77XX_BLACK);
  tft.fillCircle(x, 74, 9, ST77XX_ORANGE);
  delay(30);
}`;
  } else if (kind === 'mx') {
    const right = key + 1;
    add('mx', 498, 175, [key, ground, right, ground]);
    code = `const int LEFT_KEY = ${key}, RIGHT_KEY = ${right};
int count = 0;

void setup() {
  Serial.begin(115200);
  pinMode(LEFT_KEY, INPUT_PULLUP);
  pinMode(RIGHT_KEY, INPUT_PULLUP);
  Serial.println("K1: -1   K2: +1");
}

void loop() {
  static bool lastLeft, lastRight;
  bool left = digitalRead(LEFT_KEY) == LOW;
  bool right = digitalRead(RIGHT_KEY) == LOW;
  if ((left && !lastLeft) || (right && !lastRight)) {
    if (left && !lastLeft) count--;
    if (right && !lastRight) count++;
    Serial.printf("Count: %d\\n", count);
  }
  lastLeft = left;
  lastRight = right;
  delay(10);
}`;
  } else if (kind === 'pushbutton') {
    add('pushbutton', 495, 80, [key, power, ground]);
    add('led', 522, 387, [led, ground]);
    code = `const int BUTTON = ${key};

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON, INPUT);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  static int last = -1;
  int level = digitalRead(BUTTON);
  digitalWrite(LED_BUILTIN, level);
  if (level != last) {
    Serial.println(level ? "Pressed" : "Released");
    last = level;
  }
  delay(10);
}`;
  } else if (kind === 'ds3231') {
    add('ds3231', 505, 98, [ground, '3V3', scl, sda]);
    code = `#include <Wire.h>
#include <RTClib.h>
RTC_DS3231 rtc;
const byte EEPROM_ADDR = 0x57;

void setup() {
  Serial.begin(115200);
  Wire.begin();
  if (!rtc.begin()) {
    Serial.println("RTC not found");
    return;
  }
  rtc.writeSqwPinMode(DS3231_SquareWave1Hz);
  Wire.beginTransmission(EEPROM_ADDR);
  Wire.write(0); Wire.write(0);
  if (Wire.endTransmission(false) ||
      Wire.requestFrom(EEPROM_ADDR, 1) != 1) {
    Serial.println("EEPROM not found");
    return;
  }
  byte boots = Wire.read();
  boots = boots == 255 ? 1 : boots + 1;
  Wire.beginTransmission(EEPROM_ADDR);
  Wire.write(0); Wire.write(0);
  Wire.write(boots);
  if (Wire.endTransmission() == 0)
    Serial.printf("Boot: %u\\n", boots);
}

void loop() {
  DateTime now = rtc.now();
  Serial.printf("%02d:%02d:%02d UTC\\n",
    now.hour(), now.minute(), now.second());
  delay(1000);
}`;
  } else if (kind === 'onboard') {
    code = `#include <Arduino_LED_Matrix.h>
ArduinoLEDMatrix matrix;
byte pixels[8][12] = {};

void setup() {
  matrix.begin();
}

void loop() {
  int pos = (millis() / 120) % 12;
  for (int y = 0; y < 8; y++)
    for (int x = 0; x < 12; x++)
      pixels[y][x] = (x == (pos + y) % 12);
  matrix.renderBitmap(pixels, 8, 12);
  delay(120);
}`;
  } else if (kind === 'memory') {
    code = `void setup() {
  Serial.begin(115200);
#ifdef ESP32
  Serial.println(ESP.getChipModel());
  Serial.printf("Flash: %u MB\\n", ESP.getFlashChipSize() >> 20);
  Serial.printf("PSRAM: %u MB\\n", ESP.getPsramSize() >> 20);
#elif defined(ARDUINO_UNOWIFIR4)
  Serial.println("UNO R4 WiFi");
#elif defined(ARDUINO_UNOR4_MINIMA)
  Serial.println("UNO R4 Minima");
#else
  Serial.println("UNO R3");
#endif
}

void loop() { delay(1000); }`;
  } else {
    add('rtc', 476, 80, ['GND2', power, scl, sda]);
    add('matrix', 476, 356, ['GND2', power, key]);
    code = `#include <RTClib.h>
RTC_DS3231 rtc;

void setup() {
  Serial.begin(115200);
  if (!rtc.begin()) Serial.println("No RTC");
}

void loop() {
  DateTime now = rtc.now();
  Serial.printf("%02d:%02d:%02d UTC\\n",
    now.hour(), now.minute(), now.second());
  for (int i = 0; i < 8; i++)
    matrixRow(${key}, i, 1 << ((now.second()+i)%8));
  delay(1000);
}`;
  }
  return { board, code, parts, wires };
}
