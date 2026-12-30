import decodeWma from '@audio/decode-wma';

async function decode(context, file) {
  const data = await file.arrayBuffer();
  if (!/\.wma$/i.test(file.name)) return context.decodeAudioData(data);
  const { channelData, sampleRate } = await decodeWma(data);
  if (!channelData.length) throw Error('WMA 文件没有可播放的音频');
  const buffer = context.createBuffer(channelData.length, channelData[0].length, sampleRate);
  channelData.forEach((channel, i) => buffer.copyToChannel(channel, i));
  return buffer;
}

export function playback(context, inputs, report) {
  const streams = new Map();
  function pause(stream) {
    if (!stream.source) return;
    stream.source.onended = null;
    stream.source.stop();
    stream.offset += context.currentTime - stream.started;
    stream.source = null;
  }
  function start(stream) {
    if (!stream.buffer || stream.paused || stream.source) return;
    const source = (stream.source = context.createBufferSource());
    source.buffer = stream.buffer;
    source.connect(stream.gain);
    source.onended = () => stream.finish(false);
    stream.started = context.currentTime;
    source.start(0, stream.offset);
  }
  return async ({ id, action, file, slot, token, volume, audible, number, state }) => {
    const label = document.querySelector(`#part-${id} .track`);
    if (label) {
      label.textContent = state
        ? `${state === 2 ? '暂停' : '播放'} #${number} · ${Math.round(volume * 30)}`
        : 'DFR0299';
      if (file) label.title = file.name;
    }
    let stream = streams.get(id);
    if (action === 'play' || action === 'stop') {
      if (stream) pause(stream);
      streams.delete(id);
      if (action === 'stop') return;
      stream = { gain: context.createGain(), offset: 0 };
      streams.set(id, stream);
      stream.gain.connect(context.destination);
      stream.finish = (failed) => {
        if (streams.get(id) !== stream || context.state === 'closed') return;
        streams.delete(id);
        if (slot) Atomics.store(inputs, slot, failed ? -token : token);
      };
    }
    if (!stream) return;
    stream.gain.gain.value = audible ? volume * 0.5 : 0;
    if (action === 'pause') {
      stream.paused = true;
      pause(stream);
    } else if (action === 'resume') {
      stream.paused = false;
      start(stream);
    } else if (action === 'play') {
      try {
        stream.buffer = await decode(context, file);
        if (streams.get(id) === stream && context.state !== 'closed') start(stream);
      } catch (error) {
        if (streams.get(id) !== stream || context.state === 'closed') return;
        report(Error(`无法播放 ${file.name}：${error.message}`));
        stream.finish(true);
      }
    }
  };
}
