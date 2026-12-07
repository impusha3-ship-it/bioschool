import { el } from '../ui/dom.js';
import { createOutbreakMap } from '../ui/outbreak-map.js';
import {
  DISTRICTS, SCENARIOS, MAX_ROUNDS, SHIELD_LIMIT,
  startOutbreak, canProtect, protectDistrict, advanceOutbreak,
} from '../models/outbreak.js';

const STATUS = {
  clear: { label: 'Без случаев', mark: '·' },
  new: { label: 'Новый очаг', mark: '!' },
  affected: { label: 'Были случаи', mark: '–' },
  protected: { label: 'Под защитой', mark: '✓' },
};

function districtStatus(state, id) {
  if (state.frontier.includes(id)) return 'new';
  if (state.affected.includes(id)) return 'affected';
  if (state.shields.includes(id)) return 'protected';
  return 'clear';
}

function connectedNames(scenarioId, id) {
  const connected = SCENARIOS[scenarioId].links
    .filter((pair) => pair.includes(id))
    .map((pair) => pair.find((neighbor) => neighbor !== id));
  return DISTRICTS.filter((district) => connected.includes(district.id))
    .map(({ name }) => name).join(', ');
}

function button(className, text) {
  return el('button', { class: className, type: 'button' }, text);
}

function sourceLink(text) {
  return el('a', { target: '_blank', rel: 'noopener noreferrer' }, text);
}

