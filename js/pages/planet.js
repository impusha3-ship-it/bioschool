import { el } from '../ui/dom.js';
import { createPlanetMap } from '../ui/planet-map.js';
import { DEFAULT_DIFFICULTY, DEFAULT_SCENARIO, DIFFICULTIES, SCENARIOS } from '../models/planet-scenarios.js';
import { createPlanetRecords } from '../models/planet-records.js';
import {
  SECTORS, newGame, begin, capture, capacity, recharge, rechargeAmount,
  moveInfo, neighborsOf, upgradeOptions, buyUpgrade, guardedSector, turnLimit, outcome, score,
} from '../models/planet.js';

const records = createPlanetRecords();

export function renderPlanetPage() {
  let state;
  let selected = 'A';
  let jumping = false;
  const page = el('section', { class: 'planet' });
  const goal = el('p');
  const targetLegend = el('span', { 'data-target': 'true' }, 'Цель');
  const difficultyHint = el('p', { class: 'planet__difficulty-hint' });
  const difficultyButtons = Object.entries(DIFFICULTIES).map(([id, difficulty]) => {
    const node = el('button', { type: 'button', class: 'planet__difficulty' }, difficulty.name);
    node.addEventListener('click', () => {
      if (state.difficultyId !== id) startScenario(state.scenarioId, id);
    });
    return { id, node };
  });
  const scenarioButtons = Object.entries(SCENARIOS).map(([id, scenario]) => {
    const node = el('button', { type: 'button', class: 'planet__scenario' }, [
      el('strong', {}, scenario.name),
      el('span', {}, scenario.agent),
    ]);
    node.addEventListener('click', () => {
      if (state.scenarioId !== id) startScenario(id, state.difficultyId);
    });
    return { id, node };
  });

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
  const scoreLabel = el('span');
  const coverage = el('progress', { max: SECTORS.length, 'aria-label': 'Захвачено секторов Земли' });
  const defenseTitle = el('strong');
  const defenseCount = el('span');
  const defenseBar = el('progress');
  const defenseNote = el('p');
  const targetProgress = el('p', { class: 'planet__target-progress' });
  const sectorTitle = el('h2');
  const connections = el('p', { class: 'planet__connections' });
  const cost = el('p', { class: 'planet__cost' });
  const payoff = el('p', { class: 'planet__payoff' });
  const status = el('p', { class: 'planet__status', role: 'status' });
  const take = el('button', { class: 'planet__primary', type: 'button' });
  const wait = el('button', { class: 'planet__tool', type: 'button' });
  const jump = el('button', { class: 'planet__tool', type: 'button' }, 'Рывок');
  const reset = el('button', { class: 'planet__reset', type: 'button' }, 'Начать заново');
  const tools = el('div', { class: 'planet__tools' }, [wait, jump]);

  const development = el('h2', { tabindex: '-1' });
  const developmentBalance = el('strong');
  const developmentStatus = el('p', { class: 'planet__development-status', role: 'status' });
  const showDevelopment = el('button', { class: 'planet__development-link', type: 'button' });
  showDevelopment.addEventListener('click', () => development.focus());

  const recordsFilter = el('select', { 'aria-label': 'Сценарий для таблицы рекордов' },
    Object.entries(SCENARIOS).map(([id, { name }]) => el('option', { value: id }, name)));
  const difficultyFilter = el('select', { 'aria-label': 'Сложность для таблицы рекордов' },
    Object.entries(DIFFICULTIES).map(([id, { name }]) => el('option', { value: id }, name)));
  const recordsHeading = el('h2', { id: 'planet-records-title', tabindex: '-1' }, 'Личные рекорды');
  const showRecords = el('button', { class: 'planet__reset', type: 'button' }, 'Рекорды');
  showRecords.addEventListener('click', () => recordsHeading.focus());
  const recordsBody = el('tbody');
  const recordsTable = el('table', {}, [
    el('thead', {}, el('tr', {}, ['Место', 'Очки', 'Ходы', 'Секторы']
      .map((label) => el('th', { scope: 'col' }, label)))),
    recordsBody,
  ]);
  const emptyRecords = el('p', { class: 'planet__records-empty' },
    'Здесь появятся лучшие результаты после первой победы.');

  function updateRecords() {
    const entries = records.get(recordsFilter.value, difficultyFilter.value);
    recordsTable.hidden = entries.length === 0;
    emptyRecords.hidden = entries.length > 0;
    recordsBody.replaceChildren(...entries.map((entry, index) => el('tr', {}, [
      el('th', { scope: 'row' }, String(index + 1)),
      ...[entry.score, entry.turns, entry.sectors].map((value) => el('td', {}, String(value))),
    ])));
  }
  recordsFilter.addEventListener('change', updateRecords);
  difficultyFilter.addEventListener('change', updateRecords);

  const branchesPanel = el('div', { class: 'planet__branches' });
  let upgradeCards = [];

  function renderBranches(branches) {
    const revealOnPurchase = state.scenarioId !== 'colony';
    upgradeCards = Object.entries(branches).map(([id, branch]) => {
      const heading = el('h3', { tabindex: '-1' }, [
        el('span', { 'aria-hidden': 'true' }, branch.mark), branch.name,
      ]);
      const rank = el('span', { class: 'planet__rank' });
      const choices = [branch.opening, ...branch.forks].map((option) => {
        const purchase = el('button', { type: 'button' });
        const fact = el('p', { class: 'planet__fact', hidden: revealOnPurchase, tabindex: '-1' }, option.fact);
        const row = el('div', { class: 'planet__choice' }, [
          el('strong', {}, option.name),
          el('p', { class: 'planet__effect' }, 'В игре · ' + option.detail),
          fact,
          purchase,
        ]);
        purchase.addEventListener('click', () => {
          const improved = buyUpgrade(state, id, option.id);
          if (improved === state) return;
          state = improved;
          developmentStatus.textContent = 'Получено улучшение «' + option.name + '».';
          update();
          (revealOnPurchase ? fact : heading).focus();
        });
        return { purchase, row, option, fact };
      });
      const card = el('article', { class: 'planet__upgrade' }, [
        el('header', {}, [heading, rank]),
        choices[0].row,
        el('div', { class: 'planet__forks', role: 'group', 'aria-label': 'Выбор второго уровня' }, [
          el('p', {}, 'Уровень 2 · выбери одно'),
          ...choices.slice(1).map(({ row }) => row),
        ]),
      ]);
      return { id, rank, choices, card, revealOnPurchase };
    });
    branchesPanel.replaceChildren(...upgradeCards.map(({ card }) => card));
  }

  function updateDevelopment(finished) {
    developmentBalance.textContent = state.points;
    showDevelopment.textContent = 'Развитие · ' + state.points + ' очк. →';
    for (const { id, rank, choices, revealOnPurchase } of upgradeCards) {
      const options = upgradeOptions(state, id);
      const level = choices.filter(({ option }) => state.upgrades.includes(option.id)).length;
      rank.textContent = level + ' / 2';
      for (const { option, purchase, row, fact } of choices) {
        const learned = state.upgrades.includes(option.id);
        const available = options.includes(option);
        fact.hidden = revealOnPurchase && !learned;
        row.dataset.level = learned ? 'learned' : available ? 'next' : 'locked';
        purchase.disabled = Boolean(finished) || !available || state.points < option.cost;
        purchase.textContent = learned ? 'Куплено' : level === 2 ? 'Выбран другой вариант' : 'Открыть за ' + option.cost + ' очк.';
        purchase.setAttribute('aria-label', '«' + option.name + '» · ' + purchase.textContent);
      }
    }
  }

  function update() {
    const scenario = SCENARIOS[state.scenarioId];
    const difficulty = DIFFICULTIES[state.difficultyId];
    const started = state.occupied.length > 0;
    const finished = outcome(state);
    const move = moveInfo(state, selected, jumping);
    const activeSector = SECTORS.find(({ id }) => id === selected);
    const limit = turnLimit(state);
    const guarded = guardedSector(state);
    occupiedTotal.textContent = state.occupied.length + ' / ' + SECTORS.length;
    turns.textContent = String(limit - state.turn);
    charge.textContent = state.charge + ' / ' + capacity(state);
    scoreTotal.textContent = score(state);
    scoreLabel.textContent = 'Счёт партии' + (difficulty.multiplier > 1 ? ' ×' + difficulty.multiplier : '');
    coverage.value = state.occupied.length;
    defenseBar.max = limit;
    defenseBar.value = state.turn;
    defenseBar.setAttribute('aria-label', defenseTitle.textContent);
    defenseCount.textContent = state.turn + ' / ' + limit;
    const untilGuard = difficulty.guardEvery - state.turn % difficulty.guardEvery;
    const nextDefense = state.turn + untilGuard < limit
      ? 'Ходов до возможного усиления · ' + untilGuard : 'Подходит срок завершения разработки.';
    defenseNote.textContent = finished ? 'Прогресс на момент завершения партии.'
      : guarded ? 'Защита сектора ' + guarded + ' в этом ходу · цена +1 заряд.'
        : nextDefense;
    const reached = scenario.targets.filter((id) => state.occupied.includes(id)).length;
    targetProgress.hidden = scenario.targets.length === 0;
    targetProgress.textContent = 'Целевые секторы · ' + reached + ' / ' + scenario.targets.length;
    sectorTitle.textContent = 'Сектор ' + selected;
    connections.textContent = 'Связи · ' + neighborsOf(selected).join(', ');
    const price = move.cost === undefined ? '' : 'Цена · ' + move.cost + ' ⟡' + (selected === guarded ? ' с защитой' : '');
    cost.textContent = !started ? 'Старт бесплатно · обычная цена ' + activeSector.cost
      : finished ? 'Партия завершена.'
        : [price, move.reason].filter(Boolean).join(' · ');
    payoff.textContent = move.available ? 'Возврат +' + move.reward + ' ⟡ · развитие +' + move.points : '';
    take.textContent = !started ? 'Начать в секторе ' + selected
      : jumping ? 'Рывок в сектор ' + selected : 'Захватить сектор ' + selected;
    take.disabled = started && !move.available;
    tools.hidden = !started;
    wait.disabled = Boolean(finished);
    const gain = rechargeAmount(state);
    wait.textContent = gain ? 'Накопить +' + gain : 'Пропустить ход';
    jump.disabled = state.jumps === 0 || Boolean(finished);
    jump.hidden = scenario.jumps === 0;
    jump.textContent = state.jumps ? 'Рывок' : 'Рывок потрачен';
    jump.setAttribute('aria-pressed', String(jumping));
    for (const { id, node } of sectorButtons) {
      const claimed = state.occupied.includes(id);
      const available = moveInfo(state, id, jumping).available;
      const target = scenario.targets.includes(id);
      node.dataset.status = claimed ? 'occupied' : available ? 'available' : 'neutral';
      node.dataset.target = String(target);
      node.dataset.guard = String(id === guarded);
      node.setAttribute('aria-pressed', String(id === selected));
      const stateLabel = claimed ? ', захвачен' : available ? ', доступен' : '';
      node.setAttribute('aria-label', 'Сектор ' + id + stateLabel + (target ? ', цель' : '') + (id === guarded ? ', под защитой' : ''));
      node.setAttribute('aria-description', 'Связи: ' + neighborsOf(id).join(', '));
    }
    drawMap(state);
    updateDevelopment(finished);
  }

  function finishMove(message) {
    const result = outcome(state);
    if (result) status.dataset.result = result;
    if (result === 'win') {
      const saved = records.add(state);
      recordsFilter.value = state.scenarioId;
      difficultyFilter.value = state.difficultyId;
      updateRecords();
      status.textContent = 'Победа! Итоговый счёт ' + score(state) + '.' + (saved ? ' Результат в таблице рекордов.' : '');
    } else {
      status.textContent = result === 'loss'
        ? (state.scenarioId === 'colony'
          ? 'Поражение. Планета запустила программу защиты.'
          : 'Поражение. Вакцина готова, и планета сдержала вспышку.')
        : message;
    }
    update();
    if (result) reset.focus();
  }

  take.addEventListener('click', () => {
    const starting = !state.occupied.length;
    const previousPoints = state.points;
    state = starting ? begin(state, selected) : capture(state, selected, jumping);
    jumping = false;
    finishMove('Сектор ' + selected + ' захвачен. Очки развития +' + (state.points - previousPoints) + '.');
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
  function startScenario(scenarioId, difficultyId) {
    const scenario = SCENARIOS[scenarioId];
    state = newGame(scenarioId, difficultyId);
    selected = 'A';
    jumping = false;
    page.dataset.scenario = scenarioId;
    goal.textContent = difficultyId === 'hard' ? scenario.hard?.goal ?? scenario.goal : scenario.goal;
    defenseTitle.textContent = scenarioId === 'colony' ? 'Программа защиты' : 'Разработка вакцины';
    difficultyHint.textContent = DIFFICULTIES[difficultyId].detail;
    development.textContent = scenarioId === 'colony' ? 'Развитие «Люмена»' : 'Развитие «Эха»';
    targetLegend.hidden = !scenario.targets.length;
    for (const { id, node } of scenarioButtons) {
      node.setAttribute('aria-pressed', String(id === scenarioId));
    }
    for (const { id, node } of difficultyButtons) {
      node.setAttribute('aria-pressed', String(id === difficultyId));
    }
    developmentStatus.textContent = '';
    delete status.dataset.result;
    status.textContent = 'Выбери начальный сектор на карте. Он достанется тебе бесплатно.';
    renderBranches(scenario.branches);
    recordsFilter.value = scenarioId;
    difficultyFilter.value = difficultyId;
    updateRecords();
    update();
  }

  reset.addEventListener('click', () => {
    startScenario(state.scenarioId, state.difficultyId);
    sectorButtons[0].node.focus();
  });

  const panel = el('section', { class: 'planet__panel', 'aria-label': 'Управление болезнью' }, [
    el('dl', { class: 'planet__totals' }, [
      el('div', {}, [el('dt', {}, 'Захвачено'), el('dd', {}, occupiedTotal)]),
      el('div', {}, [el('dt', {}, 'Ходов'), el('dd', {}, turns)]),
      el('div', {}, [el('dt', {}, 'Заряд'), el('dd', {}, charge)]),
    ]),
    coverage,
    targetProgress,
    el('div', { class: 'planet__defense' }, [
      el('div', {}, [defenseTitle, defenseCount]), defenseBar, defenseNote,
    ]),
    el('div', { class: 'planet__selection' }, [sectorTitle, connections, cost, payoff, take, tools]),
    status,
    showDevelopment,
    el('div', { class: 'planet__tools' }, [showRecords, reset]),
  ]);

  page.append(
    el('a', { class: 'planet__back', href: '#/models' }, '← Модели'),
    el('header', { class: 'planet__header' }, [
      el('div', {}, [
        el('h1', {}, 'Эхо Земли'),
        goal,
      ]),
      el('div', { class: 'planet__score' }, [scoreLabel, scoreTotal]),
    ]),
    el('div', { class: 'planet__scenarios', role: 'group', 'aria-label': 'Сценарий игры' },
      scenarioButtons.map(({ node }) => node)),
    el('div', { class: 'planet__difficulty-row' }, [
      el('div', { class: 'planet__difficulties', role: 'group', 'aria-label': 'Сложность' },
        difficultyButtons.map(({ node }) => node)),
      difficultyHint,
    ]),
    el('div', { class: 'planet__board' }, [
      el('div', { class: 'planet__map' }, [
        el('div', { class: 'planet__plot', role: 'group', 'aria-label': 'Секторы Земли' },
          [canvas, ...sectorButtons.map(({ node }) => node)]),
        el('div', { class: 'planet__legend' }, [
          el('span', { 'data-status': 'occupied' }, 'Захвачен'),
          el('span', { 'data-status': 'available' }, 'Доступен'),
          el('span', { 'data-status': 'neutral' }, 'Свободен'),
          targetLegend,
          el('span', { 'data-guard': 'true' }, 'Под защитой'),
        ]),
      ]),
      panel,
    ]),
    el('section', { class: 'planet__development' }, [
      el('header', {}, [
        el('div', {}, [
          development,
          el('p', {}, 'За захваты получаешь очки развития. Улучшения не тратят ходы.'),
        ]),
        el('p', { class: 'planet__balance' }, ['Очки развития ', developmentBalance]),
      ]),
      branchesPanel,
      developmentStatus,
    ]),
    el('section', { class: 'planet__records', 'aria-labelledby': 'planet-records-title' }, [
      el('header', {}, [
        el('div', {}, [
          recordsHeading,
          el('p', {}, 'Пять лучших побед в этом браузере для каждого сценария и сложности.'),
        ]),
        el('div', { class: 'planet__record-filters' }, [recordsFilter, difficultyFilter]),
      ]),
      recordsTable,
      emptyRecords,
    ]),
    el('details', { class: 'planet__rules' }, [
      el('summary', {}, 'Правила игры'),
      el('p', {}, 'Начальный сектор бесплатный. Дальше можно захватить сектор по связи. Базовая цена от 1 до 3 зарядов. Обычно захват возвращает 1 заряд. Планетарная защита временно повышает цену в одном секторе.'),
      el('p', {}, 'До улучшений накопление даёт до 2 зарядов за ход. У «Эха» есть один игровой рывок в любой свободный сектор за дополнительный заряд. «Люмен» занимает сектора по связям.'),
      el('p', {}, 'Каждый захваченный сектор приносит 100 очков счёта. За победу добавляется 50 за каждый оставшийся ход и 10 за каждый оставшийся заряд.'),
      el('p', {}, 'На сложной сложности весь счёт удваивается. Если защита планеты готова и цель ещё не достигнута, партия заканчивается поражением.'),
      el('p', {}, 'Вирус «Эхо» и бактерия «Люмен» — вымышленные персонажи. Секторы, связи и заряд — условные правила игры.'),
      el('p', {}, 'Развилки «Эха» показывают варианты строения у разных вирусов. Бонусы нужны для выбора стратегии на карте.'),
    ]),
    el('details', { class: 'planet__rules' }, [
      el('summary', {}, 'Как инфекции передаются в природе'),
      el('p', {}, 'Воздушно-капельный путь связан с дыхательными частицами. Например, вирус гриппа может передаваться с частицами, которые выделяются при кашле, чихании и разговоре. Более чистый воздух помогает снизить риск передачи.'),
      el('p', {}, 'Норовирус может передаваться через загрязнённую пищу, воду и руки. Мытьё рук с мылом и безопасная вода снижают риск. Вирус денге передаётся главным образом через укусы заражённых комаров. От укусов помогают защищаться оконные сетки и закрытая одежда.'),
      el('p', {}, 'Летальность — доля умерших от болезни среди заболевших. Смертность — число смертей в расчёте на население за определённый период.'),
      el('p', {}, [
        el('a', { href: 'https://openstax.org/books/microbiology/pages/6-2-the-viral-life-cycle' }, 'Жизненный цикл вирусов'),
        ' · ', el('a', { href: 'https://openstax.org/books/microbiology/pages/6-1-viruses' }, 'Строение и классификация вирусов'),
        ' · ', el('a', { href: 'https://openstax.org/books/microbiology/pages/9-1-how-microbes-grow' }, 'Рост и деление бактерий'),
        ' · ', el('a', { href: 'https://archive.cdc.gov/www_cdc_gov/csels/dsepd/ss1978/lesson3/section3.html' }, 'Смертность и летальность'),
      ]),
      el('p', {}, [
        el('a', { href: 'https://www.cdc.gov/flu/spread/' }, 'Как передаётся грипп'),
        ' · ', el('a', { href: 'https://www.cdc.gov/norovirus/prevention/' }, 'Профилактика норовируса'),
        ' · ', el('a', { href: 'https://www.cdc.gov/dengue/prevention/' }, 'Профилактика денге'),
      ]),
    ]),
  );
  startScenario(DEFAULT_SCENARIO, DEFAULT_DIFFICULTY);
  return page;
}
