import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute } from '../js/router.js';
import {
  SECTORS, newGame, begin, moveInfo, capture, recharge, outcome, buyUpgrade, upgradeOptions, score,
} from '../js/models/planet.js';
import { SCENARIOS } from '../js/models/planet-scenarios.js';

test('обе игры открываются по своим адресам', () => {
  assert.equal(parseRoute('#/models/planet').name, 'planet');
  assert.equal(parseRoute('#/models/outbreak').name, 'outbreak');
});

test('начальный сектор свободный, а обычный ход требует связи и заряда', () => {
  const empty = newGame();
  assert.equal(capture(empty, 'A'), empty);
  const started = begin(empty, 'A');
  assert.deepEqual(started.occupied, ['A']);
  assert.equal(started.turn, 0);
  assert.equal(begin(started, 'F'), started);
  assert.equal(moveInfo(started, 'F').available, false);
  assert.equal(capture(started, 'F'), started);
  assert.equal(moveInfo(started, 'B').available, true);
  const advanced = capture(started, 'B');
  assert.deepEqual(advanced.occupied, ['A', 'B']);
  assert.equal(advanced.turn, 1);
  assert.equal(advanced.charge, 3);
  assert.equal(advanced.points, 2);
  assert.equal(score(advanced), 200);
});

test('рывок расходует отдельную возможность и не требует связи', () => {
  let state = begin(newGame(), 'A');
  assert.equal(moveInfo(state, 'F', true).available, true);
  state = capture(state, 'F', true);
  assert.equal(state.jumps, 0);
  assert.equal(state.charge, 1);
  assert.deepEqual(moveInfo(state, 'C'), { available: false, cost: 2, reason: 'Не хватает заряда.' });
  assert.equal(capture(state, 'E', true), state);
});

test('последний ход может принести победу, а неполный охват завершает игру', () => {
  let state = begin(newGame(), 'A');
  const actions = ['B', 'E', 'C', 'F', null, 'G', 'H', null, 'I', 'J', null, 'D'];
  for (const target of actions) state = target ? capture(state, target) : recharge(state);
  assert.equal(state.turn, SCENARIOS.world.turnLimit);
  assert.equal(state.occupied.length, SECTORS.length);
  assert.equal(outcome(state), 'win');
  assert.equal(score(state), 1010);
  assert.equal(recharge(state), state);
  assert.equal(buyUpgrade(state, 'charge'), state);

  state = begin(newGame(), 'A');
  for (let i = 0; i < SCENARIOS.world.turnLimit; i++) state = recharge(state);
  assert.equal(outcome(state), 'loss');
  assert.equal(capture(state, 'B'), state);
});

test('очки развития покупают улучшение, не расходуя ход и итоговый счёт', () => {
  const started = begin(newGame(), 'A');
  assert.equal(buyUpgrade(started, 'charge'), started);
  const earned = capture(started, 'B');
  const developed = buyUpgrade(earned, 'charge');
  assert.deepEqual(developed.upgrades, ['reserve']);
  assert.equal(developed.points, 0);
  assert.equal(developed.turn, earned.turn);
  assert.equal(score(developed), score(earned));
  assert.equal(recharge(developed).charge, 6);
  assert.equal(buyUpgrade(developed, 'charge'), developed);
});

test('резонанс снижает цену сектора, связанного с двумя занятыми секторами', () => {
  let state = begin(newGame(), 'A');
  for (const id of ['B', 'E', 'G']) state = capture(state, id);
  assert.equal(moveInfo(state, 'H').cost, 2);
  state = buyUpgrade(state, 'resonance');
  assert.equal(moveInfo(state, 'H').cost, 1);
  assert.equal(moveInfo(state, 'C').cost, 2);
});

test('выбор второго уровня исключает соседнее улучшение той же ветки', () => {
  let state = begin(newGame(), 'A');
  for (const id of ['B', 'E', 'C', 'F', 'G']) state = capture(recharge(state), id);
  assert.equal(state.points, 6);
  state = buyUpgrade(state, 'jump');
  assert.equal(moveInfo(state, 'H', true).cost, 2);
  state = capture(state, 'H', true);
  assert.equal(state.jumps, 0);
  assert.deepEqual(upgradeOptions(state, 'jump').map(({ id }) => id), ['two-jumps', 'charged-jump']);
  const second = buyUpgrade(state, 'jump', 'two-jumps');
  assert.equal(second.jumps, 2);
  assert.equal(buyUpgrade(second, 'jump', 'charged-jump'), second);
  const alternative = buyUpgrade(state, 'jump', 'charged-jump');
  assert.equal(alternative.jumps, 1);
  assert.equal(upgradeOptions(alternative, 'jump').length, 0);
});

test('в сценарии маяков достаточно трёх отмеченных секторов', () => {
  let state = begin(newGame('beacons'), 'C');
  state = capture(state, 'D');
  state = capture(state, 'J');
  assert.equal(outcome(state), null);
  state = recharge(state);
  state = capture(recharge(state), 'H', true);
  assert.equal(outcome(state), 'win');
  assert.equal(state.occupied.length, 4);
});

test('у «Люмена» отдельная цель и ветки, а переход открывается улучшением', () => {
  let state = begin(newGame('colony'), 'B');
  assert.equal(state.jumps, 0);
  assert.equal(upgradeOptions(state, 'jump')[0].name, 'Портал');
  state = capture(state, 'E');
  assert.equal(buyUpgrade(state, 'jump', 'short-jump'), state);
  state = buyUpgrade(state, 'jump', 'portal');
  assert.equal(state.jumps, 1);
  for (const id of ['C', 'F', 'G', 'H', 'I']) state = capture(recharge(state), id);
  assert.equal(outcome(state), 'loss');

  state = begin(newGame('colony'), 'B');
  for (const id of ['E', 'C', 'F', 'G', 'H', 'I']) {
    if (!moveInfo(state, id).available) state = recharge(state);
    state = capture(state, id);
  }
  assert.equal(state.occupied.length, 7);
  assert.equal(outcome(state), 'win');
});
