// Compare short orthogonal routes, scoring obstruction before crossings and bends.
export function router(boxes) {
  const used = [];
  function exit(point, gap) {
    const box = boxes.find((b) => b.id === point.p.id);
    const { x, y } = point.p;
    const pin = [x + point.x, y + point.y];
    const [u, v] = pin;
    switch (point.side) {
      case 'left':
        return [pin, [x - gap, v]];
      case 'right':
        return [pin, [x + box.w + gap, v]];
      case 'top':
        return [pin, [u, y - gap]];
      case 'bottom':
        return [pin, [u, y + box.h + gap]];
      default:
        return [pin, pin];
    }
  }
  function cost(s, startId, endId) {
    let score = s.w + s.h;
    for (const b of boxes) {
      if (s.x + s.w <= b.x - 5 || s.x >= b.x + b.w + 5 || s.y + s.h <= b.y - 5 || s.y >= b.y + b.h + 5)
        continue;
      if (b.id === startId || b.id === endId) continue;
      const overlap = s.w
        ? Math.min(s.x + s.w, b.x + b.w) - Math.max(s.x, b.x)
        : Math.min(s.y + s.h, b.y + b.h) - Math.max(s.y, b.y);
      score += b.holes ? Math.max(0, overlap) * 0.7 : 2000 + Math.max(0, overlap) * 6;
    }
    for (const t of used) {
      const dx = Math.min(s.x + s.w, t.x + t.w) - Math.max(s.x, t.x);
      const dy = Math.min(s.y + s.h, t.y + t.h) - Math.max(s.y, t.y);
      if (dx < -7 || dy < -7) continue;
      if (!!s.w === !!t.w) score += Math.max(0, dx, dy) * 2 + 24;
      else if (dx >= 0 && dy >= 0) score += 85;
    }
    return score;
  }
  return (a, b, i) => {
    const gap = 14 + (i % 6) * 9;
    const [start, [x, y]] = exit(a, 10),
      [end, [u, v]] = exit(b, 10);
    let best,
      min = Infinity;
    function consider(...bends) {
      const points = [];
      for (const p of [start, [x, y], ...bends, [u, v], end]) {
        const prev = points.at(-1),
          before = points.at(-2);
        if (prev && prev[0] === p[0] && prev[1] === p[1]) continue;
        if (before) {
          const axis = prev[0] === p[0] ? 1 : 0;
          if (before[1 - axis] === prev[1 - axis]) {
            if ((prev[axis] - before[axis]) * (p[axis] - prev[axis]) < 0) return;
            points.pop();
          }
        }
        points.push(p);
      }
      const segments = [];
      let score = 0;
      for (let j = 1; j < points.length; j++) {
        const [px, py] = points[j - 1],
          [qx, qy] = points[j];
        const s = {
          x: Math.min(px, qx),
          y: Math.min(py, qy),
          w: Math.abs(px - qx),
          h: Math.abs(py - qy),
        };
        const startId = j === 1 && a.side !== 'hole' ? a.p.id : null;
        const endId = j === points.length - 1 && b.side !== 'hole' ? b.p.id : null;
        score += cost(s, startId, endId) + 24;
        if (score >= min) return;
        segments.push(s);
      }
      if (segments.length && score < min) {
        min = score;
        best = { path: 'M' + points.map((p) => p.join(' ')).join('L'), segments };
      }
    }
    consider([x, v]);
    consider([u, y]);
    const xs = new Set([(x + u) / 2]),
      ys = new Set([(y + v) / 2]);
    for (const box of boxes) {
      if (
        box.x > Math.max(x, u) + 90 ||
        box.x + box.w < Math.min(x, u) - 90 ||
        box.y > Math.max(y, v) + 90 ||
        box.y + box.h < Math.min(y, v) - 90
      )
        continue;
      xs.add(box.x - gap).add(box.x + box.w + gap);
      ys.add(box.y - gap).add(box.y + box.h + gap);
      if (box.id === a.p.id || box.id === b.p.id) {
        xs.add(box.x - 12).add(box.x + box.w + 12);
        ys.add(box.y - 12).add(box.y + box.h + 12);
      }
    }
    for (const t of xs) consider([t, y], [t, v]);
    for (const t of ys) consider([x, t], [u, t]);
    if (min > Math.abs(x - u) + Math.abs(y - v) + 240) {
      // Bound the two-axis search even on imported boards with many components.
      const nearby = (set, lo, hi) =>
        [...set]
          .sort(
            (a, b) =>
              Math.min(Math.abs(a - lo), Math.abs(a - hi)) -
              Math.min(Math.abs(b - lo), Math.abs(b - hi)),
          )
          .slice(0, 16);
      const tracks = nearby(ys, y, v);
      for (const cx of nearby(xs, x, u))
        for (const cy of tracks) {
          consider([cx, y], [cx, cy], [u, cy]);
          consider([x, cy], [cx, cy], [cx, v]);
        }
    }
    if (!best) {
      // Opposing pins can coincide while dragging overlapping parts.
      const px = start[0],
        py = start[1],
        qx = end[0],
        qy = end[1];
      best = {
        path: `M${px} ${py}H${qx}V${qy}`,
        segments: [
          { x: Math.min(px, qx), y: py, w: Math.abs(qx - px), h: 0 },
          { x: qx, y: Math.min(py, qy), w: 0, h: Math.abs(qy - py) },
        ],
      };
    }
    used.push(...best.segments);
    return best;
  };
}
