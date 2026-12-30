// Single producer (monitor), single consumer (sketch worker).
export function serialQueue(buffer) {
  const [head, tail] = [0, 1];
  const capacity = buffer.length - 2;
  function available() {
    return (Atomics.load(buffer, tail) - Atomics.load(buffer, head) + capacity) % capacity;
  }
  function read() {
    if (!available()) return -1;
    const index = Atomics.load(buffer, head);
    const value = buffer[2 + index];
    Atomics.store(buffer, head, (index + 1) % capacity);
    return value;
  }
  function send(text) {
    const bytes = new TextEncoder().encode(text + '\n');
    if (bytes.length >= capacity - available()) throw Error('串口接收缓冲区已满或输入过长');
    let index = Atomics.load(buffer, tail);
    for (const byte of bytes) {
      buffer[2 + index] = byte;
      index = (index + 1) % capacity;
    }
    Atomics.store(buffer, tail, index);
  }
  return { available, read, send };
}
