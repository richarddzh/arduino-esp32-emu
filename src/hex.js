export function parseHex(text) {
  const flash = new Uint8Array(32768).fill(255);
  let base = 0,
    done = false,
    loaded = false;
  for (const line of text.trim().split(/\r?\n/)) {
    if (done || !/^:(?:[0-9a-f]{2}){5,}$/i.test(line)) throw Error('HEX 记录格式错误');
    const bytes = line
      .slice(1)
      .match(/../g)
      .map((pair) => parseInt(pair, 16));
    const [count, hi, lo, type] = bytes;
    if (bytes.length !== count + 5 || bytes.reduce((a, b) => a + b, 0) % 256)
      throw Error('HEX 长度或校验和错误');
    const address = hi * 256 + lo;
    if (type === 0) {
      if (base + address + count > flash.length) throw Error('固件超出 Uno 32 KB Flash');
      flash.set(bytes.slice(4, -1), base + address);
      loaded ||= count > 0;
    } else if (type === 1 && !count && !address) done = true;
    else if ((type === 2 || type === 4) && count === 2 && !address)
      base = (bytes[4] * 256 + bytes[5]) * (type === 2 ? 16 : 65536);
    else if (!(type === 3 || type === 5) || count !== 4) throw Error('不支持的 HEX 记录');
  }
  if (!done || !loaded) throw Error('HEX 缺少程序或结束记录');
  return new Uint16Array(flash.buffer);
}
