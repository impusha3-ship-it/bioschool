import { LINKS, SECTORS } from '../models/planet.js';

const WIDTH = 1000;
const HEIGHT = 460;
const positions = new Map(SECTORS.map(({ id, x, y }) => [id, [x * WIDTH / 100, y * HEIGHT / 100]]));

// Силуэты материков для игрового поля в условной проекции.
const land = [
  [[5, 24], [8, 20], [13, 17], [17, 15], [21, 20], [25, 16], [27, 21], [31, 20],
    [35, 25], [33, 33], [29, 38], [28, 44], [25, 46], [25, 51], [29, 53], [31, 58],
    [27, 56], [24, 53], [21, 47], [19, 47], [17, 42], [14, 36], [12, 31], [6, 32], [8, 27]],
  [[34, 57], [40, 62], [44, 66], [42, 75], [38, 82], [36, 90], [33, 94],
    [31, 87], [30, 78], [28, 70], [28, 63]],
  [[33, 13], [39, 9], [43, 13], [41, 22], [38, 28], [34, 24]],
  [[45, 37], [46, 31], [50, 25], [52, 18], [56, 16], [58, 21], [62, 18], [66, 20],
    [70, 13], [74, 16], [79, 14], [83, 17], [86, 15], [92, 23], [96, 20], [95, 29],
    [90, 34], [86, 34], [86, 42], [82, 48], [81, 55], [77, 51], [76, 57], [73, 62],
    [70, 52], [68, 51], [66, 43], [61, 43], [58, 38], [55, 37], [53, 40], [50, 37]],
  [[47, 43], [51, 41], [56, 43], [59, 49], [59, 56], [62, 59], [58, 69], [56, 78],
    [52, 80], [49, 73], [48, 65], [44, 58], [44, 50]],
  [[80, 74], [84, 69], [88, 71], [91, 77], [93, 82], [91, 87], [88, 85],
    [84, 86], [79, 83]],
  [[79, 61], [83, 62], [86, 65], [84, 67], [80, 65]],
  [[87, 42], [89, 39], [90, 42], [88, 47], [87, 46]],
  [[61, 72], [63, 70], [63, 75], [61, 78]],
  [[95, 86], [97, 81], [98, 83], [97, 87], [94, 90]],
];

export function createPlanetMap(canvas) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const terrain = new Path2D();
  for (const [first, ...rest] of land) {
    terrain.moveTo(first[0] * WIDTH / 100, first[1] * HEIGHT / 100);
    for (const [x, y] of rest) terrain.lineTo(x * WIDTH / 100, y * HEIGHT / 100);
    terrain.closePath();
  }
  return ({ occupied, scenarioId }) => {
    const colony = scenarioId === 'colony';
    const accent = colony ? '#9becb1' : '#ffc48b';
    ctx.fillStyle = colony ? '#101f24' : '#141226';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = colony ? '#294448' : '#302945';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 25; x < WIDTH; x += 50) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
    }
    for (let y = 30; y < HEIGHT; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
    }
    ctx.stroke();

    ctx.fillStyle = colony ? '#284b4b' : '#352e51';
    ctx.strokeStyle = colony ? '#638580' : '#62547d';
    ctx.fill(terrain);
    ctx.stroke(terrain);

    for (const id of occupied) {
      const [x, y] = positions.get(id);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 95);
      glow.addColorStop(0, accent + '85');
      glow.addColorStop(1, accent + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 95, y - 95, 190, 190);
    }

    for (const [from, to] of LINKS) {
      const [ax, ay] = positions.get(from);
      const [bx, by] = positions.get(to);
      const open = occupied.includes(from) || occupied.includes(to);
      const arc = from === 'A' && to === 'H' ? -82 : from === 'D' && to === 'J' ? 67 : 0;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + arc, bx, by);
      ctx.strokeStyle = open ? accent : colony ? '#8bb8ab' : '#9a88b7';
      ctx.lineWidth = open ? 2 : 1.3;
      ctx.setLineDash(open ? [] : [5, 7]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  };
}
