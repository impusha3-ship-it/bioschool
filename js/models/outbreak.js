export const MAX_ROUNDS = 5;
export const SHIELD_LIMIT = 2;

export const DISTRICTS = [
  { id: 'north', name: 'Северный', x: 27, y: 22 },
  { id: 'school', name: 'Школьный', x: 62, y: 24 },
  { id: 'center', name: 'Центр', x: 46, y: 42 },
  { id: 'river', name: 'Речной', x: 77, y: 53 },
  { id: 'park', name: 'Парковый', x: 22, y: 64 },
  { id: 'south', name: 'Южный', x: 52, y: 76 },
];

export const SCENARIOS = {
  air: {
    name: 'Через воздух',
    example: 'Вирус гриппа',
    origin: 'school',
    goal: 2,
    links: [
      ['school', 'north'], ['school', 'center'], ['north', 'park'],
      ['center', 'river'], ['center', 'south'], ['park', 'south'],
    ],
    defense: 'Проветривание',
    link: 'Совместное пребывание в помещении',
    explanation: 'При разговоре, кашле и чихании человек с гриппом выделяет дыхательные частицы. Они могут попасть на слизистые другого человека.',
    prevention: 'Проветривание уменьшает концентрацию дыхательных частиц в помещении.',
    source: 'https://www.cdc.gov/flu/spread/index.html',
    preventionSource: 'https://www.cdc.gov/respiratory-viruses/prevention/air-quality.html',
  },
  food: {
    name: 'Через пищу и воду',
    example: 'Норовирус',
    origin: 'center',
    goal: 2,
    links: [
      ['center', 'park'], ['center', 'river'], ['park', 'north'],
      ['river', 'south'], ['river', 'school'], ['north', 'school'],
    ],
    defense: 'Пищевая гигиена',
    link: 'Общий источник пищи или воды',
    explanation: 'Норовирус может попасть в рот с загрязнённой пищей или водой, а также с рук, которыми человек коснулся загрязнённой поверхности.',
    prevention: 'Для профилактики важны безопасная вода, чистота при приготовлении пищи и мытьё рук с мылом.',
    source: 'https://www.cdc.gov/norovirus/causes/index.html',
    preventionSource: 'https://www.cdc.gov/norovirus/prevention/',
  },
  vector: {
    name: 'Через переносчика',
    example: 'Вирус денге',
    origin: 'river',
    goal: 2,
    links: [
      ['river', 'center'], ['river', 'school'], ['river', 'south'],
      ['center', 'north'], ['center', 'park'], ['school', 'north'],
    ],
    defense: 'Защита от укусов',
    link: 'Связь через переносчика',
    explanation: 'Вирус денге передаётся главным образом через укусы заражённых комаров рода Aedes. В этой цепочке комар — переносчик.',
    prevention: 'Репелленты, закрытая одежда и оконные сетки помогают избежать укусов.',
    source: 'https://www.cdc.gov/dengue/transmission/index.html',
    preventionSource: 'https://www.cdc.gov/dengue/prevention/',
  },
};

export function startOutbreak(scenarioId) {
  const { origin } = SCENARIOS[scenarioId];
  return {
    scenarioId,
    round: 0,
    shields: [],
    affected: [origin],
    frontier: [origin],
    baselineAffected: [origin],
    baselineFrontier: [origin],
    history: [{ affected: 1, baseline: 1 }],
  };
}

export function canProtect(state, districtId) {
  return state.round < MAX_ROUNDS
    && state.shields.length < SHIELD_LIMIT
    && DISTRICTS.some(({ id }) => id === districtId)
    && !state.affected.includes(districtId)
    && !state.shields.includes(districtId);
}

export function protectDistrict(state, districtId) {
  if (!canProtect(state, districtId)) return state;
  return { ...state, shields: [...state.shields, districtId] };
}

// Одна волна за раунд. Связи и жетоны описывают задачу на карте, их значения условны.
function nextFrontier(links, frontier, affected, shields) {
  const next = new Set();
  for (const [a, b] of links) {
    if (frontier.includes(a) && !affected.includes(b) && !shields.includes(b)) next.add(b);
    if (frontier.includes(b) && !affected.includes(a) && !shields.includes(a)) next.add(a);
  }
  return [...next];
}

export function advanceOutbreak(state) {
  if (state.round >= MAX_ROUNDS) return state;

  const { links } = SCENARIOS[state.scenarioId];
  const frontier = nextFrontier(links, state.frontier, state.affected, state.shields);
  const affected = [...state.affected, ...frontier];
  const baselineFrontier = nextFrontier(links, state.baselineFrontier, state.baselineAffected, []);
  const baselineAffected = [...state.baselineAffected, ...baselineFrontier];
  return {
    ...state,
    round: state.round + 1,
    frontier,
    affected,
    baselineFrontier,
    baselineAffected,
    history: [...state.history, { affected: affected.length, baseline: baselineAffected.length }],
  };
}
