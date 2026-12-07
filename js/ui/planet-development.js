import { upgradeOptions } from '../models/planet.js';
import { el } from './dom.js';

// Иллюстрации расположены в атласах по строкам слева направо.
const ATLAS_ORDER = {
  echo: ['double-arc', 'naked', 'envelope', 'reserve', 'pulse', 'cell', 'genome-copy', 'unsegmented', 'segmented'],
  lumen: ['mosaic', 'lattice', 'constellation', 'pocket', 'bright-core', 'high-vault', 'colony-start', 'colony-growth', 'ribosomes'],
};

function artwork(row, column, className) {
  const image = el('span', { class: 'planet-lab__art ' + className, 'aria-hidden': 'true' });
  image.style.backgroundPosition = column * 50 + '% ' + row * 50 + '%';
  return image;
}

export function createPlanetDevelopment({ opener, onPurchase }) {
  let state;
  let finished;
  let branches = [];
  let active;
  let revealOnPurchase;

  const title = el('h2', { id: 'planet-lab-title' });
  const balance = el('strong');
  const close = el('button', { type: 'button', class: 'planet-lab__close', 'aria-label': 'Закрыть окно развития' }, '×');
  const tabs = el('div', { class: 'planet-lab__tabs', role: 'tablist', 'aria-label': 'Ветки развития' });
  const boards = el('div', { class: 'planet-lab__boards' });
  const detailTitle = el('h3', { tabindex: '-1' });
  const detailArt = artwork(0, 0, 'planet-lab__portrait');
  const level = el('p', { class: 'planet-lab__level' });
  const effect = el('p', { class: 'planet-lab__effect' });
  const fact = el('p', { class: 'planet-lab__fact', tabindex: '-1', hidden: true });
  const note = el('p', { class: 'planet-lab__note' });
  const purchase = el('button', { type: 'button', class: 'planet-lab__buy', 'aria-describedby': 'planet-lab-purchase-note' });
  note.id = 'planet-lab-purchase-note';
  const status = el('p', { class: 'planet-lab__status', role: 'status' });
  const node = el('dialog', { class: 'planet-lab', 'aria-labelledby': title.id }, [
    el('div', { class: 'planet-lab__chrome' }, [
      el('header', { class: 'planet-lab__header' }, [
        title,
        el('div', { class: 'planet-lab__balance' }, [el('span', {}, 'Очки развития'), balance]),
        close,
      ]),
      tabs,
    ]),
    el('div', { class: 'planet-lab__body' }, [
      el('div', { class: 'planet-lab__field' }, [
        boards,
        el('div', { class: 'planet-lab__key' }, [
          el('span', { 'data-state': 'available' }, 'Доступно'),
          el('span', { 'data-state': 'learned' }, 'Открыто'),
          el('span', { 'data-state': 'locked' }, 'Закрыто'),
        ]),
      ]),
      el('section', { class: 'planet-lab__detail', id: 'planet-lab-upgrade', 'aria-labelledby': 'planet-lab-upgrade-title' }, [
        el('div', { class: 'planet-lab__preview' }, detailArt), level, detailTitle, effect, fact,
        el('div', { class: 'planet-lab__actions' }, [note, purchase, status]),
      ]),
    ]),
  ]);
  detailTitle.id = 'planet-lab-upgrade-title';

  close.addEventListener('click', () => node.close());
  node.addEventListener('close', () => {
    if (opener.isConnected) opener.focus({ preventScroll: true });
  });
  purchase.addEventListener('click', () => {
    const { option } = active.selected;
    if (!onPurchase(active.id, option.id)) return;
    status.textContent = 'Открыто улучшение «' + option.name + '».';
    (fact.hidden ? detailTitle : fact).focus();
  });

  function selectBranch(branch) {
    active = branch;
    status.textContent = '';
    for (const item of branches) {
      const current = item === branch;
      item.tab.setAttribute('aria-selected', String(current));
      item.tab.tabIndex = current ? 0 : -1;
      item.board.hidden = !current;
    }
    renderDetails();
  }

  tabs.addEventListener('keydown', (event) => {
    const current = branches.findIndex(({ tab }) => tab === event.target);
    if (current === -1) return;
    let next;
    if (event.key === 'ArrowRight') next = (current + 1) % branches.length;
    else if (event.key === 'ArrowLeft') next = (current - 1 + branches.length) % branches.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = branches.length - 1;
    else return;
    event.preventDefault();
    selectBranch(branches[next]);
    branches[next].tab.focus();
  });

  function renderDetails() {
    const { option, image, tier, learned, eligible } = active.selected;
    const lockedByChoice = tier === 2 && active.options.some(({ tier, learned }) => tier === 2 && learned);
    balance.textContent = state.points;
    for (const item of active.options) {
      item.button.setAttribute('aria-pressed', String(item === active.selected));
    }
    detailArt.style.backgroundPosition = image.style.backgroundPosition;
    level.textContent = tier === 1 ? 'Уровень 1' : 'Уровень 2 · один из двух вариантов';
    detailTitle.textContent = option.name;
    effect.textContent = option.detail;
    fact.textContent = option.fact;
    fact.hidden = revealOnPurchase && !learned;
    purchase.textContent = learned ? 'Открыто' : 'Открыть за ' + option.cost + ' очк.';
    purchase.disabled = learned || !eligible || finished || state.points < option.cost;
    note.textContent = '';
    if (learned) note.textContent = 'Улучшение действует до конца партии.';
    else if (finished) note.textContent = 'Партия завершена.';
    else if (lockedByChoice) note.textContent = 'На этом уровне выбран другой вариант.';
    else if (!eligible) note.textContent = 'Сначала открой улучшение первого уровня.';
    else if (state.points < option.cost) note.textContent = 'Не хватает очков развития.';
  }

  function update(game, ended) {
    state = game;
    finished = ended;
    for (const branch of branches) {
      const eligible = upgradeOptions(game, branch.id);
      for (const item of branch.options) {
        item.learned = game.upgrades.includes(item.option.id);
        item.eligible = eligible.includes(item.option);
        const available = !ended && item.eligible && game.points >= item.option.cost;
        item.button.dataset.state = item.learned ? 'learned' : available ? 'available' : 'locked';
        item.badge.textContent = item.learned ? '✓' : String(item.tier);
        const label = item.learned ? 'открыто' : available ? 'доступно' : 'закрыто';
        item.button.setAttribute('aria-label', item.option.name + ', уровень ' + item.tier + ', ' + label);
      }
      const count = branch.options.filter((item) => item.learned).length;
      branch.tally.textContent = count + '/2';
      branch.tab.setAttribute('aria-description', 'Открыто улучшений: ' + count + ' из 2.');
      branch.board.dataset.started = String(count > 0);
    }
    renderDetails();
  }

  function reset(scenario, isColony) {
    title.textContent = isColony ? 'Развитие «Люмена»' : 'Развитие «Эха»';
    node.dataset.atlas = isColony ? 'lumen' : 'echo';
    revealOnPurchase = !isColony;
    status.textContent = '';
    branches = Object.entries(scenario.branches).map(([id, branch], row) => {
      const tabId = 'planet-lab-tab-' + id;
      const boardId = 'planet-lab-board-' + id;
      const tally = el('span', { class: 'planet-lab__tally', 'aria-hidden': 'true' });
      const tab = el('button', { id: tabId, type: 'button', role: 'tab', 'aria-controls': boardId },
        [el('span', {}, branch.name), tally]);
      const options = [branch.opening, ...branch.forks].map((option, column) => {
        const tier = column ? 2 : 1;
        const index = ATLAS_ORDER[node.dataset.atlas].indexOf(option.id);
        const image = artwork(Math.floor(index / 3), index % 3, 'planet-lab__tile');
        const badge = el('span', { class: 'planet-lab__tier', 'aria-hidden': 'true' });
        const button = el('button', { class: 'planet-lab__node', type: 'button', 'aria-controls': 'planet-lab-upgrade' }, [
          el('span', { class: 'planet-lab__hex' }, [image, badge]),
          el('span', { class: 'planet-lab__name' }, option.name),
        ]);
        return { button, image, badge, tier, option };
      });
      const board = el('div', { id: boardId, class: 'planet-lab__board', role: 'tabpanel', 'aria-labelledby': tabId, hidden: row !== 0 }, [
        el('div', { class: 'planet-lab__stages', 'aria-hidden': 'true' }, [
          el('span', {}, 'Уровень 1'),
          el('span', {}, 'Уровень 2'),
        ]),
        el('div', { class: 'planet-lab__tree' }, [
          options[0].button,
          el('span', { class: 'planet-lab__lines', 'aria-hidden': 'true' }),
          el('div', { class: 'planet-lab__forks' }, options.slice(1).map(({ button }) => button)),
        ]),
      ]);
      const entry = { id, tab, tally, board, options, selected: options[0] };
      tab.addEventListener('click', () => selectBranch(entry));
      for (const item of options) {
        item.button.addEventListener('click', () => {
          entry.selected = item;
          renderDetails();
          status.textContent = item.option.name + '. ' + item.option.detail + ' ' + note.textContent;
        });
      }
      return entry;
    });
    active = branches[0];
    for (const entry of branches) {
      entry.tab.setAttribute('aria-selected', String(entry === active));
      entry.tab.tabIndex = entry === active ? 0 : -1;
    }
    tabs.replaceChildren(...branches.map(({ tab }) => tab));
    boards.replaceChildren(...branches.map(({ board }) => board));
  }

  return {
    node, reset, update,
    open() {
      if (node.open) return;
      node.showModal();
      active.tab.focus();
    },
  };
}
