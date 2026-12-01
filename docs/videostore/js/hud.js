// VCR-style on-screen display: tape counter, section breadcrumb, hint line and the floating tape label.

import { ZONES, isCoarse } from './config.js';
import { FILMS, filmsOf, sectionById } from './catalog.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.counter = $('counter'); this.crumbLeft = $('crumbLeft'); this.crumbRight = $('crumbRight');
    this.prev = $('prevSection'); this.next = $('nextSection');
    this.hint = $('hint'); this.label = $('tapeLabel');
    this.labelTitle = this.label.querySelector('b'); this.labelSub = this.label.querySelector('i');
    this.lastSecond = -1; this.lastCrumb = -1; this.labelFilm = -1;
    this.start = performance.now();
    this.lists = Object.fromEntries(ZONES.map((z) => [z.left, filmsOf(z.left)]));
  }

  showHint(seconds = 7) {
    this.hint.textContent = isCoarse()
      ? 'DRAG UP TO WALK · DRAG SIDEWAYS TO LOOK · TAP A TAPE'
      : 'SCROLL TO WALK · MOVE TO LOOK · CLICK A TAPE';
    this.hint.classList.add('on');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => this.hint.classList.remove('on'), seconds * 1000);
  }

  hideHint() { clearTimeout(this.hintTimer); this.hint.classList.remove('on'); }

  // Tape counter since load ("SP 0:00:10") and the section breadcrumb for the camera position.
  update(s, zoneIndex) {
    const sec = Math.floor((performance.now() - this.start) / 1000);
    if (sec !== this.lastSecond) {
      this.lastSecond = sec;
      const m = Math.floor(sec / 60) % 60, h = Math.floor(sec / 3600);
      this.counter.textContent = `SP ${h}:${String(m).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }
    const zone = ZONES[zoneIndex], list = this.lists[zone.left];
    const z0 = Math.max(zone.s0, -0.5), f = Math.min(0.999, Math.max(0, (s + 1.2 - z0) / (zone.s1 - z0)));
    const i = Math.floor(f * list.length);
    const lo = list[Math.max(0, i - 1)].letter, hi = list[Math.min(list.length - 1, i + 1)].letter;
    const key = zoneIndex * 100 + i;
    if (key !== this.lastCrumb) {
      this.lastCrumb = key;
      this.crumbLeft.textContent = `${sectionById(zone.left).label} · ${lo === hi ? lo : `${lo}–${hi}`}`;
      this.crumbRight.textContent = sectionById(zone.right).label;
      this.prev.disabled = zoneIndex === 0;
      this.next.disabled = zoneIndex === ZONES.length - 1;
    }
  }

  // Floating title above the hovered tape; x/y in CSS pixels (pass film -1 to hide).
  setLabel(film, x, y) {
    if (film < 0) { if (this.labelFilm >= 0) { this.label.hidden = true; this.labelFilm = -1; } return; }
    if (film !== this.labelFilm) {
      const f = FILMS[film];
      this.labelTitle.textContent = f.title;
      this.labelSub.textContent = `${f.director} · ${f.year}`;
      this.label.hidden = false;
      this.labelFilm = film;
    }
    this.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }
}
