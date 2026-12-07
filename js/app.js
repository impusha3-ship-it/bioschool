import { startRouter } from './router.js';
import { el, clear } from './ui/dom.js';
import { createRevealController } from './ui/reveal.js';
import { createTema } from './ui/tema.js';
import { renderHomePage } from './pages/home.js';
import { renderClassPage } from './pages/class.js';
import { renderLessonPage } from './pages/lesson.js';
import { renderLoginPage, renderTeacherLoginPage, auth } from './pages/login.js';
import { renderTeacherPage } from './pages/teacher.js';
import { renderMePage } from './pages/me.js';
import { renderTabloPage } from './pages/tablo.js';
import { renderModelsPage } from './pages/models.js';
import { progress } from './progress/index.js';
import { итог } from './progress/core.js';
import { createПроверки } from './homework/proverki.js';
import { плашкаПроверок } from './ui/uvedomlenie.js';
import { loadCourse } from './content.js';
import { createВерсия, перезагрузитьСвежим } from './versiya.js';

const PAGES = {
  home: renderHomePage,
  class: renderClassPage,
  lesson: renderLessonPage,
  login: renderLoginPage,
  teacher: renderTeacherPage,
  teacherLogin: renderTeacherLoginPage,
  me: renderMePage,
  tablo: renderTabloPage,
  models: renderModelsPage,
  outbreak: async () => (await import('./pages/outbreak.js')).renderOutbreakPage(),
  planet: async () => (await import('./pages/planet.js')).renderPlanetPage(),
  sources: renderSourcesPage,
  notfound: renderNotFoundPage,
};

const mount = document.getElementById('app');
const who = document.getElementById('who');
const уровень = document.getElementById('level-text');

/*
  Оболочка: тема, шапка и обход шапки с клавиатуры. Всё это не зависит от
  маршрута и настраивается один раз.
*/
createTema({ root: document.documentElement, button: document.getElementById('theme') });

/*
  Прорастание «Главного» прячет пункты до попадания в вид, и прятать их
  можно только когда скрипт правда работает. Иначе — при отключённом JS,
  при упавшем модуле, в снимке страницы без выполнения кода — текст остался
  бы невидимым навсегда. Признак ставится отсюда, а стили смотрят на него.
*/
document.documentElement.dataset.reveal = 'on';

/*
  Шапка узнаёт о прокрутке по метке в самом верху страницы, а не по
  обработчику прокрутки: тот считает на каждый пиксель и на телефоне это
  видно. Уехала метка из виду — под шапкой появляется линия.
*/
const шапка = document.getElementById('header');
const метка = document.getElementById('sentinel');
if (шапка && метка && typeof IntersectionObserver !== 'undefined') {
  new IntersectionObserver(
    ([запись]) => шапка.classList.toggle('site-header--scrolled', !запись.isIntersecting),
    { threshold: 1 },
  ).observe(метка);
}

/*
  Обход шапки. Фокус переносится на заголовок страницы, а не на само полотно:
  полотно — не орган управления, обводить его целиком не за что, и от того,
  что фокус уехал внутрь пустой рамки, на экране не менялось ничего — кнопка
  выглядела неработающей. Заголовок же получает обычный след фокуса, и видно,
  куда попал.

  tabindex снимается при уходе фокуса: заголовок не должен навсегда оставаться
  лишней остановкой при обходе страницы табулятором.
*/
document.getElementById('skip')?.addEventListener('click', () => {
  const цель = mount.querySelector('h1') ?? mount;
  цель.setAttribute('tabindex', '-1');
  цель.addEventListener('blur', () => цель.removeAttribute('tabindex'), { once: true });
  цель.focus();
  window.scrollTo({ top: 0 });
});

/**
 * Шапка показывает, кто вошёл, и на какой ты ступени.
 *
 * Ступень видна и гостю: баллы копятся у него так же, и метка — то место,
 * откуда он узнаёт, что они вообще есть.
 */
