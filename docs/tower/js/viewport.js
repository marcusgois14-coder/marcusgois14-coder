// Viewport metrics shared by every view: size, input type and the room the chrome takes.
export function createViewport() {
  const coarse = matchMedia('(pointer: coarse)');
  const header = document.querySelector('.top');
  const panel = document.getElementById('panel');
  const hint = document.getElementById('hint');
  const legal = document.getElementById('legal');
  const vp = {
    w: 1,
    h: 1,
    portrait: false,
    coarse: false,
    sheet: false, // floor-plan panel is a bottom sheet
    headerBottom: 0,
    footer: 0, // height of the hint / legal block at the bottom
    panelW: 0,
    panelH: 0,
    measure() {
      vp.w = window.innerWidth;
      vp.h = window.innerHeight;
      vp.portrait = vp.h > vp.w;
      vp.coarse = coarse.matches;
      vp.headerBottom = header.getBoundingClientRect().bottom;
      vp.panelW = panel.offsetWidth;
      vp.panelH = panel.offsetHeight;
      vp.sheet = vp.panelW > vp.w * 0.7;
      vp.footer = vp.h - Math.min(hint.getBoundingClientRect().top, legal.getBoundingClientRect().top);
      document.documentElement.style.setProperty('--header-b', `${Math.round(vp.headerBottom)}px`);
    },
  };
  return vp;
}
