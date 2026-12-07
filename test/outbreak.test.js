import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute } from '../js/router.js';
import {
  DISTRICTS, SCENARIOS, MAX_ROUNDS, startOutbreak, protectDistrict, advanceOutbreak,
} from '../js/models/outbreak.js';

test('игру можно открыть по отдельному адресу раздела «Модели»', () => {
  assert.deepEqual(parseRoute('#/models/outbreak'), { name: 'outbreak', params: {} });
  assert.deepEqual(parseRoute('#/models'), { name: 'models', params: {} });
});

test('за раунд передача проходит только по связям из новых очагов', () => {
  const state = startOutbreak('air');
  const next = advanceOutbreak(state);
  assert.deepEqual(next.frontier, ['north', 'center']);
  assert.deepEqual(state.affected, ['school']);
  assert.deepEqual(next.history, [{ affected: 1, baseline: 1 }, { affected: 3, baseline: 3 }]);
});

test('защита бережёт выбранные районы и не меняет контрольный прогон', () => {
  let state = startOutbreak('air');
  state = protectDistrict(state, 'north');
  state = protectDistrict(state, 'center');
  for (let i = 0; i < MAX_ROUNDS; i++) state = advanceOutbreak(state);
  assert.deepEqual(state.affected, ['school']);
  assert.deepEqual(state.history.at(-1), { affected: 1, baseline: DISTRICTS.length });
  assert.equal(advanceOutbreak(state), state);
});

test('жетоны нельзя потратить повторно, на очаг или после окончания', () => {
  let state = startOutbreak('air');
  assert.equal(protectDistrict(state, 'school'), state);
  assert.equal(protectDistrict(state, 'unknown'), state);
  state = protectDistrict(state, 'north');
  assert.equal(protectDistrict(state, 'north'), state);
  state = protectDistrict(state, 'park');
  assert.equal(protectDistrict(state, 'river'), state);

  state = startOutbreak('air');
  for (let i = 0; i < MAX_ROUNDS; i++) state = advanceOutbreak(state);
  assert.equal(protectDistrict(state, 'river'), state);
});

test('у трёх сценариев разные пути передачи и достижимая цель', () => {
  assert.equal(Object.keys(SCENARIOS).length, 3);
  const districts = DISTRICTS.map(({ id }) => id);
  for (const [id, scenario] of Object.entries(SCENARIOS)) {
    assert.ok(districts.includes(scenario.origin));
    assert.match(scenario.source, /^https:\/\/www\.cdc\.gov\//);
    for (const [a, b] of scenario.links) {
      assert.ok(districts.includes(a) && districts.includes(b) && a !== b);
    }

    let best = DISTRICTS.length;
    for (const a of districts) {
      for (const b of districts) {
        let state = protectDistrict(protectDistrict(startOutbreak(id), a), b);
        for (let i = 0; i < MAX_ROUNDS; i++) state = advanceOutbreak(state);
        best = Math.min(best, state.affected.length);
        assert.ok(state.history.at(-1).baseline > scenario.goal);
      }
    }
    assert.ok(best <= scenario.goal, id);
  }
});
