// All coordinates are in scene units, so zooming does not move an annotation.
export function labelLayout(parts, lines) {
  const occupied = parts.map(({ x, y, w, h, top, bottom }) => ({
    x,
    y: y - top,
    w,
    h: h + top + bottom,
  }));
  const left = Math.min(...parts.map((p) => p.x)) - 66;
  const right = Math.max(...parts.map((p) => p.x + p.w)) + 66;
  const top = Math.min(...parts.map((p) => p.y)) - 100;
  const bottom = Math.max(...parts.map((p) => p.y + p.h)) + 74;

  for (const { line } of lines) {
    const length = line.getTotalLength();
    const steps = Math.max(1, Math.min(1024, Math.ceil(length / 10)));
    let previous = line.getPointAtLength(0);
    let segment;
    for (let i = 1; i <= steps; i++) {
      const point = line.getPointAtLength((i * length) / steps);
      const horizontal = point.y === previous.y,
        vertical = point.x === previous.x;
      if (
        segment &&
        ((horizontal && segment.h === 0 && segment.y === point.y) ||
          (vertical && segment.w === 0 && segment.x === point.x))
      ) {
        segment.w = Math.max(segment.x + segment.w, point.x) - Math.min(segment.x, point.x);
        segment.h = Math.max(segment.y + segment.h, point.y) - Math.min(segment.y, point.y);
        segment.x = Math.min(segment.x, point.x);
        segment.y = Math.min(segment.y, point.y);
      } else {
        segment = {
          x: Math.min(previous.x, point.x),
          y: Math.min(previous.y, point.y),
          w: Math.abs(point.x - previous.x),
          h: Math.abs(point.y - previous.y),
        };
        occupied.push(segment);
      }
      previous = point;
    }
  }
  function reserve(x, y, w, h) {
    if (x < left || x + w > right || y < top || y + h > bottom) return;
    if (
      occupied.some((r) => x < r.x + r.w + 5 && x + w + 5 > r.x && y < r.y + r.h + 5 && y + h + 5 > r.y)
    )
      return;
    const box = { x, y, w, h };
    occupied.push(box);
    return box;
  }

  for (const p of parts) {
    const { label } = p;
    const w = label.offsetWidth,
      h = label.offsetHeight;
    const center = p.x + (p.w - w) / 2;
    let box;
    for (const y of [p.y - p.top - h - 7, p.y + p.h + p.bottom + 7, p.y - h - 73, p.y + p.h + 42]) {
      for (const x of [center, p.x, p.x + p.w - w]) {
        box = reserve(x, y, w, h);
        if (box) break;
      }
      if (box) break;
    }
    label.style.visibility = box ? 'visible' : 'hidden';
    if (box) {
      label.style.left = `${box.x - p.x}px`;
      label.style.top = `${box.y - p.y}px`;
    }
  }
  return (line, w, h) => {
    const length = line.getTotalLength();
    for (const t of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9, 0.05, 0.95, 0.43, 0.57, 0.27, 0.73]) {
      const { x, y } = line.getPointAtLength(t * length);
      const box =
        reserve(x - w / 2, y - h - 8, w, h) ||
        reserve(x - w / 2, y + 8, w, h) ||
        reserve(x + 8, y - h / 2, w, h) ||
        reserve(x - w - 8, y - h / 2, w, h);
      if (box) return box;
    }
  };
}
