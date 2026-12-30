import {
  CPU,
  avrInstruction,
  AVRIOPort,
  portBConfig,
  portCConfig,
  portDConfig,
  PinState,
  AVRTimer,
  timer0Config,
  timer1Config,
  timer2Config,
  AVRUSART,
  usart0Config,
  AVRADC,
  adcConfig,
  AVRTWI,
  twiConfig,
} from 'avr8js';
import { circuit } from '../public/circuit.js';
import { oledBus } from '../public/oled.js';
import { clockBus } from '../public/clock.js';
import { serialQueue } from '../public/serial.js';
import { parseHex } from './hex.js';

self.onmessage = ({ data: { project, hex, inputs, rx } }) => {
  const queue = serialQueue(rx);
  const cpu = new CPU(parseHex(hex)),
    net = circuit(project, inputs);
  const ports = [portDConfig, portBConfig, portCConfig].map((c) => new AVRIOPort(cpu, c));
  for (const config of [timer0Config, timer1Config, timer2Config]) new AVRTimer(cpu, config);
  const uart = new AVRUSART(cpu, usart0Config, 16000000),
    adc = new AVRADC(cpu, adcConfig);
  const decoder = new TextDecoder();
  const twi = new AVRTWI(cpu, twiConfig, 16000000);
  const oled = oledBus(net),
    writes = new Map();
  const clock = clockBus(
    project,
    net,
    (id, bytes) => writes.set(id, bytes),
    (id, offset) => postMessage({ adjustment: [id, offset] }),
  );
  let address,
    bytes = [];
  function commit() {
    if (!bytes.length) return;
    if (address === 0x3c) oled.transmit(false, bytes);
    else clock.transmit(false, address, Uint8Array.from(bytes));
    bytes = [];
  }
  twi.eventHandler = {
    start() {
      commit();
      twi.completeStart();
    },
    stop() {
      commit();
      twi.completeStop();
    },
    connectToSlave(addr, write) {
      address = addr;
      const ack =
        addr === 0x3c
          ? write && net.i2c('oled').length > 0
          : clock.transmit(false, addr, new Uint8Array()) === 0;
      twi.completeConnect(ack);
    },
    writeByte(value) {
      if (bytes.length < 2048) {
        bytes.push(value);
        twi.completeWrite(true);
      } else twi.completeWrite(false);
    },
    readByte() {
      const value = new Uint8Array(1);
      twi.completeRead(clock.receive(false, address, value) ? value[0] : 255);
    },
  };
  let serial = [];
  uart.onByteTransmit = (b) => serial.push(b);
  const pins = Array.from({ length: 20 }, (_, i) => [
    ports[i < 8 ? 0 : i < 14 ? 1 : 2],
    i < 8 ? i : i < 14 ? i - 8 : i - 14,
  ]);
  function sync() {
    pins.forEach(([port, bit], i) => {
      const state = port.pinState(bit);
      if (state === PinState.High || state === PinState.Low) net.write(i, state === PinState.High);
      else net.mode(i, state === PinState.InputPullUp ? 2 : 0);
    });
    pins.forEach(([port, bit], i) => port.setPin(bit, Boolean(net.read(i))));
    for (let i = 0; i < 6; i++) adc.channelValues[i] = (net.adc(i + 14) * 5) / 1023;
  }
  ports.forEach((port) => port.addListener(sync));
  const start = performance.now();
  let last = -100;
  while (true) {
    sync();
    if (!uart.rxBusy && queue.available()) uart.writeByte(queue.read());
    const target = cpu.cycles + 16000;
    while (cpu.cycles < target) {
      avrInstruction(cpu);
      cpu.tick();
    }
    const now = performance.now();
    if (now - last >= 16) {
      const frames = new Map();
      oled.flush(frames);
      postMessage({
        frames: [...frames],
        writes: [...writes],
        lights: net.lights(),
        signals: net.signals(),
        serial: decoder.decode(new Uint8Array(serial), { stream: true }),
      });
      serial = [];
      writes.clear();
      last = now;
    }
    const ahead = cpu.cycles / 16000 - (now - start);
    if (ahead > 0) Atomics.wait(inputs, inputs.length - 1, 0, ahead);
  }
};
