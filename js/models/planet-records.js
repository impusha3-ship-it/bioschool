import { outcome, score } from './planet.js';
import { SCENARIOS } from './planet-scenarios.js';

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
    get(scenarioId) {
      return Object.hasOwn(SCENARIOS, scenarioId) ? ranked(read()[scenarioId]) : [];
    },
    add(state) {
      if (outcome(state) !== 'win') return false;
      const { scenarioId, turn, occupied } = state;
      const entry = { score: score(state), turns: turn, sectors: occupied.length };
      const saved = read();
      const top = ranked([...ranked(saved[scenarioId]), entry]);
      if (!top.includes(entry)) return false;
      memory = { ...saved, [scenarioId]: top };
      try {
        storage?.setItem(KEY, JSON.stringify(memory));
      } catch {
        storage = null;
      }
      return true;
    },
  };
}