function updateWho() {
  const s = auth.current();
  if (!s) who.textContent = 'Войти';
  else who.textContent = s.kind === 'teacher' ? 'Учитель' : s.name.split(' ')[0];

  // Учителю метка в шапке ведёт в панель, а не обратно на страницу входа:
  // журнал — то, ради чего он вообще заходит, и искать его по адресу
  // не должно быть нужно.
  who.setAttribute('href', s?.kind === 'teacher' ? '#/teacher' : '#/login');

  const свод = итог(progress.read());
  уровень.textContent = свод.xp ? `${свод.ступень.имя} · ${свод.xp}` : 'Прогресс';
}
updateWho();

// Перенос прогресса в базу и обратно. Зовётся при каждом запуске, и это не
// расточительство: слияние берёт наибольшее, поэтому повторный вызов ничего
// не меняет. Заодно на новом устройстве прогресс приезжает сам.
progress.перенести().catch(() => {});

const проверки = createПроверки({
  сессия: () => {
    const s = auth.current();
    return s?.kind === 'student' ? { studentId: s.studentId, classId: s.classId } : null;
  },
  токен: () => auth.token(),
});

/**
 * Новости от учителя: балл за развёрнутый ответ.
 *
 * Спрашивается при запуске, а не на странице урока. Ученик не помнит, какую
 * из тридцати работ учитель ещё не смотрел, и заходить в урок ради этого не
 * станет: новость должна найти его сама, в каком бы месте сайта он ни был.
 */
async function показатьПроверки() {
  const место = document.getElementById('notice');
  if (!место) return;

  const новые = await проверки.новое();
  if (!новые.length) return;

  const плашка = плашкаПроверок(новые, {
    названия: await названияУроков(новые.map((п) => п.lessonId)),
    onRead: (прочитанные) => { проверки.отметить(прочитанные).catch(() => {}); },
  });
  if (плашка) место.append(плашка);
}

/** Названия уроков для плашки: берутся из курсов тех классов, что в новостях. */
async function названияУроков(идентификаторы) {
  const названия = new Map();

  for (const grade of new Set(идентификаторы.map((id) => id.split('-')[0]))) {
    try {
      const курс = await loadCourse(grade);
      for (const раздел of курс.sections) {
        for (const урок of раздел.lessons) названия.set(урок.id, урок.title);
      }
    } catch {
      // Курс не открылся — в плашке останется идентификатор урока.
      // Балл важнее красивого заголовка, и молчать из-за этого нельзя.
    }
  }

  return названия;
}

показатьПроверки().catch(() => {});

/**
 * Подсвечивает в шапке раздел, в котором ты сейчас. Страница урока и класса
 * считаются «Уроками»: это одно место, просто на разной глубине.
 */
function отметитьРаздел(страница) {
  for (const ссылка of document.querySelectorAll('.site-nav__link')) {
    if (ссылка.dataset.pages.split(' ').includes(страница)) ссылка.setAttribute('aria-current', 'page');
    else ссылка.removeAttribute('aria-current');
  }
}

let currentToken = 0;
let revealController = null;

/*
  Версия сайта запоминается при открытии вкладки и сверяется в фоне. Если
  вышла новая, перезагружаемся на ближайшем переходе: переход ученик делает
  сам, и то, что он вписывал, в этот момент уже не на экране.

  Одна брешь остаётся: если вкладку открыли в первые десять минут после
  выкладки, код мог приехать из кеша браузера старым, а отпечаток — уже
  новым, и такая вкладка обновится только со следующей выкладкой или при
  перезагрузке. Закрыть её без сборки сайта нечем.
*/
const версия = createВерсия();
версия.запомнить();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') версия.проверить();
});

startRouter(async (route) => {
  if (версия.устарела() && версия.можноПерезагрузить()) {
    версия.отметитьПерезагрузку();
    mount.replaceChildren(el('p', { class: 'loading' }, 'Сайт обновился — загружаю новую версию…'));
    перезагрузитьСвежим();
    return;
  }
  версия.проверить();

  const token = ++currentToken;
  // Признак страницы ставится до отрисовки: от него зависит ширина полотна,
  // и если ставить его вместе с содержимым, полотно прыгает вширь на каждом
  // переходе — сперва узкое под «Загрузка…», потом широкое под сетку.
  mount.dataset.page = route.name;
  отметитьРаздел(route.name);
  clear(mount);
  mount.append(el('p', { class: 'loading' }, 'Загрузка…'));

  let view;
  try {
    view = await PAGES[route.name](route.params);
  } catch (error) {
    view = el('section', { class: 'error' }, [
      el('h1', {}, 'Что-то пошло не так'),
      el('p', {}, error.message),
      el('a', { class: 'button', href: '#/' }, 'На главную'),
    ]);
  }

  // Пока грузились, пользователь мог уйти на другой адрес — тогда рисовать не надо.
  if (token !== currentToken) return;

  clear(mount);
  mount.append(view);
  window.scrollTo(0, 0);

  // Баллы могли измениться прямо на этой странице — метка в шапке обновляется
  // на каждом переходе, иначе она врала бы до перезагрузки.
  updateWho();

  revealController?.disconnect();
  revealController = createRevealController();
  for (const node of mount.querySelectorAll('.reveal')) {
    revealController.observe(node);
  }
});

