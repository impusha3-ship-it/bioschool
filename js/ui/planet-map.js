import { LINKS, SECTORS, guardedSector } from '../models/planet.js';
import { SCENARIOS } from '../models/planet-scenarios.js';

const WIDTH = 1440;
const HEIGHT = 720;
const positions = new Map(SECTORS.map(({ id, x, y }) => [id, [x * WIDTH / 100, y * HEIGHT / 100]]));
const arcs = { AH: -106, BE: -77, CF: 77, DJ: 132, IJ: -58 };

function glow(ctx, id, color, radius, strength) {
  const [x, y] = positions.get(id);
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color + strength);
  light.addColorStop(1, color + '00');
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawGrid(ctx) {
  ctx.strokeStyle = '#abc4d225';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 60; x < WIDTH; x += 120) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
  }
  for (let y = 60; y < HEIGHT; y += 120) {
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
  }
  ctx.stroke();
}

export function createPlanetMap(canvas) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  return (state, selected) => {
    const { occupied, scenarioId } = state;
    const accent = scenarioId === 'colony' ? '#9becb1' : '#ffc48b';
    const shield = guardedSector(state);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawGrid(ctx);

    for (const id of SCENARIOS[scenarioId].targets) glow(ctx, id, '#95dcff', 90, '44');
    for (const id of occupied) glow(ctx, id, accent, 115, '83');
    if (shield) glow(ctx, shield, '#68cfff', 94, '78');
    glow(ctx, selected, '#d3ddff', 76, '53');

    for (const [from, to] of LINKS) {
      const [ax, ay] = positions.get(from);
      const [bx, by] = positions.get(to);
      const route = from === selected || to === selected;
      const complete = occupied.includes(from) && occupied.includes(to);
      const frontier = occupied.includes(from) || occupied.includes(to);
      const arc = arcs[from + to] ?? 0;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + arc, bx, by);
      ctx.setLineDash([]);
      ctx.strokeStyle = '#09111de6';
      ctx.lineWidth = route || complete ? 7 : 5;
      ctx.stroke();
      ctx.setLineDash(complete ? [] : route || frontier ? [8, 6] : [3, 10]);
      ctx.strokeStyle = complete || frontier ? accent : route ? '#def0ff' : '#abc1d0aa';
      ctx.lineWidth = route || complete ? 3.4 : 2;
      ctx.stroke();
    }
    ctx.setLineDash([]);
  };
}