export function renderOutbreakPage() {
  let state;
  let selected;

  const scenarioButtons = Object.entries(SCENARIOS).map(([id, scenario]) => {
    const node = button('outbreak__scenario', [
      el('strong', {}, scenario.name),
      el('span', {}, scenario.example),
    ]);
    node.addEventListener('click', () => {
      if (id !== state.scenarioId) reset(id);
    });
    return { id, node };
  });

  const districtButtons = DISTRICTS.map((district) => {
    const mark = el('span', { class: 'outbreak__marker', 'aria-hidden': 'true' });
    const node = button('outbreak__district', [mark, el('span', {}, district.name)]);
    node.style.setProperty('--x', district.x + '%');
    node.style.setProperty('--y', district.y + '%');
    node.addEventListener('click', () => {
      selected = district.id;
      updateSelection();
    });
    return { ...district, mark, node };
  });

  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const drawMap = createOutbreakMap(canvas);
  const mapLegend = Object.entries(STATUS).map(([key, { label, mark }]) => (
    el('li', { 'data-state': key }, [el('span', { 'aria-hidden': 'true' }, mark), label])
  ));
  const round = el('p', { class: 'outbreak__round' });
  const linkType = el('p', { class: 'outbreak__muted' });
  const map = el('section', { class: 'outbreak__panel outbreak__map' }, [
    el('div', { class: 'outbreak__map-head' }, [
      el('div', {}, [el('h2', {}, 'Карта города'), linkType]),
      round,
    ]),
    el('div', { class: 'outbreak__plot', role: 'group', 'aria-label': 'Выбор района на схеме города' }, [
      canvas,
      ...districtButtons.map(({ node }) => node),
    ]),
    el('ul', { class: 'outbreak__legend', 'aria-label': 'Состояния районов' }, mapLegend),
  ]);

  const goal = el('p', { class: 'outbreak__muted' });
  const budget = el('p', { class: 'outbreak__budget' });
  const districtName = el('h3');
  const districtState = el('p');
  const connections = el('p', { class: 'outbreak__connections' });
  const protect = button('outbreak__protect', 'Применить защиту');
  const defense = el('p', { class: 'outbreak__defense' });
  const feedback = el('p', { class: 'outbreak__feedback', role: 'status' });
  const advance = button('outbreak__advance', 'Следующий раунд →');
  const resetButton = button('outbreak__reset', 'Начать заново');
  const controls = el('section', { class: 'outbreak__panel outbreak__controls' }, [
    el('h2', {}, 'Сдержи вспышку'),
    goal,
    budget,
    el('div', { class: 'outbreak__selection' }, [districtName, districtState, connections, defense, protect]),
    feedback,
    advance,
    resetButton,
  ]);

  const chart = el('ol', { class: 'outbreak__chart' });
  const chartHeading = el('p', { class: 'outbreak__muted' });
  const comparison = el('section', { class: 'outbreak__panel outbreak__notes' }, [
    el('h2', {}, 'С защитой и без'),
    chartHeading,
    chart,
    el('ul', { class: 'outbreak__legend outbreak__legend--chart' }, [
      el('li', { 'data-series': 'player' }, 'Твоя игра'),
      el('li', { 'data-series': 'baseline' }, 'Без защиты'),
    ]),
  ]);

  const example = el('h2');
  const explanation = el('p');
  const prevention = el('p');
  const source = sourceLink('О передаче ↗');
  const preventionSource = sourceLink('О профилактике ↗');
  const reading = el('article', { class: 'outbreak__panel outbreak__notes outbreak__reading' }, [
    el('p', { class: 'outbreak__eyebrow' }, 'Пример из жизни'),
    example,
    explanation,
    prevention,
    el('p', { class: 'outbreak__sources' }, ['CDC', source, preventionSource]),
  ]);

  function updateSelection() {
    for (const { id, node } of districtButtons) {
      node.setAttribute('aria-pressed', String(id === selected));
    }

    const chosen = DISTRICTS.find(({ id }) => id === selected);
    districtName.textContent = chosen.name;
    districtState.textContent = STATUS[districtStatus(state, selected)].label;
    connections.textContent = 'Связи · ' + connectedNames(state.scenarioId, selected);
    protect.disabled = !canProtect(state, selected);
  }

  function drawChart() {
    chart.replaceChildren(...Array.from({ length: MAX_ROUNDS + 1 }, (_, step) => {
      const data = state.history[step];
      const label = step === 0 ? 'Старт' : 'Раунд ' + step;
      const bars = data ? [
        ['player', data.affected],
        ['baseline', data.baseline],
      ].map(([series, number]) => el('span', {
        'data-series': series,
        style: '--total:' + (number / DISTRICTS.length * 100) + '%',
      })) : [];
      return el('li', {}, [
        el('div', {
          class: 'outbreak__bars',
          role: 'img',
          'aria-label': data
            ? label + '. Твоя игра: ' + data.affected + '. Без защиты: ' + data.baseline + '.'
            : label + ' ещё впереди',
        }, bars),
        el('span', { 'aria-hidden': 'true' }, step === 0 ? 'Старт' : String(step)),
      ]);
    }));
  }

  function update() {
    const scenario = SCENARIOS[state.scenarioId];
    const remaining = SHIELD_LIMIT - state.shields.length;
    const finished = state.round === MAX_ROUNDS;
    for (const { id, node } of scenarioButtons) {
      node.setAttribute('aria-pressed', String(id === state.scenarioId));
    }
    for (const { id, name, mark, node } of districtButtons) {
      const key = districtStatus(state, id);
      node.dataset.state = key;
      node.setAttribute('aria-label', name + '. ' + STATUS[key].label);
      node.setAttribute('aria-description', 'Связи: ' + connectedNames(state.scenarioId, id));
      mark.textContent = STATUS[key].mark;
    }
    round.textContent = 'Раунд ' + state.round + ' из ' + MAX_ROUNDS;
    linkType.textContent = scenario.link;
    goal.textContent = 'Используй защиту так, чтобы к концу игры вспышка затронула максимум ' + scenario.goal + ' района.';
    budget.replaceChildren('Жетоны защиты ', el('strong', {}, remaining + ' из ' + SHIELD_LIMIT));
    defense.textContent = scenario.defense;
    advance.disabled = finished;
    updateSelection();
    drawMap(state);
    drawChart();

    const latest = state.history.at(-1);
    chartHeading.textContent = 'Затронуто районов · твоя игра ' + latest.affected + ' / без защиты ' + latest.baseline;
    example.textContent = scenario.example;
    explanation.textContent = scenario.explanation;
    prevention.textContent = scenario.prevention;
    source.href = scenario.source;
    preventionSource.href = scenario.preventionSource;
  }

  function reset(scenarioId) {
    state = startOutbreak(scenarioId);
    selected = SCENARIOS[scenarioId].links[0][1];
    feedback.textContent = 'Выбери район на карте и примени защиту или переходи к следующему раунду.';
    update();
  }

  protect.addEventListener('click', () => {
    state = protectDistrict(state, selected);
    feedback.textContent = DISTRICTS.find(({ id }) => id === selected).name + ' под защитой.';
    update();
    advance.focus();
  });
  advance.addEventListener('click', () => {
    state = advanceOutbreak(state);
    const finished = state.round === MAX_ROUNDS;
    if (finished) {
      const won = state.affected.length <= SCENARIOS[state.scenarioId].goal;
      feedback.textContent = (won ? 'Цель достигнута! ' : 'Попробуй другую расстановку. ')
        + 'Без случаев осталось ' + (DISTRICTS.length - state.affected.length) + ' из ' + DISTRICTS.length + ' районов.';
    } else {
      feedback.textContent = state.frontier.length
        ? 'Новых очагов за раунд — ' + state.frontier.length + '.'
        : 'Новых очагов в этом раунде нет.';
    }
    update();
    if (finished) resetButton.focus();
  });
  resetButton.addEventListener('click', () => reset(state.scenarioId));
  reset('air');

  return el('section', { class: 'outbreak' }, [
    el('a', { class: 'outbreak__back', href: '#/models' }, '← Модели'),
    el('header', { class: 'outbreak__head' }, [
      el('h1', {}, 'Цепная реакция'),
      el('p', {}, 'Выбери путь передачи вируса и защити вымышленный город.'),
    ]),
    el('div', { class: 'outbreak__scenarios', role: 'group', 'aria-label': 'Путь передачи' },
      scenarioButtons.map(({ node }) => node)),
    el('div', { class: 'outbreak__layout' }, [map, controls]),
    el('div', { class: 'outbreak__layout outbreak__layout--lower' }, [comparison, reading]),
    el('details', { class: 'outbreak__method' }, [
      el('summary', {}, 'Как устроена модель'),
      el('p', {}, 'Карта и время условны. В игре каждый новый очаг может за один раунд передать вспышку в соседние районы по отмеченным связям. Жетон полностью защищает один район до конца игры.'),
      el('p', {}, 'Прогон без защиты начинается с того же очага и проходит те же раунды. В реальности меры снижают риск, а развитие вспышки зависит от множества условий.'),
    ]),
  ]);
}