/**
 * Права на фотографии лежат данными, а не в этом файле.
 *
 * Причина простая: фотографии добавляются пачками к заданиям, и если запись
 * автора живёт в коде страницы, её забудут обновить — а показывать снимок,
 * не назвав автора, нельзя. Из данных же список сходится сам, и тест сверяет
 * его с тем, что вправду используется в уроках.
 */
async function фотоПрава() {
  try {
    const ответ = await fetch('./content/foto-prava.json');
    if (!ответ.ok) return [];
    return (await ответ.json()).фотографии ?? [];
  } catch {
    return [];
  }
}

async function renderSourcesPage() {
  const фото = await фотоПрава();

  return el('section', { class: 'sources' }, [
    el('h1', {}, 'Источники материалов'),
    el('p', {}, 'Иллюстрации и симуляции используются по открытым лицензиям:'),
    el('ul', {}, [
      el(
        'li',
        {},
        'Схема микроскопа — рисунок участника Tomia, Викисклад, CC BY 2.5, переработан: подписи и цвета заменены',
      ),
      el(
        'li',
        {},
        'Схема хламидомонады — рисунок Sundance Raphael, Викисклад, CC BY-SA 3.0, переработан: ' +
          'взята геометрия, цвета и подписи заменены. Переработка распространяется на тех же ' +
          'условиях — CC BY-SA 3.0',
      ),
      el(
        'li',
        {},
        'Схема двух сегментов дождевого червя — рисунок участника Reytan, Викисклад, ' +
          'общественное достояние, переработан: взята геометрия, заливки заменены цветами темы, ' +
          'выноски с цифрами убраны, подписи поставлены свои',
      ),
      фото.length
        ? el('li', {}, [
            'Фотографии к заданиям ВПР — Викисклад:',
            el(
              'ul',
              {},
              фото.map((ф) => el('li', {}, `${ф.что} — ${ф.автор}, ${ф.лицензия}`)),
            ),
          ])
        : null,
      el(
        'li',
        {},
        'Задания в уроках 9 класса взяты из открытого каталога подготовки к ОГЭ ' +
          '(bio-oge.sdamgia.ru); разборы к ним написаны для этого сайта',
      ),
      el(
        'li',
        {},
        'Трёхмерная модель клетки построена на three.js r128 — MIT, three.js Authors, threejs.org. '
        + 'Библиотека лежит в репозитории сайта (js/vendor), вместе с OrbitControls из её примеров',
      ),
      el('li', {}, 'Servier Medical Art — CC BY 4.0, smart.servier.com'),
      el('li', {}, 'NIH BioArt Source — public domain, bioart.niaid.nih.gov'),
      el('li', {}, 'BioIcons — bioicons.com'),
      el('li', {}, 'SciDraw — CC BY 4.0, scidraw.io'),
      el('li', {}, 'Wikimedia Commons — commons.wikimedia.org'),
      el(
        'li',
        {},
        'Simulations by PhET Interactive Simulations, University of Colorado Boulder, CC BY 4.0, phet.colorado.edu',
      ),
    ]),
    el('a', { class: 'button', href: '#/' }, 'На главную'),
  ]);
}

async function renderNotFoundPage({ path }) {
  return el('section', { class: 'error' }, [
    el('h1', {}, 'Страница не найдена'),
    el('p', {}, `Адрес «${path}» не существует.`),
    el('a', { class: 'button', href: '#/' }, 'На главную'),
  ]);
}
