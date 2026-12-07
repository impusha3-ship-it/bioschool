import { DEFAULT_SCENARIO, SCENARIOS } from './planet-scenarios.js';

const BASE_CAPACITY = 6;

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

export function newGame(scenarioId = DEFAULT_SCENARIO) {
  const { charge, jumps } = SCENARIOS[scenarioId];
  return {
    scenarioId,
    occupied: [],
    turn: 0,
    charge,
    jumps,
    points: 0,
    upgrades: [],
    effects: {},
  };
}

export function outcome(state) {
  const { minimum, targets, turnLimit } = SCENARIOS[state.scenarioId];
  if (state.occupied.length >= minimum && targets.every((id) => state.occupied.includes(id))) return 'win';
  return state.turn >= turnLimit ? 'loss' : null;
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
    anyLinkDiscount, multiLinkDiscount, jumpDiscount,
    jumpReward = 0, multiLinkReward = 0, cheapLinkReward = 0,
  } = state.effects;
  const discount = !jump && Boolean(anyLinkDiscount || (links >= 2 && multiLinkDiscount));
  const surcharge = jump && !jumpDiscount;
  const cost = Math.max(1, sector.cost - Number(discount) + Number(surcharge));
  if (state.charge < cost) {
    return { available: false, cost, reason: 'Не хватает заряда.' };
  }
  const bonus = jump ? jumpReward : Number(links >= 2) * multiLinkReward + Number(sector.cost === 1) * cheapLinkReward;
  return { available: true, cost, reward: 1 + bonus };
}

export function capture(state, id, jump = false) {
  const { available, cost, reward } = moveInfo(state, id, jump);
  if (!available) return state;
  return {
    ...state,
    turn: state.turn + 1,
    occupied: [...state.occupied, id],
    charge: Math.min(capacity(state), state.charge - cost + reward),
    jumps: state.jumps - Number(jump),
    points: state.points + 1,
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
  const { addJumps = 0, instantCharge = 0, ...bonuses } = next.effects;
  const effects = { ...state.effects };
  for (const [effect, bonus] of Object.entries(bonuses)) {
    effects[effect] = (effects[effect] ?? 0) + bonus;
  }
  const improved = {
    ...state,
    points: state.points - next.cost,
    upgrades: [...state.upgrades, next.id],
    effects,
    jumps: state.jumps + addJumps,
  };
  return { ...improved, charge: Math.min(capacity(improved), state.charge + instantCharge) };
}

export function score(state) {
  const { turnLimit } = SCENARIOS[state.scenarioId];
  const bonus = outcome(state) === 'win' ? (turnLimit - state.turn) * 50 + state.charge * 10 : 0;
  return state.occupied.length * 100 + bonus;
}
