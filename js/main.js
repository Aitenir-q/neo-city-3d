import { renderBar } from './bar.js?v=f8f2170ace';
import { apartment, building, isOffice } from './data/project.js?v=f8f2170ace';
import { currentStyle } from './data/styles.js?v=f8f2170ace';
import { bookingDialog, detailsDialog } from './dialogs.js?v=f8f2170ace';
import { icon } from './icons.js?v=f8f2170ace';
import { h } from './ui.js?v=f8f2170ace';
import { markerFactory } from './markers.js?v=f8f2170ace';
import { aboutScreen } from './screens/about.js?v=f8f2170ace';
import { galleryScreen } from './screens/gallery.js?v=f8f2170ace';
import { favoritesScreen, searchScreen } from './screens/search.js?v=f8f2170ace';
import { unitId } from './status.js?v=f8f2170ace';
import { loadAssets } from './world/assets.js?v=f8f2170ace';
import { createDirector } from './world/director.js?v=f8f2170ace';
import { createStage } from './world/stage.js?v=f8f2170ace';

const PAGES = { search: searchScreen, favorites: favoritesScreen, gallery: galleryScreen, about: aboutScreen };

const barHost = document.querySelector('#bar');
const page = document.querySelector('#page');
const pageBody = document.querySelector('#page-body');
const back = document.querySelector('#back');
const title = document.querySelector('#title');
const hint = document.querySelector('#hint');
const loading = document.querySelector('#loading');
const waiting = document.querySelector('#waiting');

const go = (hash) => { location.hash = hash; };

const progress = (share) => {
  for (const bar of [loading, waiting]) bar.style.setProperty('--share', share);
};

// The loading screen stays until the district can be shown. The furniture and the rooms are fetched later, when a
// house is chosen (director.js).
let stage = null, director = null;
const worldReady = (async () => {
  const assets = await loadAssets((share) => progress(share * 0.3));
  await document.fonts.ready;
  stage = createStage(document.querySelector('#world'), document.querySelector('#markers'));
  director = createDirector(stage, assets, markerFactory(go));
  await director.prepare((share) => progress(0.3 + share * 0.7));
})();

const fade = document.querySelector('#fade');
let shown = null, pendingRoom = null, resumeRoom = null, fading = null, lastBuildingFloor = new Map();
let last = { name: '3d', params: [] };

back.append(icon('back', 22), 'Назад');
// One level up: whoever opened a link to a flat has nothing of this site behind them.
const LEVEL_UP = { f: ([b]) => `#/b/${b}`, a: ([b, , floor]) => `#/f/${b}/${floor}`, w: (params) => `#/a/${params.join('/')}` };
back.addEventListener('click', () => go(LEVEL_UP[last.name]?.(last.params) ?? '#/3d'));
document.querySelector('#page-close').append(icon('close', 24));
document.querySelector('#page-close').addEventListener('click', () => go(shown ?? '#/3d'));

function say(text) {
  hint.textContent = text;
  hint.classList.remove('show');
  // Restart the fade for every new message.
  void hint.offsetWidth;
  if (text) hint.classList.add('show');
}

function world(name, params) {
  const [buildingId, second, third, fourth] = params;
  const overview = name === '3d', yard = name === 'y';
  const b = overview || yard ? null : building(buildingId);
  document.body.dataset.mode = name;
  const state = { b, go, mode: name, style: director.style, onStyle: restyle, onTime: director.setTime };
  const redraw = () => {
    state.hour = director.hour;
    renderBar(barHost, state);
    // A tower needs the full height of a wide screen, so it stands beside the bar instead of above it.
    const beside = name === 'b' && window.innerWidth > window.innerHeight * 1.2 && window.innerHeight > 500;
    const inset = beside ? 70 : barHost.offsetHeight;
    hint.style.setProperty('--bar', `${barHost.offsetHeight}px`);
    stage.setInset(name === 'w' || name === 'y' ? 0 : inset, beside ? 0.17 : 0);
    return inset;
  };
  back.hidden = overview;
  stage.controls.autoRotate = false;
  state.onRotate = () => {
    state.rotating = stage.controls.autoRotate = !stage.controls.autoRotate;
    redraw();
    stage.invalidate();
  };

  if (name === 'b') {
    state.floor = lastBuildingFloor.get(b.id) ?? null;
  } else if (name === 'f') {
    state.floor = Math.min(b.floors, Math.max(b.first, Number(second)));
    lastBuildingFloor.set(b.id, state.floor);
  } else if (yard) {
    state.places = director.places;
    state.place = Math.min(Number(buildingId ?? 0), director.places.length - 1);
  } else if (!overview) {
    const mirrored = fourth === '1';
    state.flat = apartment(b.id, second, mirrored);
    state.floor = Math.min(b.floors, Math.max(b.first, Number(third)));
    state.redraw = redraw;
    state.onDetails = () => detailsDialog(b, state.flat);
    state.onBooking = (id) => bookingDialog(b, state.flat, state.floor, id, redraw);
  }
  const inset = redraw();
  const options = { inset };

  if (overview) {
    title.textContent = '';
    director.complex({ ...options, onPick: (id) => go(`#/b/${id}`) });
    say('Нажмите на дом, чтобы выбрать этаж');
  } else if (yard) {
    director.outing(state.place, {
      onPlace: (index) => {
        title.textContent = director.places[index].name;
        if (index === state.place) return;
        state.place = index;
        redraw();
      },
    });
    say('Проведите по экрану, чтобы осмотреться. Нажмите на метку или на дорожку, чтобы пройти');
  } else if (name === 'b') {
    title.textContent = `Дом ${b.id}. ${b.use}`;
    director.tower(b, state.floor, options);
    say('Выберите этаж на фасаде или в нижней панели');
  } else if (name === 'f') {
    title.textContent = `Дом ${b.id}, этаж ${state.floor}`;
    director.floor(b, state.floor, options);
    say(isOffice(b) ? 'Выберите офис' : 'Выберите квартиру');
  } else if (name === 'a') {
    title.textContent = `Дом ${b.id}, ${isOffice(b) ? 'офис' : 'тип'} ${state.flat.id}`;
    director.flat(b, state.floor, state.flat.id, state.flat.mirrored, {
      ...options,
      onRoom: (index) => { pendingRoom = index; go(`#/w/${unitId(b, state.flat, state.floor)}`); },
    });
    say('Нажмите на комнату, чтобы зайти в неё');
  } else {
    title.textContent = '';
    director.stroll(b, state.floor, state.flat, {
      startRoom: pendingRoom ?? Math.max(0, state.flat.rooms.findIndex((r) => r.kind === 'living')),
      onRoom: (index) => {
        title.textContent = state.flat.rooms[index].name;
        resumeRoom = index;
      },
    });
    pendingRoom = null;
    say('Проведите по экрану, чтобы осмотреться. Нажмите на метку или на пол, чтобы пройти');
  }
}

