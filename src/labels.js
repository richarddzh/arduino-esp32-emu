// Work in scene coordinates so zooming never changes the layout.
export function labelLayout(parts, lines) {
  const occupied = parts.map(({ x, y, w, h, top, bottom }) => ({
    x,
    y: y - top,
    w,
    h: h + top + bottom,
  }));
  for (const line of lines) occupied.push(...line.segments);
  function reserve(x, y, w, h) {
    if (
      occupied.some((r) => x < r.x + r.w + 5 && x + w + 5 > r.x && y < r.y + r.h + 5 && y + h + 5 > r.y)
    )
      return;
    const box = { x, y, w, h };
    occupied.push(box);
    return box;
  }
  for (const p of parts) {
    const { label } = p,
      w = label.offsetWidth,
      h = label.offsetHeight;
    let box;
    for (const y of [p.y - p.top - h - 7, p.y + p.h + p.bottom + 7, p.y - h - 73, p.y + p.h + 42]) {
      for (const x of [p.x + (p.w - w) / 2, p.x, p.x + p.w - w]) {
        box = reserve(x, y, w, h);
        if (box) break;
      }
      if (!box) {
        for (const x of [p.x - w - 9, p.x + p.w + 9]) {
          for (const y of [p.y + (p.h - h) / 2, p.y, p.y + p.h - h]) {
            box = reserve(x, y, w, h);
            if (box) break;
          }
          if (box) break;
        }
      }
      if (box) break;
    }
    label.style.visibility = box ? 'visible' : 'hidden';
    if (box) {
      label.style.left = `${box.x - p.x}px`;
      label.style.top = `${box.y - p.y}px`;
    }
  }
  return (segments, width) => {
    const sorted = [...segments].sort((a, b) => b.w + b.h - a.w - a.h);
    for (const distance of [8, 16, 30, 48, 70, 96, 130]) {
      for (const s of sorted) {
        const length = s.w + s.h;
        if (length < Math.min(width * 0.6, sorted[0].w + sorted[0].h)) continue;
        for (const scale of [1, 0.84]) {
          const w = Math.ceil(width * scale),
            h = Math.ceil(22 * scale);
          for (const t of [0.5, 0.3, 0.7, 0.1, 0.9, 0, 1]) {
            for (const offset of [-distance - h, distance]) {
              const center =
                length > w ? Math.max(w / 2, Math.min(length - w / 2, t * length)) : length / 2;
              const x = s.x + (s.w ? center - w / 2 : offset);
              const y = s.y + (s.w ? offset : center - w / 2);
              const box = reserve(x, y, s.w ? w : h, s.w ? h : w);
              if (box) return { x, y, vertical: !s.w, scale };
            }
          }
        }
      }
    }
    // For packed or overlapping layouts use an aligned margin, never a bare index.
    const s = sorted[0];
    const x = s.w ? s.x + (s.w - width) / 2 : Math.max(...occupied.map((r) => r.x + r.w)) + 8;
    const y = s.w ? Math.max(...occupied.map((r) => r.y + r.h)) + 8 : s.y + (s.h - width) / 2;
    reserve(x, y, s.w ? width : 22, s.w ? 22 : width);
    return { x, y, vertical: !s.w, scale: 1 };
  };
}
