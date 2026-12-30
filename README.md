# PinLab · Arduino / ESP32 本地电路实验室

在浏览器中编辑 C++、拖放元件、连接引脚，观察串口、GPIO、OLED 和 LED。Node.js 在本机编译，仿真在浏览器 Worker 中运行。无需云账号、实物或系统 C++ 编译器。

## 启动

使用 **Node.js 22.13+（推荐 24 LTS）、npm 10+** 和近期的 Chrome、Edge 或 Chromium。首次安装下载的是项目本地的 Wasm 版 LLVM，**不需要另装 Clang、Visual Studio、Python、Arduino IDE 或 ESP-IDF**。在项目根目录执行：

```powershell
npm.cmd ci
npm.cmd start
```

macOS / Linux 将 `npm.cmd` 换成 `npm`。打开 **[http://127.0.0.1:4173](http://127.0.0.1:4173)**，不要双击 HTML 或换用其他主机名。端口冲突可先设置 `$env:PORT=4180`。停止服务按 Ctrl+C。

1. 默认打开 ESP32 键轴计数器。点击 **运行仿真**，按住橙色十字轴芯：LED 点亮，OLED 和串口计数加一；松开后灯灭。波形按钮显示实时引脚读数。
2. 拖动元件或开发板；拖动空白平移，滚轮缩放。双击元件板面放大丝印，悬停显示完整引脚名。依次点两个引脚接线，Esc 取消。点选导线或元件，按 Delete 删除。试着删掉键轴地线再运行，计数不应再增加。
3. **示例**提供面包板、摇杆、点动按键、青轴、OLED、两种 SPI 彩屏、RTC 和音频模块等电路。运行中修改代码或拓扑会停止仿真。画布支持 50 步撤销，编辑器有独立的文本撤销。
4. 页面自动保存当前工程到本浏览器的 localStorage；通过 **导出** 备份 JSON。**导入**支持工程、单文件 `.ino` / `.cpp` 和 Uno `.hex`。切换工程前建议导出，运行现场和固件不随工程保存。

## 丝印、交互与打印

画布右下角的背景菜单可切换**纯白（默认，无网格点）、浅灰、点阵**。切换立即生效，不会停止仿真。选择保存在当前浏览器，不随工程导出，打印始终使用纯白背景。

每个可接线引脚都有常显丝印；悬停或键盘聚焦可查看完整名称，双击元件板面放大。按钮、键轴和键帽支持鼠标、触摸、空格和 Enter；按下时有下沉和描边反馈。摇杆支持拖动回中和独立 K 键。未运行时可以试按，只有点击「运行仿真」后草图才会读取输入。

连线使用等宽彩色实线，优先避开元件，兼顾交叉、长度和转弯次数。标签图标切换两端引脚名（含面包板孔位）。标注平行放在线段一侧，避开导线、元件和已有标注，密集时向外围移位。悬停连线或标注，底栏显示完整端点。点击半黑圆预览灰度，打印机图标或 Ctrl+P 打印。推荐使用横向 A4、默认比例、关闭浏览器页眉页脚。第一张自动适配整个电路，后续页是带编号和完整引脚名的接线表。已连接孔用实心标记。小件和排针间距按可读性放大，不按打印图推算焊盘尺寸。

**联动示例**：打开「示例 → 摇杆与大按键 · 彩屏联动」并运行。拖动摇杆控制 ST7789 上的光点，按 K 显示黄圈，按住红色按键让光点变红。信号由草图读取接线网络后绘制，不是预录动画。

## 依赖与离线运行

执行 `npm.cmd ci` 时 npm 按 [package-lock.json](package-lock.json) 下载并校验依赖。下表是当前锁文件的直接依赖，**不是**要求手动逐个安装的清单。版本变更以后以锁文件为准。

|依赖|锁定版本|用途与加载阶段|
|---|---|---|
|`@yowasp/clang`|`22.0.0-git20695-13`|Node 编译线程中的 LLVM、Clang++、LLD 及 WASI 目标头文件/库；首次编译草图时加载|
|`esbuild`|`0.27.7`|`npm start` 自动运行 `prestart`，构建 UI 和 AVR Worker；依赖对应 OS/CPU 的原生可执行包，不要跨平台复制 `node_modules`|
|`codemirror`、`@codemirror/lang-cpp`、`@codemirror/theme-one-dark`|`6.0.2`、`6.0.3`、`6.1.3`|浏览器编辑器、C++ 语法、主题；不负责执行代码|
|`lucide`|`0.562.0`|工具栏 SVG 图标，随 UI 打包|
|`avr8js`|`0.21.2`|浏览器中的 Uno R3 指令级执行器，仅 HEX 路径使用|
|`@audio/decode-wma`|`1.4.0`|浏览器内解码 WMA，使用 [LGPL-2.1-or-later 解码器](https://github.com/audiojs/decode/tree/master/packages/decode-wma)；MP3、WAV 使用 Web Audio|
|`@playwright/test`|`1.66.1`|开发依赖，浏览器自动化；浏览器程序另装，Windows 默认使用已安装的 Edge|
|`prettier`|`3.10.3`|开发依赖，仅格式化源码；单元测试使用 Node 内置 `node:test`|

**LLVM 在哪里？** 本次核对的 npm 压缩包为 26,954,747 字节（约 25.7 MiB），解包后本包文件合计 104,406,128 字节（约 99.6 MiB），不含 npm 缓存、其他依赖或编译运行内存。`node_modules\@yowasp\clang\gen` 内有 `llvm.core.wasm`（74,467,624 字节）、`llvm-resources.tar`（29,634,560 字节）、辅助 Wasm 和 JS 包装。资源由 Node 从磁盘读取，不写系统 PATH，也不会把整套 LLVM 发给浏览器。冷启动日志中的 `yowasp-llvm: fetched` 是资源加载进度，并不意味着再次从公网下载。

**离线使用**：首次需能访问配置的 npm registry（默认 `registry.npmjs.org`）。只运行应用可用 `npm.cmd ci --omit=dev`。安装完成后保留 `node_modules`，日常直接 `npm.cmd start`，浏览器仅访问本机服务。不要每次都 `ci`，它会清空已有依赖再安装。离线重装仅在同一平台的 npm 缓存完整时使用 `npm.cmd ci --offline --no-audit`。Playwright 浏览器及 Arduino 板卡包有独立下载和缓存，不包含在 LLVM 中。

```powershell
node -v
npm.cmd -v
npm.cmd ls --depth=0
Get-ChildItem .\node_modules\@yowasp\clang\gen
npm.cmd run build
```

若 esbuild 缺失，确认没有跳过平台相关可选依赖，在目标机器用 `npm.cmd ci --include=optional` 重装。若提示跨源隔离失败，请直接访问上面的回环地址，检查浏览器控制台 `crossOriginIsolated` 为 `true`。需要 WebAssembly、Worker、SharedArrayBuffer、Atomics 和 OffscreenCanvas；功放还需要 Web Audio，工程自动保存需要 localStorage。

## 开发板和存储配置

|开发板|LED / A0 / A1|I²C SDA / SCL|SPI SCK / MOSI / MISO / SS|Flash / PSRAM 选项|
|---|---|---|---|---|
|Uno R3、Uno R4 Minima|13 / 14 / 15|18 / 19|13 / 11 / 12 / 10|无 ESP 配置|
|Uno R4 WiFi|13 / 14 / 15|18 / 19，Wire1 为 27 / 26|13 / 11 / 12 / 10|RA4M1 主控，S3 为板载协处理器|
|ESP32 DevKit V1|2 / 36 / 39|21 / 22|18 / 23 / 19 / 5|N4、N8、N16|
|ESP32-C3-DevKitM-1|8 / 0 / 1|8 / 9|4 / 6 / 5 / 7|N4|
|ESP32-C3-Zero|10 / 0 / 1|8 / 9|4 / 6 / 5 / 7|N4|
|ESP32-S3-DevKitC-1 v1.1|38 / 1 / 2|8 / 9|12 / 11 / 13 / 10|N8、N8R2、N8R8、N16R8、N32R16V、N8R16（自定义）|
|ESP32-S3 双 USB-C（参考图款）|48 / 1 / 2|8 / 9|12 / 11 / 13 / 10|默认 N16R8，其余选项同上|

在顶部选择板卡和容量，再打开 **示例 → 板卡与存储容量**。`N8R16` 表示 8 MiB Flash、16 MiB PSRAM，是模拟组合，不代表官方在售型号。选择会写入工程，影响 `ESP.getChipModel()`、`ESP.getFlashChipSize()`、`ESP.getPsramSize()`、`psramFound()`、`BOARD_HAS_PSRAM` 和目标宏。S3 八线存储配置（这里为 R8/R16）保留 GPIO35–37，已接线时须先断开。**不模拟真实内存分配、Flash 分区、时序和容量耗尽**。C3/S3 的 RGB 灯简化为对应 GPIO 上的单色状态灯。

**Uno R4 Minima / WiFi**：上排 SDA/SCL 与下排 A4/D18、A5/D19 分别内部导通。悬停可查看 RA4M1 端口（例如 `P101`）、ADC 通道和复用名称。`analogRead` 默认 10 位，可调用 `analogReadResolution(12)` 或 `analogReadResolution(14)`；滑块和引脚监视器显示原始 14 位电平。BOOT、RESET、AREF、OFF、VRTC 和板上调试连接器不实现启动、复位、供电管理或调试协议。

**R4 WiFi 专属**：选择「示例 → 板载 12×8 LED 点阵」，使用 `Arduino_LED_Matrix.h` 的 `ArduinoLEDMatrix`，支持 `begin()`、`clear()`、`renderBitmap(byte[8][12], 8, 12)` 和 `loadFrame(uint32_t[3])`。右侧 Qwiic 接口使用独立的 `Wire1`，OLED 可接 SCL1、SDA1、3V3、GND，在构造时传入 `&Wire1`。Qwiic 和 ESP 接口为 3.3 V，不能接 5 V 信号。当前不运行 ESP32-S3 协处理器固件，也不实现 `WiFiS3` 联网。

## 精度和兼容性

|执行方式|实际执行|边界|
|---|---|---|
|**Wasm** · 全部板卡|Clang 编译 C++17 草图和选中的库源码，调用 [Arduino.h](Arduino.h) 定义的接口|不执行原生指令，无 Arduino 自动原型生成、Wi-Fi、蓝牙、FreeRTOS、硬件寄存器或 ESP32 `.bin` 支持。`int` 为 32 位|
|**AVR 固件** · Uno R3|Arduino CLI 编译草图，或直接导入 HEX；AVR8js 执行 ATmega328P 指令，端口、定时器、ADC、UART、TWI 接入画布|目标 16 MHz，实际速度取决于电脑。支持 SSD1306、RTC 和 EEPROM 的部分 I²C 操作，不注入 Wasm 的 TF、DFPlayer、功放和点阵接口|

草图支持 `setup/loop`、`pinMode`、数字读写、上拉、`analogRead/Write`、`delay/millis`、`map`、`Serial.print/println/printf` 等。模型不校验真实电压、限流、电流、输入专用脚或所有引脚复用，**不可把仿真接线直接当作实物接线依据**。

### 安装和使用 Arduino 库

**库管理**使用本机 [Arduino CLI](https://arduino.github.io/arduino-cli/latest/installation/)，需要 `arduino-cli` 在启动服务的 PATH 中。首次使用可执行 `arduino-cli lib update-index`。输入完整库名（如 `U8g2`、`ArduinoJson`），点击「安装到本机」。库及依赖会安装到 Arduino 用户库目录，不覆盖已有库。导入工程不会自动安装。

- **Wasm**：勾选工程所需的可移植库及依赖，在代码里 `#include` 对应头文件。支持头文件和独立 C/C++ 源文件，最多 64 个库、32 MiB 源码。工程保存库名，不打包库文件。依赖特定架构、系统调用或未实现 Arduino API 的库可能不能运行。
- **Uno R3 → AVR 固件**：选择此引擎，再点「运行仿真」。Arduino CLI 根据 `#include` 选择原版库和 AVR 核心，执行编译生成的 HEX，不使用 Wasm 兼容头。只编译可信草图和库。
- **示例 → U8g2 · SSD1306 显示**：Wasm 无需安装库，提供 [128×64 I²C 常用接口](U8g2lib.h)，字体由浏览器近似绘制。要使用真实字库和绘图代码，先安装 `U8g2` 和 `arduino:avr`，切到 Uno R3 的 AVR 固件模式。OLED 接 A4/SDA、A5/SCL，地址 `0x3C`；仿真根据总线命令和显存数据绘制。

### 真实 Uno 固件

已有 HEX 可直接导入。用编辑器生成真实 Uno R3 固件需要 Arduino CLI 和 `arduino:avr` 核心。前两条命令需联网获取索引、AVR 编译器和板卡包，安装后可跳过：

```powershell
arduino-cli core update-index
arduino-cli core install arduino:avr
arduino-cli compile --fqbn arduino:avr:uno --output-dir "$env:TEMP\pinlab-uno" .\examples\UnoBlink
```

在工作台选 Arduino Uno R3、Blink 示例，再从 **导入 → 运行 Uno 固件** 选择 `UnoBlink.ino.hex`（不含 bootloader）。串口应出现 `Uno ready`，板载与外接 LED 每半秒切换。

## 元件与扩展

电源脚需接开发板逻辑电源和地。下表是**仿真接口顺序**，不是模块物理排针布局。

|模型|引脚|行为|
|---|---|---|
|`breadboard`|A1–J30、T+/T−、B+/B−|400 孔，30 列分两组，每组五孔；上、下各两条独立的 25 孔电源轨|
|`button` / `key`|SIG GND / A B|按住时两端导通，释放断开，不模拟抖动|
|`mx`|按布局配置 2–6 个触点|青轴 X1、X2、X3、X4 和 2×2；独立按键、逐键配色和触点对，可同时按下|
|`pushbutton`|OUT VCC GND|七色带帽点动按键；接电源和地后 OUT 输出电平。添加时选择按下 HIGH（默认）或 LOW，松开恢复|
|`led`|A K|按逻辑电平差显示亮度；PWM 是平均值|
|`stick` / `mic`|GND VCC VRX VRY SW / GND VCC OUT|摇杆帽二维拖动，麦克风使用手动幅值滑条，不采集真实声音。R3 0–1023，R4 原始 0–16383，ESP32 0–4095|
|`inmp` / `inmpV829`|GND VDD SCK WS SD L/R|双列或 V829 横排：上排 SCK、WS、L/R，下排 SD、VDD、GND。`inmp441Read(sck,ws,sd,right)` 读取滑块电平，L/R 接地选左声道，接电源选右声道，未正确连接返回 −1；不生成 I²S 位流|
|`oled` / `oledSlot`|GND VCC SCL SDA|蓝板圆孔 / 长圆孔两种四针外观，地址 0x3C；SSD1306 128×64 文本、像素和单色位图，浏览器字体近似，不解码总线波形|
|`tft`|GND VCC SCL SDA RES DC CS BLK|1.8″ ST7735 TFT LCD，128×160，示例横屏 160×128；SPI 绘图接口、RGB565、背光 PWM|
|`st7789`|GND VCC SCL SDA RESET A0 CS BL|2.4″ ST7789 TFT LCD，240×320 竖屏，支持 RGB565、四向旋转和背光 PWM|
|`rtc` / `pcf`|GND VCC SCL SDA，PCF 另有 INT CLK|`RTC_DS3231` / `RTC_PCF8563` 的 `begin/now`，宿主 UTC 时间；INT、CLK 仅展示连接点|
|`ds3231`|六针主排：32K SQW SCL SDA VCC GND；四针扩展：SCL SDA VCC GND|可翻面的 DS3231 蓝板，带 AT24C32 4 KiB EEPROM；两端同名引脚相通|
|`matrix`|GND VCC DIN|`matrixRow(pin, row, bits)` 写 8×8 点阵的第 0–7 行，是 PinLab 扩展|
|`sd`|GND VCC SCK MOSI MISO CS|插卡后用 `SD.begin/exists/open` 只读访问卡内文件，支持 `File.size/available/read/close`，不模拟 FAT|
|`dfplayer`|VCC RX TX DAC_R DAC_L SPK2 GND SPK1 IO1 GND2 IO2 ADKEY1 ADKEY2 USB+ USB− BUSY|[DFRobot DFR0299](https://wiki.dfrobot.com.cn/_SKU_DFR0299_DFPlayer_Mini%E6%A8%A1%E5%9D%97)；双地相通，BUSY 播放时低、暂停或停止时高；DAC、USB 仅展示|
|`amp` / `speaker`|GND VIN BCLK LRC DIN GAIN SD OUT− OUT+ / − +|MAX98357A 的 OUT−、OUT+ 分别接扬声器 −、+，SD 接地静音，GAIN 仅展示；用 `tone(数据脚, Hz, 毫秒)`、`noTone` 驱动 Web Audio，不解码 I²S|
|`logic`|GND VCC 输入… 输出|1–8 输入单输出组合逻辑，按真值表计算，不支持反馈环|
|`pcb`|连接器焊盘|同一网络内的焊盘导通|
|`supply5v`|GND 5V|独立直流电源，负极与主控共地后正极可向负载供电，不模拟电流或压降|
|`resistor1k`|A B|棕黑红金轴向电阻，支持串在主控 TX 与 DFPlayer RX 之间，不做通用模拟电阻求解|

选择 **ESP32-S3-DevKitC-1 v1.1 → 示例 → S3 N16R8 · 音频工作台**。MAX98357A 与 INMP441 共用 GPIO4、5 作时钟，数据分别接 GPIO6、7。TF 读卡器 CS、MOSI、SCK、MISO 接 GPIO10、11、12、13。按 GPIO14 接地按钮播放首曲，功放用独立 5V 供电并与开发板共地。

**TF 卡盒（Wasm）**：从「添加元件 → TF 卡盒」或点击模块上的卡槽，选择「从本地文件夹创建 TF 卡」，再点击卡片下的「插入 U…」。可以先制卡再加模块。点击卡槽可弹出、换卡，插拔会停止仿真。卡盒在本次页面内可复用；刷新后需重新制卡。只选择愿意让草图读取的文件夹，包含子目录；内容不上传、不写回、不导出。示例预装演示卡（`/demo.txt` 和五首合成 WAV），新加模块默认空槽。

**DFPlayer Mini**：打开「示例 → DFPlayer Mini · TF 卡与扬声器」。主控 TX 接模块 RX，RX 接 TX，9600 波特；扬声器接 SPK1 和 SPK2。`SoftwareSerial` / `HardwareSerial` 在这里用于 `DFRobotDFPlayerMini` 的高层接口，不是通用 UART 字节仿真。支持 `play/next/previous/start/pause/stop`、0–30 音量、循环、查询与结束事件。曲目按相对路径自然排序，从 1 编号；`playFolder(1,2)` 匹配 `/01/002…`，`playMp3Folder(1)` 匹配 `/mp3/0001…`。IO1/IO2 短按接地切换上/下一曲，长按调音量；ADKEY1/2 接地触发第 1/5 曲，长按重复。

**MAX98357A**：在 ESP32 上运行「TF 读卡器 + 麦克风 + MAX98357A」。`Audio.h` 的 `setPinout(BCLK,LRC,DIN)`、`setVolume(0…21)`、`connecttoFS(SD,"/music.wav")`、`stopSong()` 直接控制音频；`"/"` 是 PinLab 的首曲快捷路径。两种播放器均解码实际 MP3、WAV、WMA 文件，连接扬声器才出声。单曲整体解码到内存，超大文件或不支持的编码可能无法播放。

**双轴摇杆**：右侧从上到下为 G−、V+、X、Y、K，对应 GND、VCC、VRX、VRY、SW。用鼠标或手指直接拖动黑色摇杆帽，沿任意方向同时控制两轴，松开弹回中心。单击或按空格触发 K，也可以组合方向键斜推。电源指示灯依接线点亮。K 接地有效，示例使用输入上拉。

**面包板**：选择「示例 → 面包板 + LED 闪烁」。开发板输出接 A12，LED 正极接 E12，地和负极接上方负轨的不同孔。鼠标悬停或键盘聚焦显示完整孔名和同组孔；改接到 F12 后中央槽隔断信号。各电源轨不会自动上电，需自行连线。用引脚连线表达插接，拖动外观重叠不自动导通。

**模块外观**：图形按常见实物和提供的参考图独立绘制，为丝印可读性放大了部分间距，不是 1:1 封装。MAX98357A 底排从左到右为 LRC、BCLK、DIN、GAIN、SD、GND、VIN。BCLK/LRC/DIN 示例接线为经典 ESP32 的 26/25/27、C3 的 2/3/10、S3 的 15/16/17。参阅 [可执行示例](src/examples.js)。

**1.8″ 彩屏**：打开「示例 → ST7735 · 1.8″ SPI 彩屏」。参考模块背面从上到下为 BLK、CS、DC、RES、SDA、SCL、VCC、GND；画布将背面插座和正面屏幕放在同一视图。**这里 SDA 接 MOSI、SCL 接 SCK，不是 I²C**。BLK 接 3V3 常亮，或接输出脚调亮度。`Adafruit_ST7735` 支持三参硬件 SPI 和五参软件 SPI 构造、`initR`、`setRotation`、`fillScreen`、像素、线、矩形、圆和文本。当前为单个驱动实例的绘图级模型，不模拟控制器寄存器、读回或各批次色序差异。

**从数据手册制作元件**：在“自定义”中粘贴或导入 JSON。先确认功能与引脚方向，然后按模型顺序填写实际引脚名。参考 [MX 键轴](examples/MX.json) 和 [异或门](examples/xor.json)。`logic` 的 `table` 从输入全零排到全一，首个输入为最高位，例如 `0110` 对应 00、01、10、11。`nets` 可指定内部短接，如 `[["COM1","COM2"]]`。配置只描述行为，不下载或运行网页代码。复杂时序芯片需要增加新的行为模型。

**KiCad 子板**：点击“导入 PCB”，选择 `.kicad_pcb`。按 `J1`、`P1`、`CN1`、`TP1` 等编号提取连接器和测试点，按 net 建立内部连接。可用 [bridge.kicad_pcb](examples/bridge.kicad_pcb) 将 Blink 的信号经 J1.1 → J2.1 接到 LED A，地经 J1.2 → J2.2 接 K。只看网表，不检查走线是否完成，不推断板上有源器件或还原几何外形。每块板最多 128 个导出引脚。

**2.4″ 彩屏**：打开「示例 → ST7789 · 2.4″ SPI 彩屏」。按参考图正面从左到右连接 GND、VCC、SCL（SCK）、SDA（MOSI）、RESET、A0（DC）、CS、BL（背光）。**A0 是屏幕的数据/命令选择脚，不是要求连接主控的模拟 A0**。使用 `Adafruit_ST7789 tft(cs, dc, rst)` 和 `tft.init(240, 320)`，再用 `setRotation(1)` 切换为 320×240 横向坐标。支持与 ST7735 相同的绘图操作，两种控制器使用独立帧缓冲；不含触摸控制器。

**DS3231 蓝板**：选择「示例 → DS3231 蓝板 · 时钟与 EEPROM」。Uno 的 A4、A5 分别直连 SDA、SCL。翻面后引脚位置镜像、接线跟随。新模块默认显示系统 UTC，`lostPower()` 为真；用 `rtc.adjust(DateTime(2026,12,30,12,0,0))` 校时后清除失电标志。时差和 EEPROM 随工程保存，断主电源后不能通信，恢复供电后按经过的时间继续走时。重新加载示例会创建新器件。`Wire` 支持 `0x68` 的 0–6 号 BCD 时间寄存器读取、整组写入和 `0x0F` 失电标志，以及 `0x57` 的两字节地址 EEPROM 读写。未实现闹钟、电池充电或 EEPROM 写忙时序。

**串口与绘图**：运行时在串口监视器输入文字并回车，草图用 `Serial.available()` 和 `Serial.read()` 读取 UTF-8 字节及末尾换行。Wasm 支持 `micros()`、`randomSeed()`、`random()`、SSD1306 的 `fillRect` 和 `drawCircle`，以及 U8g2 的 `u8g2_font_wqy12_t_chinese2` 字体名（由系统字体近似显示）。

**青轴键盘模块**：从「添加元件 → 青轴键盘模块」选择布局、帽色和触点。键位按从左到右、从上到下编号。仿真默认 X1 为 `AB`，X2 为 `AB/CD`，X3 为 `AC/BC/DE`，X4 为 `AC/BC/DF/EF`，2×2 为 `AC/AD/BC/BD`。这是可编辑的无源开关模型，不是对商品内部线路的确认；接实物前请核实端子定义。打开「示例 → 青轴 X2 · 加减计数器」体验两键输入。

## 开发与验收

本机已安装 Arduino CLI 时可选运行集成用例：`PINLAB_AVR=1` 需要 `arduino:avr` 和 U8g2；`PINLAB_ARDUINOJSON=1` 需要 ArduinoJson 7。设置环境变量后运行 `npm run test:e2e`。

从 [架构、开源调研与里程碑](docs/design.md) 开始。`compiler.js` 和 `Arduino.h` 定义编译边界；`public/circuit.js` 是共享网络模型；`public/runner.js` 与 `src/avr.js` 是两条执行路径；`src/canvas.js` 负责交互。修改 `src` 后运行 `npm run build` 并刷新，修改编译服务或头文件后重启服务。

```powershell
npm.cmd test
npm.cmd run test:e2e
```

测试需要完整的 `npm.cmd ci`。单元测试覆盖电路、格式、多板编译和串口。端到端测试在 4174 启动独立服务，Windows 默认使用 Edge；其他平台先 `npx playwright install chromium`。Windows 也可设置 `$env:PINLAB_BROWSER='chromium'`。设置 `$env:UNO_HEX="$env:TEMP\pinlab-uno\UnoBlink.ino.hex"` 后重跑浏览器测试，可额外核对真实 Arduino 固件的串口与定时器；默认使用内嵌的最小 AVR 指令序列。
