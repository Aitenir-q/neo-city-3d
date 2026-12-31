import { s } from './ui.js?v=f8f2170ace';

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  walker: 'M13 4.5a1.5 1.5 0 1 0 0-.01M11 8l-3 2v4M11 8l1 6 3 3v4M12 14l-2 4-2 3M11 9l3 3h3',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.500 10c0 5.4-7.500 10-7.500 10z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.500v.5',
  plan: 'M4 4h16v16H4zM4 12h8V4M12 20v-5h8',
  home: 'M3.500 11.500L12 4l8.500 7.500M6 10v10h12V10',
  search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21',
  rotate: 'M20 12a8 8 0 1 1-2.400-5.700M20 4v4h-4',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4',
  book: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z',
  cube: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
  close: 'M5 5l14 14M19 5L5 19',
  menu: 'M4 7h16M4 12h16M4 17h16',
};

export const icon = (name, size = 20) => s('svg', { class: 'icon', viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true' },
  s('path', { d: PATHS[name] }));
