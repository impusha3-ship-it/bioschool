import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute } from '../js/router.js';
import {
  SECTORS, TURN_LIMIT, newGame, begin, moveInfo, capture, recharge, outcome, buyUpgrade, score,
} from '../js/models/planet.js';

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
  assert.equal(state.turn, TURN_LIMIT);
  assert.equal(state.occupied.length, SECTORS.length);
  assert.equal(outcome(state), 'win');
  assert.equal(score(state), 1010);
  assert.equal(recharge(state), state);
  assert.equal(buyUpgrade(state, 'charge'), state);

  state = begin(newGame(), 'A');
  for (let i = 0; i < TURN_LIMIT; i++) state = recharge(state);
  assert.equal(outcome(state), 'loss');
  assert.equal(capture(state, 'B'), state);
});

test('очки развития покупают улучшение, не расходуя ход и итоговый счёт', () => {
  const started = begin(newGame(), 'A');
  assert.equal(buyUpgrade(started, 'charge'), started);
  const earned = capture(started, 'B');
  const developed = buyUpgrade(earned, 'charge');
  assert.equal(developed.upgrades.charge, 1);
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

test('ветка рывка убирает надбавку и даёт дополнительный рывок на втором уровне', () => {
  let state = begin(newGame(), 'A');
  for (const id of ['B', 'E', 'C', 'F', 'G']) state = capture(recharge(state), id);
  assert.equal(state.points, 6);
  state = buyUpgrade(state, 'jump');
  assert.equal(moveInfo(state, 'H', true).cost, 2);
  state = capture(state, 'H', true);
  assert.equal(state.jumps, 0);
  state = buyUpgrade(state, 'jump');
  assert.equal(state.upgrades.jump, 2);
  assert.equal(state.jumps, 1);
  assert.equal(buyUpgrade(state, 'jump'), state);
});
