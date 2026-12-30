import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Worker } from 'node:worker_threads';
import { hardware, validLibraries } from './public/circuit.js';
import { manageLibraries, compileUno } from './libraries.js';

const port = Number(process.env.PORT || 4173);
const address = `127.0.0.1:${port}`;
const types = {
  'index.html': 'text/html',
  'style.css': 'text/css',
  'app.js': 'text/javascript',
  'runner.js': 'text/javascript',
  'media.js': 'text/javascript',
  'oled.js': 'text/javascript',
  'serial.js': 'text/javascript',
  'tft.js': 'text/javascript',
  'clock.js': 'text/javascript',
  'circuit.js': 'text/javascript',
  'avr.js': 'text/javascript',
};
let compiler,
  busy = false,
  cache;

function build(input) {
  compiler ??= new Worker(new URL('compiler.js', import.meta.url));
  busy = true;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error('编译超时')), 30000);
    function cleanup() {
      clearTimeout(timer);
      compiler.off('message', done);
      compiler.off('error', fail);
      busy = false;
    }
    function fail(error) {
      cleanup();
      compiler.terminate();
      compiler = null;
      reject(error);
    }
    function done(result) {
      cleanup();
      resolve(result);
    }
    compiler.once('error', fail);
    compiler.once('message', done);
    compiler.postMessage(input);
  });
}

createServer(async (req, res) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  res.setHeader('Cache-Control', 'no-store');
  const send = (status, body, type = 'text/plain; charset=utf-8') =>
    res.writeHead(status, { 'Content-Type': type }).end(body);
  if (req.headers.host !== address) return send(403, 'Use http://' + address);
  try {
    if (['/compile', '/libraries', '/uno'].includes(req.url) && req.method === 'POST') {
      if (
        req.headers.origin !== `http://${address}` ||
        req.headers['content-type'] !== 'application/json'
      )
        return send(403, 'Invalid origin or content type');
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 256000) return send(413, '草图过大');
      }
      if (busy) return send(503, '编译器正忙，请稍后重试');
      const input = JSON.parse(body);
      if (req.url === '/libraries') {
        const list = await manageLibraries(input.name);
        return send(200, JSON.stringify(list), 'application/json');
      }
      if (typeof input?.code !== 'string') return send(400, '无效的草图或开发板');
      if (!validLibraries(input.libraries)) return send(400, '无效的库清单');
      try {
        hardware(input.board, input.variant);
      } catch (error) {
        return send(400, error.message);
      }
      if (req.url === '/uno') {
        if (input.board !== 'uno') return send(400, 'AVR 固件仅支持 Uno R3');
        busy = true;
        const controller = new AbortController();
        res.on('close', () => controller.abort());
        try {
          return send(200, await compileUno(input.code, controller.signal));
        } finally {
          busy = false;
        }
      }
      if (input.libraries?.length || cache?.body !== body) {
        const result = await build(input);
        if (result.error) return send(422, result.error);
        cache = { body, wasm: result.wasm };
      }
      return send(200, cache.wasm, 'application/wasm');
    }
    const file = req.url === '/' ? 'index.html' : req.url.slice(1);
    if (!Object.hasOwn(types, file)) return send(404, 'Not found');
    send(
      200,
      await readFile(new URL(`public/${file}`, import.meta.url)),
      types[file] + '; charset=utf-8',
    );
  } catch (error) {
    send(error instanceof SyntaxError ? 400 : 500, error.message);
  }
}).listen(port, '127.0.0.1', () => console.log(`PinLab http://${address}`));
