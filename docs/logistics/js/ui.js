// HUD: scene tabs, info card copy, progress line, 3D-anchored hotspots with popovers, phone menu.
import * as THREE from 'three';
import { HOTSPOTS, SCENES, TABS } from './config.js';
import { saturate } from './util.js';

const $ = (s, el = document) => el.querySelector(s);
const icon = (name) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;

export function createUI({ scroll, stops, camera, groundY }) {
  const stageEl = $('#stage'), card = $('#card'), title = $('#cardTitle'), text = $('#cardText');
  const tabsEl = $('#tabs'), bar = $('#progressBar'), layer = $('#hotspots');
  const stopU = Object.fromEntries(stops.map((s) => [s.name, s.u]));

  // ---- inert chrome links
  document.addEventListener('click', (e) => { if (e.target.closest('[data-inert]')) e.preventDefault(); });

  // ---- phone menu
  const menuBtn = $('#menuBtn'), menu = $('#menu');
  const setMenu = (open) => { menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); };
  menuBtn.addEventListener('click', () => setMenu(menu.hidden));
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest('#menu, #menuBtn')) setMenu(false); });

  // ---- tabs
  tabsEl.innerHTML = TABS.map((t, i) => `<button class="tab" type="button" data-go="${t.go}" aria-label="${t.label}"><span class="tab__n">0${i + 1}</span><span class="tab__ic">${icon(t.icon)}</span><span class="tab__label">${t.label}</span></button>`).join('');
  const tabs = [...tabsEl.children];
  tabsEl.addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) scroll.go(b.dataset.go); });
  for (const b of document.querySelectorAll('[data-goto]')) b.addEventListener('click', (e) => { e.preventDefault(); scroll.go(b.dataset.goto); });

  // ---- card copy with a soft cross-fade
  let shown = '', swap = 0;
  function setScene(name) {
    if (name === shown || !SCENES[name]) return;
    const first = !shown;
    shown = name;
    tabs.forEach((b, i) => { const on = i === SCENES[name].tab; b.classList.toggle('is-active', on); b.setAttribute('aria-current', on ? 'true' : 'false'); });
    const apply = () => { title.textContent = SCENES[name].title; text.textContent = SCENES[name].text; card.classList.remove('is-swapping'); };
    clearTimeout(swap);
    if (first) apply(); else { card.classList.add('is-swapping'); swap = setTimeout(apply, 200); }
  }

  // ---- hotspots
  const spots = HOTSPOTS.map((h) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'hs';
    el.setAttribute('aria-label', h.title);
    el.innerHTML = `<span class="hs__dot"></span><span class="hs__pop" role="tooltip"><strong>${h.title}</strong>${h.text}</span>`;
    layer.appendChild(el);
    const pos = new THREE.Vector3(h.pos[0], h.pos[1], h.pos[2]);
    if (h.snap) pos.y = groundY(pos.x, pos.z) + h.pos[1];
    return { el, pos, u: stopU[h.scene], x: -1, y: -1, w: -1, on: false };
  });
  const closeAll = (except) => spots.forEach((s) => { if (s.el !== except) s.el.classList.remove('is-open'); });
  layer.addEventListener('click', (e) => { const el = e.target.closest('.hs'); if (!el) return; closeAll(el); el.classList.toggle('is-open'); });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.hs')) closeAll(null); });

  const v = new THREE.Vector3();
  let w = 1, h = 1, lastBar = -1;
  function resize() { w = stageEl.clientWidth; h = stageEl.clientHeight; }

  /** Per-frame: project hotspots, move the progress line, swap the card when the nearest stop changes. */
  function update(u, state) {
    setScene(state === 'truck' ? 'hq' : state);
    const p = u / scroll.last;
    if (Math.abs(p - lastBar) > 0.0005) { lastBar = p; bar.style.transform = `scaleX(${p.toFixed(4)})`; }
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i], weight = saturate(1.6 - Math.abs(u - s.u) * 4);
      let on = weight > 0.02;
      if (on) {
        v.copy(s.pos).project(camera);
        const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
        on = v.z < 1 && x > 24 && x < w - 24 && y > 70 && y < h - 30;
        if (on && (Math.abs(x - s.x) > 0.2 || Math.abs(y - s.y) > 0.2)) {
          s.x = x; s.y = y;
          s.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
          s.el.classList.toggle('hs--left', x > w * (w < 600 ? 0.5 : 0.62));
          s.el.classList.toggle('hs--below', y < 190);
        }
        if (on && Math.abs(weight - s.w) > 0.01) { s.w = weight; s.el.style.opacity = weight.toFixed(2); }
      }
      if (on !== s.on) { s.on = on; s.el.classList.toggle('is-on', on); if (!on) s.el.classList.remove('is-open'); }
    }
  }

  resize();
  return { update, resize };
}
