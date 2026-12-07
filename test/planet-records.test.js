import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlanetRecords } from '../js/models/planet-records.js';
import { begin, capture, newGame, recharge } from '../js/models/planet.js';

function beaconWin(wait = 0) {
  let state = begin(newGame('beacons'), 'C');
  state = capture(capture(state, 'D'), 'J');
  state = recharge(recharge(state));
  for (let i = 0; i < wait; i++) state = recharge(state);
  return capture(state, 'H', true);
}

test('рекорды сохраняют пять лучших побед для каждого сценария', () => {
  const stored = new Map();
  const storage = {
    getItem: (key) => stored.get(key),
    setItem: (key, value) => stored.set(key, value),
  };
  const records = createPlanetRecords(storage);
  for (const wait of [2, 1, 0, 2, 2, 0]) records.add(beaconWin(wait));
  records.add(begin(newGame('beacons'), 'H'));
  const reloaded = createPlanetRecords(storage);
  assert.equal(reloaded.get('beacons').length, 5);
  assert.deepEqual(reloaded.get('beacons').map(({ turns }) => turns), [5, 5, 6, 7, 7]);
  assert.deepEqual(reloaded.get('world'), []);
});

test('таблица работает в текущей вкладке, если браузер заблокировал хранилище', () => {
  const storage = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
  };
  const records = createPlanetRecords(storage);
  records.add(beaconWin());
  assert.equal(records.get('beacons').length, 1);
});

test('старые результаты читаются на обычной сложности и сохраняются рядом с новыми', () => {
  const old = [{ score: 500, turns: 5, sectors: 4 }];
  let saved = JSON.stringify({ beacons: old });
  const storage = {
    getItem: () => saved,
    setItem: (key, value) => { saved = value; },
  };
  const records = createPlanetRecords(storage);
  let easy = begin(newGame('beacons', 'easy'), 'C');
  easy = capture(capture(easy, 'D'), 'J');
  easy = capture(recharge(easy), 'H', true);
  records.add(easy);
  assert.equal(records.get('beacons', 'easy').length, 1);
  assert.deepEqual(records.get('beacons', 'normal'), old);
  assert.deepEqual(records.get('beacons', 'hard'), []);
});
