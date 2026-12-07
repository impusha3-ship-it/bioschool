import { DEFAULT_DIFFICULTY, DEFAULT_SCENARIO, DIFFICULTIES, SCENARIOS } from './planet-scenarios.js';

const BASE_CAPACITY = 6;
const GUARD_ORDER = ['I', 'D', 'F', 'A', 'G', 'C', 'J', 'H', 'B', 'E'];

export const SECTORS = [
  { id: 'A', x: 10, y: 15, cost: 2 },
  { id: 'B', x: 21, y: 35, cost: 1 },
  { id: 'C', x: 27, y: 55, cost: 2 },
  { id: 'D', x: 30, y: 76, cost: 3 },
  { id: 'E', x: 50, y: 23, cost: 1 },
  { id: 'F', x: 52, y: 64, cost: 2 },
  { id: 'G', x: 63, y: 41, cost: 2 },
  { id: 'H', x: 77, y: 16, cost: 2 },
  { id: 'I', x: 79, y: 52, cost: 3 },
  { id: 'J', x: 87, y: 75, cost: 1 },
];

export const LINKS = [
  ['A', 'B'], ['A', 'H'], ['B', 'C'], ['B', 'E'], ['C', 'D'], ['C', 'F'],
  ['D', 'J'], ['E', 'F'], ['E', 'G'], ['G', 'H'], ['G', 'I'], ['H', 'I'], ['I', 'J'],
];

export function newGame(scenarioId = DEFAULT_SCENARIO, difficultyId = DEFAULT_DIFFICULTY) {
  const { charge, jumps } = SCENARIOS[scenarioId];
  return {
    scenarioId,
    difficultyId,
    occupied: [],
    turn: 0,
    charge: charge + DIFFICULTIES[difficultyId].chargeDelta,
    jumps,
    points: 0,
    upgrades: [],
    effects: {},
  };
}

export function turnLimit(state) {
  const scenario = SCENARIOS[state.scenarioId];
  if (state.difficultyId === 'hard' && scenario.hard) return scenario.hard.turnLimit;
  return scenario.turnLimit + DIFFICULTIES[state.difficultyId].turnDelta;
}

export function outcome(state) {
  const scenario = SCENARIOS[state.scenarioId];
  const minimum = state.difficultyId === 'hard' ? scenario.hard?.minimum ?? scenario.minimum : scenario.minimum;
  const { targets } = scenario;
  if (state.occupied.length >= minimum && targets.every((id) => state.occupied.includes(id))) return 'win';
  return state.turn >= turnLimit(state) ? 'loss' : null;
}

export function guardedSector(state) {
  const { guardEvery } = DIFFICULTIES[state.difficultyId];
  if (!state.turn || state.turn % guardEvery || outcome(state)) return null;
  const sector = GUARD_ORDER[state.turn / guardEvery - 1];
  return !sector || state.occupied.includes(sector) ? null : sector;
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
  const {
    anyLinkDiscount, multiLinkDiscount,
    multiLinkReward = 0, cheapLinkReward = 0, captureReward = 0,
    capturePoints = 0, multiLinkPoints = 0,
  } = state.effects;
  const discount = !jump && Boolean(anyLinkDiscount || (links >= 2 && multiLinkDiscount));
  const cost = Math.max(1, sector.cost - Number(discount)) + Number(jump) + Number(guardedSector(state) === id);
  if (state.charge < cost) {
    return { available: false, cost, reason: 'Не хватает заряда.' };
  }
  const bonus = jump ? 0 : Number(links >= 2) * multiLinkReward + Number(sector.cost === 1) * cheapLinkReward;
  const points = jump ? 1 : 1 + capturePoints + Number(links >= 2) * multiLinkPoints;
  const reward = Math.min(1 + captureReward + bonus, capacity(state) - state.charge + cost);
  return { available: true, cost, reward, points };
}

export function capture(state, id, jump = false) {
  const { available, cost, reward, points } = moveInfo(state, id, jump);
  if (!available) return state;
  return {
    ...state,
    turn: state.turn + 1,
    occupied: [...state.occupied, id],
    charge: state.charge - cost + reward,
    jumps: state.jumps - Number(jump),
    points: state.points + points,
  };
}

export function capacity(state) {
  return BASE_CAPACITY + (state.effects.capacity ?? 0);
}

export function rechargeAmount(state) {
  return Math.min(capacity(state) - state.charge, 2 + (state.effects.recharge ?? 0));
}

export function recharge(state) {
  if (!state.occupied.length || outcome(state)) return state;
  return { ...state, turn: state.turn + 1, charge: state.charge + rechargeAmount(state) };
}

export function upgradeOptions(state, branch) {
  const { branches } = SCENARIOS[state.scenarioId];
  if (!Object.hasOwn(branches, branch)) return [];
  const { opening, forks } = branches[branch];
  if (!state.upgrades.includes(opening.id)) return [opening];
  if (forks.some(({ id }) => state.upgrades.includes(id))) return [];
  return forks;
}

export function buyUpgrade(state, branch, optionId) {
  const options = upgradeOptions(state, branch);
  const next = optionId === undefined && options.length === 1
    ? options[0] : options.find(({ id }) => id === optionId);
  if (!next || !state.occupied.length || state.points < next.cost || outcome(state)) return state;
  const { instantPoints = 0, instantCharge = 0, ...bonuses } = next.effects;
  const effects = { ...state.effects };
  for (const [effect, bonus] of Object.entries(bonuses)) {
    effects[effect] = (effects[effect] ?? 0) + bonus;
  }
  const improved = {
    ...state,
    points: state.points - next.cost + instantPoints,
    upgrades: [...state.upgrades, next.id],
    effects,
  };
  return { ...improved, charge: Math.min(capacity(improved), state.charge + instantCharge) };
}

export function score(state) {
  const bonus = outcome(state) === 'win' ? (turnLimit(state) - state.turn) * 50 + state.charge * 10 : 0;
  return (state.occupied.length * 100 + bonus) * DIFFICULTIES[state.difficultyId].multiplier;
}
