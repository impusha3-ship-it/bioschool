function option(id, name, cost, detail, effects) {
  return { id, name, cost, detail, effects };
}

const echoBranches = {
  resonance: {
    name: 'Резонанс',
    mark: '◇',
    opening: option('double-arc', 'Двойная дуга', 2, 'Захват на 1 заряд дешевле, если сектор связан с двумя твоими секторами.', { multiLinkDiscount: 1 }),
    forks: [
      option('wide-arc', 'Широкая дуга', 4, 'Скидка действует на любой захват по связи.', { anyLinkDiscount: 1 }),
      option('afterglow', 'Послесвечение', 4, 'Захват по двум связям дополнительно возвращает 1 заряд.', { multiLinkReward: 1 }),
    ],
  },
  charge: {
    name: 'Накопление',
    mark: '✦',
    opening: option('reserve', 'Запас', 2, 'За ход зарядки получаешь до 3 зарядов.', { recharge: 1 }),
    forks: [
      option('pulse', 'Импульс', 4, 'За ход зарядки получаешь до 4 зарядов.', { recharge: 1 }),
      option('cell', 'Батарея', 4, 'Вмещаешь на 2 заряда больше и сразу получаешь 2 заряда.', { capacity: 2, instantCharge: 2 }),
    ],
  },
  jump: {
    name: 'Рывок',
    mark: '↗',
    opening: option('short-jump', 'Короткий путь', 2, 'Рывок больше не требует дополнительного заряда.', { jumpDiscount: 1 }),
    forks: [
      option('two-jumps', 'Серия рывков', 4, 'Получаешь два дополнительных рывка.', { addJumps: 2 }),
      option('charged-jump', 'Заряженный рывок', 4, 'Получаешь один рывок. После каждого рывка возвращаются ещё 2 заряда.', { addJumps: 1, jumpReward: 2 }),
    ],
  },
};

const lumenBranches = {
  resonance: {
    name: 'Узор',
    mark: '◇',
    opening: option('mosaic', 'Мозаика', 2, 'При захвате по связи сектор с базовой ценой 1 возвращает дополнительный заряд.', { cheapLinkReward: 1 }),
    forks: [
      option('lattice', 'Решётка', 3, 'Любой захват по связи стоит на 1 заряд дешевле, минимум 1.', { anyLinkDiscount: 1 }),
      option('constellation', 'Созвездие', 3, 'Захват по двум связям возвращает ещё 1 заряд. Бонус складывается с «Мозаикой».', { multiLinkReward: 1 }),
    ],
  },
  charge: {
    name: 'Батарея',
    mark: '✦',
    opening: option('pocket', 'Карман', 2, 'Вмещаешь на 2 заряда больше и сразу получаешь 2 заряда.', { capacity: 2, instantCharge: 2 }),
    forks: [
      option('bright-core', 'Яркое ядро', 3, 'За ход зарядки получаешь до 4 зарядов.', { recharge: 2 }),
      option('high-vault', 'Большой сейф', 3, 'Вмещаешь ещё на 2 заряда больше и сразу получаешь 2 заряда.', { capacity: 2, instantCharge: 2 }),
    ],
  },
  jump: {
    name: 'Переброска',
    mark: '↗',
    opening: option('portal', 'Портал', 2, 'Открывает первый рывок. Можно занять любой свободный сектор за его цену плюс 1 заряд.', { addJumps: 1 }),
    forks: [
      option('further-portal', 'Дальний портал', 3, 'Получаешь ещё один рывок. Все рывки теперь без надбавки.', { addJumps: 1, jumpDiscount: 1 }),
      option('twin-portal', 'Двойной портал', 3, 'Получаешь ещё два рывка с обычной надбавкой.', { addJumps: 2 }),
    ],
  },
};

export const DEFAULT_SCENARIO = 'world';

export const SCENARIOS = {
  world: {
    name: 'Вся Земля',
    agent: 'Вирус «Эхо»',
    goal: 'Захвати все 10 секторов за 12 ходов.',
    turnLimit: 12,
    minimum: 10,
    targets: [],
    charge: 3,
    jumps: 1,
    branches: echoBranches,
  },
  beacons: {
    name: 'Три маяка',
    agent: 'Вирус «Эхо»',
    goal: 'Захвати три отмеченных сектора (C, H и J) за 7 ходов. Чтобы набрать больше очков, займи другие секторы до последнего маяка.',
    turnLimit: 7,
    minimum: 3,
    targets: ['C', 'H', 'J'],
    charge: 3,
    jumps: 1,
    branches: echoBranches,
  },
  colony: {
    name: 'Колония «Люмен»',
    agent: 'Бактерия «Люмен»',
    goal: 'Займи 7 секторов, включая B и F, за 9 ходов. Первый рывок открывается в ветке «Переброска».',
    turnLimit: 9,
    minimum: 7,
    targets: ['B', 'F'],
    charge: 4,
    jumps: 0,
    branches: lumenBranches,
  },
};
