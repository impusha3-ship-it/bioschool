import { DISTRICTS, SCENARIOS } from '../models/outbreak.js';

const WIDTH = 960;
const HEIGHT = 540;
const positions = new Map(DISTRICTS.map(({ id, x, y }) => [
  id, [x * WIDTH / 100, y * HEIGHT / 100],
]));

const coast = [
  [88, 242], [105, 179], [163, 128], [207, 72], [286, 53], [370, 75],
  [442, 51], [521, 73], [583, 52], [661, 68], [723, 113], [739, 154],
  [818, 176], [852, 224], [826, 272], [855, 324], [829, 368], [758, 398],
  [728, 458], [659, 484], [583, 473], [515, 491], [446, 457], [365, 452],
  [301, 422], [224, 445], [170, 403], [140, 357], [97, 309],
];

const parks = [
  [[99, 245], [157, 172], [217, 183], [238, 257], [184, 307], [119, 296]],
  [[163, 350], [209, 289], [285, 284], [320, 356], [285, 414], [207, 425]],
  [[506, 83], [546, 60], [597, 74], [578, 109], [530, 127]],
  [[661, 415], [724, 381], [746, 423], [700, 474], [643, 470]],
];

function polygon(ctx, points) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
}

function drawTerrain(ctx) {
  ctx.fillStyle = '#102733';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = '#234452';
  ctx.lineWidth = 1;
  for (let x = 0; x < WIDTH; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < HEIGHT; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }

  polygon(ctx, coast);
  ctx.fillStyle = '#203b41';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#47666a';
  ctx.stroke();
  ctx.save();
  ctx.clip();

  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.rotate(-0.2);
  // Кварталы и улицы дают масштаб условной карте.
  for (let row = -13; row < 13; row++) {
    for (let col = -16; col < 16; col++) {
      ctx.fillStyle = ['#29454a', '#2c4a4e', '#335054'][Math.abs(col * 5 + row * 7) % 3];
      const width = 13 + Math.abs(col * 3 - row * 7) % 11;
      const height = 11 + Math.abs(row * 2 - col * 3) % 8;
      ctx.fillRect(col * 30 + 2, row * 26 + 2, width, height);
    }
  }
  ctx.restore();

  for (const park of parks) {
    polygon(ctx, park);
    ctx.fillStyle = '#264b49';
    ctx.fill();
    ctx.strokeStyle = '#41645d';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(621, 46);
  ctx.bezierCurveTo(706, 140, 636, 187, 677, 254);
  ctx.bezierCurveTo(714, 304, 629, 336, 659, 397);
  ctx.bezierCurveTo(673, 436, 625, 459, 633, 490);
  ctx.lineWidth = 22;
  ctx.strokeStyle = '#527378';
  ctx.stroke();
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#173440';
  ctx.stroke();
  ctx.restore();
}

export function createOutbreakMap(canvas) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const terrain = document.createElement('canvas');
  terrain.width = WIDTH;
  terrain.height = HEIGHT;
  drawTerrain(terrain.getContext('2d'));

  return (state) => {
    ctx.drawImage(terrain, 0, 0);
    for (const [a, b] of SCENARIOS[state.scenarioId].links) {
      const current = state.frontier.includes(a) && state.affected.includes(b) && !state.frontier.includes(b)
        || state.frontier.includes(b) && state.affected.includes(a) && !state.frontier.includes(a);
      const blocked = state.shields.includes(a) || state.shields.includes(b);
      ctx.beginPath();
      ctx.moveTo(...positions.get(a));
      ctx.lineTo(...positions.get(b));
      ctx.lineWidth = current ? 3.5 : 2;
      ctx.strokeStyle = current ? '#ff947e' : blocked ? '#83eed4' : '#9eb6bc';
      ctx.setLineDash(current ? [] : blocked ? [3, 8] : [8, 6]);
      ctx.stroke();
    }
  };
}
