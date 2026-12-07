import { el } from '../ui/dom.js';
import { createPlanetMap } from '../ui/planet-map.js';
import {
  SECTORS, TURN_LIMIT, MAX_CHARGE, UPGRADES, newGame, begin, capture, recharge, rechargeAmount,
  moveInfo, neighborsOf, nextUpgrade, buyUpgrade, outcome, score,
} from '../models/planet.js';

export function renderPlanetPage() {
  let state = newGame();
  let selected = 'A';
  let jumping = false;

  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const drawMap = createPlanetMap(canvas);
  const sectorButtons = SECTORS.map(({ id, x, y }) => {
    const node = el('button', { type: 'button', class: 'planet__sector' }, id);
    node.style.setProperty('--x', x + '%');
    node.style.setProperty('--y', y + '%');
    node.addEventListener('click', () => {
      selected = id;
      update();
    });
    return { id, node };
  });

  const occupiedTotal = el('strong');
  const turns = el('strong');
  const charge = el('strong');
  const scoreTotal = el('strong');
  const coverage = el('progress', { max: SECTORS.length, 'aria-label': 'Захвачено секторов Земли' });
  const sectorTitle = el('h2');
  const connections = el('p', { class: 'planet__connections' });
  const cost = el('p', { class: 'planet__cost' });
  const status = el('p', { class: 'planet__status', role: 'status' },
    'Выбери начальный сектор на карте. Он достанется тебе бесплатно.');
  const take = el('button', { class: 'planet__primary', type: 'button' });
  const wait = el('button', { class: 'planet__tool', type: 'button' });
  const jump = el('button', { class: 'planet__tool', type: 'button' }, 'Рывок');
  const reset = el('button', { class: 'planet__reset', type: 'button' }, 'Начать заново');
  const tools = el('div', { class: 'planet__tools' }, [wait, jump]);

  const development = el('h2', { tabindex: '-1' }, 'Развитие «Эха»');
  const developmentBalance = el('strong');
  const developmentStatus = el('p', { class: 'planet__development-status', role: 'status' });
  const showDevelopment = el('button', { class: 'planet__development-link', type: 'button' });
  showDevelopment.addEventListener('click', () => development.focus());

  const upgradeCards = Object.entries(UPGRADES).map(([id, branch]) => {
    const heading = el('h3', { tabindex: '-1' }, [
      el('span', { 'aria-hidden': 'true' }, branch.mark), branch.name,
    ]);
    const rank = el('span', { class: 'planet__rank' });
    const purchase = el('button', { type: 'button' });
    purchase.addEventListener('click', () => {
      const next = nextUpgrade(state, id);
      const improved = buyUpgrade(state, id);
      if (improved === state) return;
      state = improved;
      developmentStatus.textContent = 'Получено улучшение «' + next.name + '».';
      update();
      if (purchase.disabled) heading.focus();
    });
    const levels = branch.levels.map((level) => el('li', {}, [
      el('strong', {}, level.name),
      el('p', {}, level.detail),
    ]));
    const card = el('article', { class: 'planet__upgrade' }, [
      el('header', {}, [heading, rank]),
      el('ol', {}, levels),
      purchase,
    ]);
    return { id, branch, rank, purchase, levels, card };
  });

  function updateDevelopment(finished) {
    developmentBalance.textContent = state.points;
    showDevelopment.textContent = 'Развитие · ' + state.points + ' очк. →';
    for (const { id, branch, rank, purchase, levels } of upgradeCards) {
      const current = state.upgrades[id];
      const next = nextUpgrade(state, id);
      rank.textContent = current + ' / ' + branch.levels.length;
      purchase.disabled = Boolean(finished) || !next || state.points < next.cost;
      purchase.textContent = next ? 'Открыть за ' + next.cost + ' очк.' : 'Ветка изучена';
      if (next) purchase.setAttribute('aria-label', 'Открыть «' + next.name + '» за ' + next.cost + ' очк.');
      else purchase.removeAttribute('aria-label');
      levels.forEach((level, index) => {
        level.dataset.level = index < current ? 'learned' : index === current ? 'next' : 'locked';
      });
    }
  }

  function update() {
    const started = state.occupied.length > 0;
    const finished = outcome(state);
    const move = moveInfo(state, selected, jumping);
    const activeSector = SECTORS.find(({ id }) => id === selected);
    occupiedTotal.textContent = state.occupied.length + ' / ' + SECTORS.length;
    turns.textContent = String(TURN_LIMIT - state.turn);
    charge.textContent = state.charge + ' / ' + MAX_CHARGE;
    scoreTotal.textContent = score(state);
    coverage.value = state.occupied.length;
    sectorTitle.textContent = 'Сектор ' + selected;
    connections.textContent = 'Связи · ' + neighborsOf(selected).join(', ');
    const price = move.cost === undefined ? '' : 'Цена · ' + move.cost + ' ⟡';
    cost.textContent = !started ? 'Старт бесплатно · обычная цена ' + activeSector.cost
      : finished ? 'Партия завершена.'
        : [price, move.reason].filter(Boolean).join(' · ');
    take.textContent = !started ? 'Начать в секторе ' + selected
      : jumping ? 'Рывок в сектор ' + selected : 'Захватить сектор ' + selected;
    take.disabled = started && !move.available;
    tools.hidden = !started;
    wait.disabled = Boolean(finished);
    const gain = rechargeAmount(state);
    wait.textContent = gain ? 'Накопить +' + gain : 'Пропустить ход';
    jump.disabled = state.jumps === 0 || Boolean(finished);
    jump.textContent = state.jumps === 0 ? 'Рывок потрачен' : state.jumps === 1 ? 'Рывок' : 'Рывок ×' + state.jumps;
    jump.setAttribute('aria-pressed', String(jumping));
    for (const { id, node } of sectorButtons) {
      const claimed = state.occupied.includes(id);
      const available = moveInfo(state, id, jumping).available;
      node.dataset.status = claimed ? 'occupied' : available ? 'available' : 'neutral';
      node.setAttribute('aria-pressed', String(id === selected));
      node.setAttribute('aria-label', 'Сектор ' + id + (claimed ? ', захвачен' : available ? ', доступен' : ''));
      node.setAttribute('aria-description', 'Связи: ' + neighborsOf(id).join(', '));
    }
    drawMap(state);
    updateDevelopment(finished);
  }

  function finishMove(message) {
    const result = outcome(state);
    status.textContent = result === 'win' ? 'Победа! «Эхо» захватило все секторы Земли. Итоговый счёт ' + score(state) + '.'
      : result === 'loss' ? 'Ходы закончились. Захвачено ' + state.occupied.length + ' из ' + SECTORS.length + ' секторов.'
        : message;
    update();
    if (result) reset.focus();
  }

  take.addEventListener('click', () => {
    const starting = !state.occupied.length;
    state = starting ? begin(state, selected) : capture(state, selected, jumping);
    jumping = false;
    finishMove('Сектор ' + selected + ' захвачен. +1 очко развития.');
    if (!outcome(state)) sectorButtons.find(({ id }) => id === selected).node.focus();
  });
  wait.addEventListener('click', () => {
    const gain = rechargeAmount(state);
    state = recharge(state);
    finishMove(gain ? 'Получено зарядов · ' + gain + '.' : 'Ход пропущен.');
  });
  jump.addEventListener('click', () => {
    jumping = !jumping;
    status.textContent = jumping
      ? 'Для рывка выбери любой свободный сектор.'
      : 'Рывок отменён. Он всё ещё доступен.';
    update();
  });
  reset.addEventListener('click', () => {
    state = newGame();
    selected = 'A';
    jumping = false;
    developmentStatus.textContent = '';
    status.textContent = 'Новая партия. Выбери начальный сектор.';
    update();
    sectorButtons[0].node.focus();
  });

  const panel = el('section', { class: 'planet__panel', 'aria-label': 'Управление болезнью' }, [
    el('dl', { class: 'planet__totals' }, [
      el('div', {}, [el('dt', {}, 'Захвачено'), el('dd', {}, occupiedTotal)]),
      el('div', {}, [el('dt', {}, 'Ходов'), el('dd', {}, turns)]),
      el('div', {}, [el('dt', {}, 'Заряд'), el('dd', {}, charge)]),
    ]),
    coverage,
    el('div', { class: 'planet__selection' }, [sectorTitle, connections, cost, take, tools]),
    status,
    showDevelopment,
    reset,
  ]);
  update();

  return el('section', { class: 'planet' }, [
    el('a', { class: 'planet__back', href: '#/models' }, '← Модели'),
    el('header', { class: 'planet__header' }, [
      el('div', {}, [
        el('h1', {}, 'Эхо Земли'),
        el('p', {}, 'Ты управляешь фантастической болезнью «Эхо». Захвати все секторы Земли за ' + TURN_LIMIT + ' ходов.'),
      ]),
      el('div', { class: 'planet__score' }, [el('span', {}, 'Счёт партии'), scoreTotal]),
    ]),
    el('div', { class: 'planet__board' }, [
      el('div', { class: 'planet__map' }, [
        el('div', { class: 'planet__plot', role: 'group', 'aria-label': 'Секторы Земли' },
          [canvas, ...sectorButtons.map(({ node }) => node)]),
        el('div', { class: 'planet__legend' }, [
          el('span', { 'data-status': 'occupied' }, 'Захвачен'),
          el('span', { 'data-status': 'available' }, 'Доступен'),
          el('span', { 'data-status': 'neutral' }, 'Свободен'),
        ]),
      ]),
      panel,
    ]),
    el('section', { class: 'planet__development' }, [
      el('header', {}, [
        el('div', {}, [
          development,
          el('p', {}, 'Каждый захваченный сектор приносит 1 очко развития. Улучшения не тратят ходы.'),
        ]),
        el('p', { class: 'planet__balance' }, ['Очки развития ', developmentBalance]),
      ]),
      el('div', { class: 'planet__branches' }, upgradeCards.map(({ card }) => card)),
      developmentStatus,
    ]),
    el('details', { class: 'planet__rules' }, [
      el('summary', {}, 'Правила игры'),
      el('p', {}, 'Начальный сектор бесплатный. Дальше можно захватить сектор, соединённый с уже захваченным. Захват стоит от 1 до 3 зарядов и сразу возвращает 1 заряд.'),
      el('p', {}, 'В начале накопление даёт до 2 зарядов за ход. Рывок позволяет занять любой свободный сектор за его обычную цену плюс 1 заряд. Улучшения меняют эти правила.'),
      el('p', {}, 'Каждый захваченный сектор приносит 100 очков счёта. За победу добавляется 50 за каждый оставшийся ход и 10 за каждый оставшийся заряд.'),
      el('p', {}, 'Секторы, связи и заряд — условные правила фантастической игры.'),
    ]),
  ]);
}
