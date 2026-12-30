// A small PCM WAV keeps the demo on the same playback path as a local card.
function demoTrack(n) {
  const samples = new Int16Array(16000);
  for (let i = 0; i < samples.length; i++) {
    const note = Math.floor(i / 4000);
    const hz = 220 * 2 ** ((n + [0, 4, 7, 12][note]) / 12);
    samples[i] =
      12000 * Math.sin((2 * Math.PI * hz * i) / 8000) * Math.sin((Math.PI * (i % 4000)) / 4000);
  }
  const header = new DataView(new ArrayBuffer(44));
  for (const [offset, text] of [
    [0, 'RIFF'],
    [8, 'WAVEfmt '],
    [36, 'data'],
  ])
    [...text].forEach((c, i) => header.setUint8(offset + i, c.charCodeAt(0)));
  for (const [offset, value] of [
    [4, 36 + samples.byteLength],
    [16, 16],
    [24, 8000],
    [28, 16000],
    [40, samples.byteLength],
  ])
    header.setUint32(offset, value, true);
  for (const [offset, value] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    header.setUint16(offset, value, true);
  const name = `000${n}.wav`;
  return { path: `/mp3/${name}`, file: new File([header, samples], name, { type: 'audio/wav' }) };
}

export function mediaBus(project, net, inputs, send) {
  const cards = new Map(),
    players = new Map();
  let demo,
    sd,
    sequence = 0;
  project.parts.forEach((part, index) => {
    if (!['sd', 'dfplayer'].includes(part.model)) return;
    if (part.demo)
      demo ??= [
        { path: '/demo.txt', file: new File(['Hello from PinLab TF!\n'], 'demo.txt') },
        ...[1, 2, 3, 4, 5].map(demoTrack),
      ];
    const files = part.card?.files ?? (part.demo ? demo : null);
    if (!files) return;
    const tracks = files
      .filter(({ path }) => /\.(mp3|wav|wma)$/i.test(path))
      .sort((a, b) => a.path.localeCompare(b.path, 'en', { numeric: true, sensitivity: 'base' }));
    cards.set(part.id, { files, tracks });
    if (part.model === 'dfplayer')
      players.set(part.id, {
        part,
        tracks,
        slot: 1 + index * 3,
        volume: 15,
        number: 0,
        state: 0,
        event: 0,
        keys: new Map(),
      });
  });

  function update(p, action) {
    const audible = net.playing(p.part, p.state === 1);
    const track = p.tracks[p.number - 1];
    send({
      id: p.part.id,
      slot: p.slot,
      token: p.token,
      action,
      volume: p.volume / 30,
      audible,
      number: p.number,
      state: p.state,
      file: action === 'play' ? track.file : undefined,
    });
  }
  function play(p, number) {
    if (!p.tracks[number - 1]) {
      p.event = -5;
      return;
    }
    p.token = ++sequence;
    p.number = number;
    p.state = 1;
    p.event = 0;
    update(p, 'play');
  }
  function command(p, op, arg) {
    const count = p.tracks.length;
    switch (op) {
      case 0:
        return 1;
      case 1:
        play(p, p.number >= count ? 1 : p.number + 1);
        break;
      case 2:
        play(p, p.number <= 1 ? count : p.number - 1);
        break;
      case 3:
      case 8:
        p.repeat = op === 8;
        play(p, arg);
        break;
      case 4:
      case 5:
      case 6: {
        const volume = Math.max(0, Math.min(30, op === 6 ? arg : p.volume + (op === 4 ? 1 : -1)));
        if (volume !== p.volume) {
          p.volume = volume;
          update(p, 'volume');
        }
        break;
      }
      case 13:
        if (!p.state) play(p, p.number || 1);
        else if (p.state === 2) {
          p.state = 1;
          update(p, 'resume');
        }
        break;
      case 14:
        if (p.state === 1) {
          p.state = 2;
          update(p, 'pause');
        }
        break;
      case 15:
      case 18: {
        const prefix =
          op === 18
            ? `/mp3/${String(arg).padStart(4, '0')}`
            : `/${String(arg >> 8).padStart(2, '0')}/${String(arg & 255).padStart(3, '0')}`;
        play(p, 1 + p.tracks.findIndex((t) => t.path.toLowerCase().startsWith(prefix)));
        break;
      }
      case 17:
        p.all = !!arg;
        break;
      case 22:
        p.state = 0;
        update(p, 'stop');
        break;
      case 25:
        p.repeat = !!arg;
        break;
      case 66:
        return p.state;
      case 67:
        return p.volume;
      case 72:
        return count;
      case 76:
        return p.number;
      case 100: {
        const event = p.event;
        p.event = 0;
        return event;
      }
    }
    return 0;
  }
  function poll() {
    const now = performance.now();
    for (const p of players.values()) {
      const done = Atomics.exchange(inputs, p.slot, 0);
      if (p.state && done && Math.abs(done) === p.token) {
        if (done > 0 && p.repeat) play(p, p.number);
        else if (done > 0 && p.all) command(p, 1);
        else {
          p.event = done > 0 ? p.number : -6;
          command(p, 22);
        }
      }
      const mask = net.playerKeys(p.part);
      for (let i = 0; i < 4; i++) {
        const key = p.keys.get(i);
        if (mask & (1 << i)) {
          if (!key) {
            p.keys.set(i, { next: now + 700 });
            if (i >= 2) command(p, 3, i === 2 ? 1 : 5);
          } else if (now >= key.next) {
            key.held = true;
            key.next = now + 200;
            if (i < 2) command(p, i ? 4 : 5);
            else p.repeat = true;
          }
        } else if (key) {
          if (!key.held && i < 2) command(p, i ? 1 : 2);
          if (i >= 2) p.repeat = false;
          p.keys.delete(i);
        }
      }
    }
  }
  const handles = new Map();
  let chunk, current, start;
  return {
    poll,
    mount(cs) {
      sd = cards.get(net.cardId(cs));
      return !!sd;
    },
    open(path) {
      const entry = sd?.files.find((t) => t.path.toLowerCase() === path.toLowerCase());
      if (!entry) return 0;
      if (!entry.id) {
        entry.id = handles.size + 1;
        handles.set(entry.id, entry.file);
      }
      return entry.id;
    },
    read(id, offset) {
      const file = handles.get(id);
      if (offset === -1) return file.size;
      if (current !== file || offset < start || offset >= start + chunk.length) {
        start = offset;
        current = file;
        chunk = new Uint8Array(new FileReaderSync().readAsArrayBuffer(file.slice(start, start + 65536)));
      }
      return chunk[offset];
    },
    dfCommand(rx, tx, op, arg) {
      poll();
      const p = players.get(net.player(rx, tx));
      return p ? command(p, op, arg) : 0;
    },
    audioFile(bclk, lrc, din, path, volume) {
      const ids = net.amplifiers(din, bclk, lrc);
      const track =
        path === '/'
          ? sd?.tracks[0]
          : sd?.tracks.find((t) => t.path.toLowerCase() === path?.toLowerCase());
      if (path !== null && !track) return false;
      for (const id of ids)
        send({
          id,
          action: track ? 'play' : volume < 0 ? 'stop' : 'volume',
          file: track?.file,
          audible: true,
          volume: volume / 21,
        });
      return ids.length > 0;
    },
  };
}
