import { execFile } from 'node:child_process';
import { readFile, readdir, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
async function cli(...args) {
  try {
    const { stdout } = await run('arduino-cli', [...args, '--no-color'], {
      timeout: 120000,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
    });
    return stdout;
  } catch (error) {
    if (error.code === 'ENOENT')
      throw Error('未找到 arduino-cli，请安装 Arduino CLI 并加入 PATH 后重启服务。');
    throw Error(error.stderr?.trim() || error.message);
  }
}

async function installed() {
  const result = JSON.parse(await cli('lib', 'list', '--json'));
  return (result.installed_libraries ?? [])
    .map((entry) => entry.library)
    .filter((lib) => lib.location === 'user');
}

export async function manageLibraries(name) {
  if (name !== undefined) {
    if (typeof name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 ._+-]{0,99}$/.test(name))
      throw Error('请输入 Arduino 库管理器中的完整库名');
    await cli('lib', 'install', '--no-overwrite', name);
  }

  return (await installed()).map(({ name, version, provides_includes }) => ({
    name,
    version,
    headers: provides_includes ?? [],
  }));
}

export async function compileUno(code, signal) {
  const dir = await mkdtemp(join(tmpdir(), 'pinlab-'));
  try {
    const sketch = join(dir, 'Sketch');
    await mkdir(sketch);
    await writeFile(join(sketch, 'Sketch.ino'), code);
    await run(
      'arduino-cli',
      ['compile', '--fqbn', 'arduino:avr:uno', '--build-path', join(dir, 'build'), sketch],
      {
        windowsHide: true,
        timeout: 120000,
        signal,
      },
    );
    return await readFile(join(dir, 'build', 'Sketch.ino.hex'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') throw Error('请安装 Arduino CLI 和 arduino:avr 板卡核心。');
    throw Error(error.stderr?.trim() || error.message);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function librarySources(names) {
  if (!names?.length) return [];
  const libs = await installed();
  const result = [];
  let bytes = 0;
  for (const name of new Set(names)) {
    const lib = libs.find((l) => l.name === name);
    if (!lib) throw Error(`请在库管理中安装 ${name}`);
    if (name === 'U8g2') continue; // The simulated I2C display uses the PinLab adapter.
    async function directory(path, root = false) {
      const tree = Object.create(null);
      for (const entry of await readdir(path, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === '__proto__') continue;
        const file = join(path, entry.name);
        if (entry.isDirectory() && (!root || lib.layout === 'recursive' || entry.name === 'utility'))
          tree[entry.name] = await directory(file);
        if (!entry.isFile() || !/\.(h|hpp|hh|inc|inl|tpp|c|cc|cpp|cxx)$/i.test(entry.name)) continue;
        const data = await readFile(file);
        bytes += data.length;
        if (bytes > 32 * 1024 * 1024) throw Error('工程库源码超过 32 MiB');
        tree[entry.name] = data;
      }
      return tree;
    }
    result.push(await directory(lib.source_dir, true));
  }
  return result;
}
