import { outcome, score } from './planet.js';
import { DEFAULT_DIFFICULTY, DIFFICULTIES, SCENARIOS } from './planet-scenarios.js';

const KEY = 'bioschool.planet.records.v1';
const LIMIT = 5;

function browserStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function compare(a, b) {
  return b.score - a.score || a.turns - b.turns || b.sectors - a.sectors;
}

function ranked(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.filter((entry) => [entry?.score, entry?.turns, entry?.sectors]
    .every((value) => Number.isSafeInteger(value) && value >= 0))
    .sort(compare)
    .slice(0, LIMIT);
}

function groups(saved) {
  if (Array.isArray(saved)) return { [DEFAULT_DIFFICULTY]: saved };
  return saved && typeof saved === 'object' ? saved : {};
}

export function createPlanetRecords(storage = browserStorage()) {
  let memory = {};

  function read() {
    if (!storage) return memory;
    let raw;
    try {
      raw = storage.getItem(KEY);
    } catch {
      storage = null;
      return memory;
    }
    try {
      const saved = JSON.parse(raw ?? '{}');
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    } catch {
      return {};
    }
  }

  return {
    get(scenarioId, difficultyId = DEFAULT_DIFFICULTY) {
      if (!Object.hasOwn(SCENARIOS, scenarioId) || !Object.hasOwn(DIFFICULTIES, difficultyId)) return [];
      return ranked(groups(read()[scenarioId])[difficultyId]);
    },
    add(state) {
      if (outcome(state) !== 'win') return false;
      const { scenarioId, difficultyId, turn, occupied } = state;
      const entry = { score: score(state), turns: turn, sectors: occupied.length };
      const saved = read();
      const group = groups(saved[scenarioId]);
      const top = ranked([...ranked(group[difficultyId]), entry]);
      if (!top.includes(entry)) return false;
      memory = { ...saved, [scenarioId]: { ...group, [difficultyId]: top } };
      try {
        storage?.setItem(KEY, JSON.stringify(memory));
      } catch {
        storage = null;
      }
      return true;
    },
  };
}
