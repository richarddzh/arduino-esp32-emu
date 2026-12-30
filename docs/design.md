# PinLab 设计与交付计划

## 01 · 使用场景和边界

面向做交互原型的个人开发者。目标是先验证按钮、键轴、传感器、屏幕与草图的交互，再接实物；不是电气安全或量产验证工具。参考[用户的 Wokwi 项目](https://wokwi.com/projects/484726347998846977)的编辑、接线、OLED 反馈工作流，不复制其代码或资产。该项目还使用 SoftwareSerial、DFPlayer 和中文位图，不能把计数器示例通过当成整份草图兼容。

|阶段|交付物|验收条件|
|---|---|---|
|M1 运行闭环|本地编译服务、独立执行线程、板卡描述|同一 C++ 草图能在八种板卡配置编译；错误标出 ino 行；死循环可停止|
|M2 电路工作台|画布、网络、串口、示例、模型和工程文件|反复按键只在按下沿计数；断线影响读数；保存再载入仍能运行|
|M3 扩展|声明式器件、KiCad 子板、Uno 固件|自定义开关及 PCB 能中继信号；HEX 校验失败不运行；AVR 控制外接 LED|
|M4 总线级|AVR TWI 接入 SSD1306、RTC 和 EEPROM；SPI 从机、SD 块设备待实现|原版 U8g2 的 Uno 固件通过总线在 OLED 上绘制文字与边框|
|M5 后续：ESP32 固件|先固定一个芯片与 ESP-IDF 版本，单独进程对接 Espressif QEMU|先启动指定 flash 镜像，核对 UART，再做 GPIO 双向桥；未验证外设不宣称支持|

## 02 · 决策记录

采用方案 1，结合方案 2 的浏览器执行。Node 仅绑定回环地址，使用本地 npm 依赖；Clang/LLD 体积约 100 MB，置于后台线程避免首次打开下载和阻塞交互。WebAssembly 执行留在浏览器，无需运行用户生成的本机程序。纯静态版本须重新评估编译器冷启动、内存及跨源隔离；Electron 不解决固件精度问题，暂不引入安装包和额外运行时。浏览器 UI 不依赖云账号。

```mermaid
flowchart LR
  UI[编辑器与画布] -->|POST /compile| Server[Node HTTP]
  Server --> Clang[Clang Worker / 虚拟文件系统]
  UI -->|POST /uno| CLI[Arduino CLI / arduino:avr:uno]
  CLI -->|HEX| UI
  Clang -->|wasm| UI
  UI -->|工程快照 + wasm| Sketch[Sketch Worker]
  UI -->|工程快照 + HEX| AVR[AVR Worker]
  Sketch --> Net[共享的网络模型代码]
  AVR --> Net
  UI -->|SharedArrayBuffer 输入| Net
  Net -->|灯、串口、帧、声音| UI
```

**执行契约**：草图与启用的 C/C++ 库分别编译链接；`_initialize → setup → loop`，不做正则转译。导入仅限 `lab` 和最少 WASI 桩。用户选中的 TF 文件夹以浏览器 File 快照传给 Worker，按需分块读取；不随工程保存。音频由主线程解码，播放结束通过共享槽和播放序号反馈，避免旧曲结束事件影响新曲。草图时钟使用运行线程单调时间，`delay` 通过 Atomics.wait 让出 CPU；为交互性每轮额外让出约 1 ms。另一路解析 Intel HEX 的地址和校验和，在 AVR8js 执行 ATmega328P 指令，AVRTWI 与 Wasm Wire 共用 OLED 和时钟总线模型。

**状态所有权**：主线程持有唯一可编辑工程。开始运行时冻结拓扑快照，开关与 ADC 通过共享整数数组更新（版本号、每个元件三槽、等待槽），拓扑变更停止旧实例，移动只改布局。停止销毁 Worker 并关闭音源，丢弃过期编译返回。串口和显示按帧汇总，限制串口长度。工程不序列化 CPU 寄存器和运行态。

**网络语义**：端点为 `m:引脚` 或 `元件数字编号:引脚名`。连线、闭合开关、PCB 同网焊盘构成无向连通分量；输入变化时重建。电平按地、电源、输出、上拉、浮空低的顺序取值，冲突输出不作电气求解。电源为逻辑电源，不区分电压、阻抗或方向。ADC 范围取决于板卡；I²C 检查电源、地、SCL、SDA，SPI 检查时钟、数据与片选。模型按引脚位置而非名称绑定，允许按数据手册重命名。

**工程 v1**：JSON 包含 `version,board,code,parts,wires` 和可选的 `position:{x,y}`、`variant`。实例含 `id,x,y,name,model,pins,nets`；`nets` 是内部短接的引脚名数组列表。PCB 从 KiCad S 表达式提取连接器，序列化为普通实例，不依赖原文件。导入前验证版本、编号、坐标、端点和模型；不执行元件文件里的脚本。不支持多 MCU、自动推断 IC 功能或导入 PCB 几何铜皮。升级时保留旧格式读取器并先迁移后验证，未知版本拒绝载入。

### 依赖与运行边界

[安装、版本和磁盘用量](../README.md#依赖与离线运行)以锁文件为准。`npm ci` 安装 YoWASP、目标资源和构建依赖。`npm start` 的 `prestart` 用 esbuild 生成 `public/app.js` 和 `public/avr.js`；两者均非源码。首次请求 `/compile` 才创建 Node Worker；Clang/LLD 在虚拟文件系统中编译 Wasm。工程的可选 `libraries` 保存库名，使用外部源码时跳过结果缓存。`/libraries` 通过本机 Arduino CLI 枚举或按名称安装用户库；`/uno` 在临时目录生成 Uno 固件，返回 HEX 后清理。默认 Wasm 示例不依赖 CLI。浏览器必须从带 COOP/COEP 的回环 HTTP 服务启动。

### 板卡、元件与实物参考

`public/circuit.js` 是前端、编译线程和仿真线程共享的引脚与存储配置来源。老工程未指定容量时取该板首个预设。`N8R16` 是用户指定的 S3 虚拟组合，并非已核实的商品 SKU。八线存储占用脚在编辑、载入和 GPIO 执行时检查。编译宏和容量查询仅用于条件编译、分支检测，不模拟内存总线。

板卡依据：[Uno R4 Minima](https://github.com/arduino/ArduinoCore-renesas/blob/main/variants/MINIMA/pins_arduino.h)、[C3-DevKitM-1](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32c3/esp32-c3-devkitm-1/user_guide.html)、[C3-Zero](https://www.waveshare.com/wiki/ESP32-C3-Zero)、[S3-DevKitC-1 v1.1](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32s3/esp32-s3-devkitc-1/user_guide_v1.1.html)。`esp32s3` 对应 v1.1 的 GPIO38；`s3dual` 按[双 USB-C 参考图](https://detail.tmall.com/item.htm?id=887690740161)使用 GPIO48 和默认 N16R8，存储容量和板修订版分别选择。引脚提示的复用名用于查阅，不代表实现了这些外设协议。

面包板的 400 个端点在加载时由固定拓扑重建：60 组五孔、4 组 25 孔，悬停高亮和模拟器使用相同的 `nets`。`src/components.js` 只绘制几何，`src/canvas.js` 将物理排针位置映射回模型索引。名称通过 DOM 文本输出。自定义模块可扩大外形以容纳长丝印。

按用户提供的实物、尺寸图和本地硬件参考独立重绘，不打包商品照片。两种[四针 OLED](https://detail.tmall.com/item.htm?id=617450807815)分别参考 27 × 26.5 mm、29.9 × 27.5 mm 板体，圆孔和长圆孔间距分别为 22.3 × 21 mm、23 × 23 mm。[MAX98357A](https://detail.tmall.com/item.htm?id=894886329009) 采用上方负/正扬声器焊盘和下方七针交错丝印；旧五针、七针工程保留直接发声路径。[INMP441](https://detail.tmall.com/item.htm?id=585410760471) 声孔向上时左列 SD/VDD/GND，右列 SCK/WS/L/R。为可读性调整了画布比例，不能从截图量取封装尺寸。

**失效处理**：编译限制单并发、输入大小、时间和最近一次缓存，服务限制 Host、Origin、请求类型和静态文件白名单。不要暴露到公网；本地编译器不是多租户隔离方案。运行和编辑错误分别进入串口和对话框。浏览器存储可能被清理，工程导出才是可迁移备份。

**[Uno R4 WiFi](https://github.com/arduino/ArduinoCore-renesas/blob/main/variants/UNOWIFIR4/pins_arduino.h)** 共享 Minima 的 RA4M1 ADC 与主排针逻辑，但独立定义端口映射、Qwiic `Wire1` 与 96 颗板载 LED。`ARDUINO_UNOWIFIR4` 与 `ARDUINO_MINIMA` 分别对应 Arduino CLI 两种板卡宏。点阵渲染用 8 个 12 位行掩码发送到主线程；`loadFrame` 从三个 32 位字的最高位开始逐行读取。板载 S3、ESP 下载排针和 ICSP 接口仅绘制外观，不表示同时运行了第二颗 MCU。

**SPI 彩屏**：[ST7735](https://item.taobao.com/item.htm?id=1040576510107) 的连接按背面八针顺序呈现；[ST7789](https://item.taobao.com/item.htm?id=1061549002332) 按 42.72 × 70.30 mm 蓝色模块的正面视角绘制，背面针序需镜像。`public/tft.js` 分别维护 160×128 横屏、240×320 竖屏离屏缓冲，旋转由二维变换处理，画面或背光电平变化时才复制图像。两种屏幕按型号和接线匹配，文字输出与 SSD1306 分用独立通道。

**[DS3231 + AT24C32 蓝板](https://detail.tmall.com/item.htm?id=708815530295)** 的两组排针通过固定内部网络桥接，翻面只改变视图和接线端点位置。`public/clock.js` 按实例与 I²C 地址维护地址指针，时钟读取宿主 UTC，EEPROM 空白值为 `0xFF`，32 字节页内写回绕，顺序读在 4096 字节处回绕。Worker 按帧汇总写入，主线程将稀疏地址表写入工程实例 `eeprom`。同一总线若有同地址芯片只取第一个，不模拟总线冲突。

**输入模块**：[双轴摇杆](https://item.taobao.com/item.htm?id=713743730698) 的帽体拖动以画布缩放比例换算为两个独立 ADC 数值，区分拖动、按下、释放与回中。[三针带帽按键](https://detail.tmall.com/item.htm?id=610117189167) 按 25.5 × 20 mm、孔径 3 mm、孔距 14.5 mm 的比例重绘。模型保留 `color` 和 `activeLow`，不从照片推断内部上拉或下拉。与无源两脚按钮不同，OUT 仅在有电源、地时驱动网络。

**[青轴模块](https://item.taobao.com/item.htm?id=559018442176)**：`mx` 实例的 `layout` 决定排列，`colors` 和 `pairs` 按键位顺序指定颜色和触点对。输入第一槽用位掩码记录并发按压，按下时将对应端点合并，松开时重建网络。图片未明确的针脚关系使用可改预设，不模拟键盘扫描芯片、防鬼键二极管或机械抖动。

### 交互和出图

按钮和键盘通过指针捕获同步按下与释放，短按最少保留约 55 ms，避免常见轮询周期漏读。摇杆拖动、回中、K 键和键盘事件映射到相同输入槽。外形基于俯视轮廓和接口排列，优先保持板体长宽比；针距、按键、微型器件和丝印为可操作性允许放大。走线按元件遮挡、交叉、长度和折角为正交路径评分。标注使用同一组直线段，在平行侧边预留白底矩形，避让元件、导线和已有标注。外围标注也计入缩放和打印边界。

打印在 `beforeprint` 重新计算整图包围框，通过打印样式覆盖视图变换，不直接截图。A4 横向版面隐藏编辑器与工具栏，保留当前屏幕帧和实际接线；MCU 和 U 编号与接线表对应。过密或重叠的工程需先整理布局，接线表保留完整引脚名。

## 03 · 开源参考与取舍

以下是设计参考，不等于打包依赖；许可证需区分代码与元件图形。直接使用的编译与指令执行依赖为 YoWASP Clang、AVR8js，其余为对比研究。

|项目|参考点与选择|
|---|---|
|[YoWASP/clang](https://github.com/YoWASP/clang)|虚拟文件系统内编译 C++ 到 Wasm，避免在宿主直接运行编译结果|
|[wokwi/avr8js](https://github.com/wokwi/avr8js)|MIT，JS 实现 AVR CPU 与片上外设，适合浏览器 HEX 路径|
|[buserror/simavr](https://github.com/buserror/simavr)|原生 AVR 模拟与调试参考，暂不引入本地二进制集成|
|[espressif/qemu](https://github.com/espressif/qemu)|ESP32 镜像级候选，需逐个验证外设和 GPIO 桥接，不能用 Wasm 替代验证|
|[renode/renode](https://github.com/renode/renode)|平台描述、外设建模与自动化测试参考，不假设目标板支持|
|[lcgamboa/picsimlab](https://github.com/lcgamboa/picsimlab)|桌面实验室、多板与可接插外设组织|
|[wokwi/rp2040js](https://github.com/wokwi/rp2040js)|其他 MCU 的 JS 仿真内核边界，不用于模拟 ESP32|
|[arduino/arduino-cli](https://github.com/arduino/arduino-cli)|生成真实 Uno 固件的独立工具，不是运行内核|
|[wokwi/wokwi-elements](https://github.com/wokwi/wokwi-elements)|外观和行为分离；当前画布自绘，不把组件渲染当作仿真|
|[fritzing/fritzing-app](https://github.com/fritzing/fritzing-app)|面包板与连接器定义，参考可复用零件思路|
|[sharpie7/circuitjs1](https://github.com/sharpie7/circuitjs1)|浏览器模拟电路求解；本版只实现逻辑网络|
|[theacodes/kicanvas](https://github.com/theacodes/kicanvas)|未来 KiCad 几何预览；可视化不能自动恢复芯片逻辑|
|[tscircuit/kicadts](https://github.com/tscircuit/kicadts) 与 [tscircuit](https://github.com/tscircuit/tscircuit)|结构化 PCB 数据与可组合电路，后续超出连接器子集时评估完整格式适配|
