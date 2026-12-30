const bcd = (value) => Math.floor(value / 10) * 16 + (value % 10);

function registers(date) {
  return [
    date.getUTCSeconds(),
    date.getUTCMinutes(),
    date.getUTCHours(),
    date.getUTCDay() + 1,
    date.getUTCDate(),
    date.getUTCMonth() + 1,
    date.getUTCFullYear() % 100,
  ].map(bcd);
}

// The two I2C addresses belong to different chips on the same board.
export function clockBus(project, net, onWrite, onAdjust) {
  const pointers = new Map();
  function module(secondary, address) {
    if (address !== 0x68 && address !== 0x57) return;
    const ids = net.i2c(address === 0x68 ? 'rtc' : 'ds3231', secondary);
    return project.parts.find((p) => p.id === ids[0]);
  }
  function now(secondary) {
    const part = module(secondary, 0x68);
    return part ? Math.floor((Date.now() + (part.clockOffset ?? 0)) / 1000) : 0;
  }
  function lostPower(secondary) {
    return module(secondary, 0x68)?.clockOffset === undefined;
  }
  function adjust(secondary, timestamp) {
    const part = module(secondary, 0x68);
    if (!part) return;
    part.clockOffset = (timestamp >>> 0) * 1000 - Date.now();
    onAdjust?.(part.id, part.clockOffset);
  }
  function transmit(secondary, address, data) {
    const part = module(secondary, address);
    if (!part) return 2;
    if (!data.length) return 0;
    const key = `${part.id}:${address}`;
    if (address === 0x68) {
      if (data.length === 8 && data[0] === 0) {
        const [s, m, h, , d, month, y] = Array.from(data.subarray(1), (b) => (b >> 4) * 10 + (b & 15));
        const stamp = Date.UTC(2000 + y, month - 1, d, h, m, s);
        if (registers(new Date(stamp)).some((b, i) => i !== 3 && data[i + 1] !== b)) return 3;
        adjust(secondary, stamp / 1000);
      } else if (data.length === 2 && data[0] === 15) {
        if (!(data[1] & 128) && lostPower(secondary)) adjust(secondary, now(secondary));
      } else if (data.length !== 1) return 3;
      pointers.set(key, data[0]);
      return 0;
    }
    if (data.length < 2) return 3;
    let offset = ((data[0] << 8) | data[1]) & 4095;
    if (data.length > 2) {
      part.eeprom ??= {};
      for (const value of data.subarray(2)) {
        part.eeprom[offset] = value;
        offset = (offset & ~31) | ((offset + 1) & 31);
      }
      onWrite(part.id, part.eeprom);
    }
    pointers.set(key, offset);
    return 0;
  }
  function receive(secondary, address, data) {
    const part = module(secondary, address);
    if (!part) return 0;
    const key = `${part.id}:${address}`;
    let offset = pointers.get(key) ?? 0;
    const clock = address === 0x68 ? registers(new Date(now(secondary) * 1000)) : null;
    if (clock) clock[15] = lostPower(secondary) ? 128 : 0;
    for (let i = 0; i < data.length; i++) {
      if (clock && offset >= clock.length) return i;
      data[i] = clock ? clock[offset] : (part.eeprom?.[offset] ?? 255);
      offset = (offset + 1) & 4095;
      pointers.set(key, offset);
    }
    return data.length;
  }
  function output(secondary, frequency, oscillator) {
    const part = module(secondary, 0x68);
    if (!part) return;
    if (oscillator) part.oscillator = Boolean(frequency);
    else part.square = frequency;
  }
  return { transmit, receive, output, now, lostPower, adjust };
}
