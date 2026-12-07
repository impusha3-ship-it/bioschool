export const TURN_LIMIT = 12;
export const MAX_CHARGE = 6;

export const SECTORS = [
  { id: 'A', x: 14, y: 24, cost: 2 },
  { id: 'B', x: 24, y: 44, cost: 1 },
  { id: 'C', x: 31, y: 61, cost: 2 },
  { id: 'D', x: 35, y: 81, cost: 3 },
  { id: 'E', x: 48, y: 22, cost: 1 },
  { id: 'F', x: 50, y: 64, cost: 2 },
  { id: 'G', x: 60, y: 42, cost: 2 },
  { id: 'H', x: 71, y: 22, cost: 2 },
  { id: 'I', x: 78, y: 61, cost: 3 },
  { id: 'J', x: 86, y: 81, cost: 1 },
];

export const LINKS = [
  ['A', 'B'], ['A', 'H'], ['B', 'C'], ['B', 'E'], ['C', 'D'], ['C', 'F'],
  ['D', 'J'], ['E', 'F'], ['E', 'G'], ['G', 'H'], ['G', 'I'], ['H', 'I'], ['I', 'J'],
];

export const UPGRADES = {
  resonance: {
    name: 'Резонанс',
    mark: '◇',
    levels: [
      { cost: 2, name: 'Двойная дуга', detail: 'Захват на 1 заряд дешевле, если сектор связан с двумя твоими секторами.' },
      { cost: 4, name: 'Широкая дуга', detail: 'Скидка действует на любой захват по связи.' },
    ],
  },
  charge: {
    name: 'Накопление',
    mark: '✦',
    levels: [
      { cost: 2, name: 'Запас', detail: 'За ход зарядки получаешь до 3 зарядов.' },
      { cost: 4, name: 'Импульс', detail: 'За ход зарядки получаешь до 4 зарядов.' },
    ],
  },
  jump: {
    name: 'Рывок',
    mark: '↗',
    levels: [
      { cost: 2, name: 'Короткий путь', detail: 'Рывок больше не требует дополнительного заряда.' },
      { cost: 4, name: 'Второй рывок', detail: 'Получаешь ещё один рывок, даже если первый уже использован.' },
    ],
  },
};

export function newGame() {
  return {
    occupied: [],
    turn: 0,
    charge: 3,
    jumps: 1,
    points: 0,
    upgrades: { resonance: 0, charge: 0, jump: 0 },
  };
}

export function outcome(state) {
  if (state.occupied.length === SECTORS.length) return 'win';
  return state.turn >= TURN_LIMIT ? 'loss' : null;
}

export function begin(state, id) {
  if (state.occupied.length || !SECTORS.some((sector) => sector.id === id)) return state;
  return { ...state, occupied: [id], points: 1 };
}

export function neighborsOf(id) {
  return LINKS.filter(([a, b]) => a === id || b === id)
    .map(([a, b]) => a === id ? b : a);
}

export function moveInfo(state, id, jump = false) {
  const sector = SECTORS.find((item) => item.id === id);
  if (!sector || !state.occupied.length || outcome(state)) return { available: false };
  if (state.occupied.includes(id)) return { available: false, reason: 'Сектор уже захвачен.' };
  if (jump && !state.jumps) return { available: false, reason: 'Рывков больше нет.' };
  const links = neighborsOf(id).filter((neighbor) => state.occupied.includes(neighbor)).length;
  if (!jump && !links) {
    return { available: false, reason: 'Пока нет связи с захваченными секторами.' };
  }
  const discount = !jump && (
    state.upgrades.resonance === 2 || (state.upgrades.resonance === 1 && links >= 2)
  );
  const surcharge = jump && state.upgrades.jump === 0;
  const cost = Math.max(1, sector.cost - Number(discount) + Number(surcharge));
  if (state.charge < cost) {
    return { available: false, cost, reason: 'Не хватает заряда.' };
  }
  return { available: true, cost };
}

export function capture(state, id, jump = false) {
  const { available, cost } = moveInfo(state, id, jump);
  if (!available) return state;
  return {
    ...state,
    turn: state.turn + 1,
    occupied: [...state.occupied, id],
    charge: state.charge - cost + 1,
    jumps: state.jumps - Number(jump),
    points: state.points + 1,
  };
}

export function rechargeAmount(state) {
  return Math.min(MAX_CHARGE - state.charge, 2 + state.upgrades.charge);
}

export function recharge(state) {
  if (!state.occupied.length || outcome(state)) return state;
  return { ...state, turn: state.turn + 1, charge: state.charge + rechargeAmount(state) };
}

export function nextUpgrade(state, branch) {
  if (!Object.hasOwn(UPGRADES, branch)) return null;
  return UPGRADES[branch].levels[state.upgrades[branch]] ?? null;
}

export function buyUpgrade(state, branch) {
  const next = nextUpgrade(state, branch);
  if (!next || !state.occupied.length || state.points < next.cost || outcome(state)) return state;
  const rank = state.upgrades[branch] + 1;
  return {
    ...state,
    points: state.points - next.cost,
    upgrades: { ...state.upgrades, [branch]: rank },
    jumps: state.jumps + Number(branch === 'jump' && rank === 2),
  };
}

export function score(state) {
  const bonus = outcome(state) === 'win' ? (TURN_LIMIT - state.turn) * 50 + state.charge * 10 : 0;
  return state.occupied.length * 100 + bonus;
}