const WAITING = { f: 'Открываем этаж', a: 'Открываем квартиру', w: 'Заходим в квартиру' };

// Keeps the present view while the rooms of a house are still being fetched, then goes on if the visitor still wants to.
function wait(name, [id, type, , mirrored], hash) {
  waiting.firstElementChild.textContent = WAITING[name];
  waiting.classList.remove('failed');
  waiting.hidden = false;
  progress(0);
  director.reach(building(id), progress, name === 'w' ? { id: type, mirrored: mirrored === '1' } : null).then(() => {
    if (currentHash() === hash) route();
  }, (error) => {
    console.error(error);
    if (currentHash() !== hash) return;
    waiting.firstElementChild.textContent = 'Не удалось загрузить. Проверьте интернет и выберите ещё раз';
    waiting.classList.add('failed');
    history.replaceState(null, '', shown ?? '#/3d');
  });
}

// The opening address and the old address of the aerial picture both lead to the 3D model.
function currentHash() {
  const hash = location.hash;
  if (hash && hash !== '#' && hash !== '#/') return hash;
  history.replaceState(null, '', '#/3d');
  return '#/3d';
}

function route() {
  if (!stage) return;
  const hash = currentHash();
  const [name = '', ...params] = hash.replace(/^#\//, '').split('/');
  document.querySelectorAll('dialog.sheet-dialog').forEach((d) => d.close());
  waiting.hidden = true;
  if (PAGES[name]) {
    // Pages lie over the world, which stays where the visitor left it.
    if (shown === null) { world('3d', []); shown = '#/3d'; }
    pageBody.replaceChildren();
    PAGES[name](pageBody);
    page.hidden = false;
    pageBody.scrollTop = 0;
    return;
  }
  page.hidden = true;
  pageBody.replaceChildren();
  if (hash === shown) return;
  if (name in WAITING && !director.ready(name, building(params[0]), { id: params[1], mirrored: params[3] === '1' })) {
    if (shown === null) { world('3d', []); shown = '#/3d'; }
    wait(name, params, hash);
    return;
  }
  // Entering or leaving a flat or the yard jumps the picture.
  const jumps = (target) => /^#\/[wy]\b/.test(target ?? '');
  const cut = shown !== null && (jumps(shown) || jumps(hash));
  shown = hash;
  const show = () => {
    last = { name: ['3d', 'y', 'b', 'f', 'a', 'w'].includes(name) ? name : '3d', params };
    world(last.name, last.params);
  };
  if (!cut) {
    show();
    return;
  }
  // Stepping indoors or out jumps the camera, so it happens behind a short fade.
  fade.classList.add('on');
  clearTimeout(fading);
  fading = setTimeout(() => {
    show();
    requestAnimationFrame(() => requestAnimationFrame(() => fade.classList.remove('on')));
  }, 230);
}

// A new finish changes the whole picture at once, so it happens behind a short fade.
function restyle(id) {
  fade.classList.add('on');
  clearTimeout(fading);
  fading = setTimeout(async () => {
    await director.setStyle(id);
    if (last.name === 'w') pendingRoom = resumeRoom;
    world(last.name, last.params);
    requestAnimationFrame(() => requestAnimationFrame(() => fade.classList.remove('on')));
  }, 230);
}

window.addEventListener('hashchange', route);

route();
worldReady.then(() => {
  loading.hidden = true;
  route();
}, () => {
  loading.replaceChildren(h('strong', null, 'Neo City'), h('p', null, 'Не удалось загрузить 3D. Проверьте интернет и обновите страницу.'));
  loading.hidden = false;
});
