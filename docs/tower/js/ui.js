// DOM for the floor-plan side panel, the room hotspots and the interior bottom bar.
import * as THREE from 'three';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five'];

export function createUI({ rooms, coarse, onRoom, onBackTower, onBackPlan }) {
  const $ = (id) => document.getElementById(id);
  const el = {
    eyebrow: $('panelEyebrow'),
    title: $('panelTitle'),
    beds: $('statBeds'),
    baths: $('statBaths'),
    sqft: $('statSqft'),
    priceLabel: document.querySelector('.panel__price span'),
    price: $('panelPrice'),
    copy: $('panelCopy'),
    roomList: $('panelRooms'),
    hotspots: $('hotspots'),
    barEyebrow: $('barEyebrow'),
    barTitle: $('barTitle'),
    tabs: $('barTabs'),
  };

  const hots = [];
  const tabs = [];
  for (const room of rooms) {
    const li = document.createElement('li');
    const link = document.createElement('button');
    link.type = 'button';
    link.textContent = room.label;
    link.addEventListener('click', () => onRoom(room.id));
    li.append(link);
    el.roomList.append(li);

    const hot = document.createElement('button');
    hot.type = 'button';
    hot.className = 'hot';
    hot.setAttribute('aria-label', `Enter ${room.label}`);
    hot.innerHTML = '<span class="hot__dot"></span><span class="hot__label"></span>';
    hot.lastChild.textContent = room.label;
    hot.addEventListener('click', () => {
      // touch: first tap opens the label, second tap enters
      if (coarse && !hot.classList.contains('is-open')) {
        closeHotspots();
        hot.classList.add('is-open');
        return;
      }
      onRoom(room.id);
    });
    el.hotspots.append(hot);
    hots.push({ id: room.id, node: hot, x: -1, y: -1 });

    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tab';
    tab.setAttribute('role', 'tab');
    tab.textContent = room.label;
    tab.addEventListener('click', () => onRoom(room.id));
    el.tabs.append(tab);
    tabs.push({ id: room.id, node: tab });
  }
  $('backTower').addEventListener('click', onBackTower);
  $('backPlan').addEventListener('click', onBackPlan);
  for (const node of document.querySelectorAll('[data-inert]')) {
    node.addEventListener('click', (e) => e.preventDefault());
  }

  function closeHotspots() {
    for (const h of hots) h.node.classList.remove('is-open');
  }

  function setFloor(info) {
    el.eyebrow.textContent = `Floor ${info.floor} · ${info.statusLabel}`;
    el.title.textContent = info.name;
    el.beds.textContent = info.beds;
    el.baths.textContent = info.baths;
    el.sqft.textContent = info.sqftLabel;
    el.priceLabel.textContent = info.status === 'sold' ? 'Last sold' : 'From';
    el.price.textContent = info.price;
    const balcony = Math.round((info.sqft * 0.083) / 10) * 10;
    el.copy.textContent =
      `A bay-facing ${WORDS[info.beds] || info.beds}-bedroom wrapped in floor-to-ceiling glass, with an open ` +
      `chef’s kitchen, a primary suite with spa bath and a ${balcony} SF balcony over the water.`;
    el.barEyebrow.textContent = `Floor ${info.floor} · ${info.name}`;
  }

  function setRoom(id) {
    for (const t of tabs) {
      const on = t.id === id;
      t.node.classList.toggle('is-active', on);
      t.node.setAttribute('aria-selected', on);
      if (on) el.barTitle.textContent = t.node.textContent;
    }
  }

  // Pin each hotspot to its room anchor in the dollhouse.
  const v = new THREE.Vector3();
  function placeHotspots(apartment, size) {
    for (const h of hots) {
      v.copy(apartment.anchor(h.id)).project(apartment.camera);
      const x = Math.round((v.x * 0.5 + 0.5) * size.w * 2) / 2;
      const y = Math.round((-v.y * 0.5 + 0.5) * size.h * 2) / 2;
      if (x === h.x && y === h.y) continue;
      h.x = x;
      h.y = y;
      h.node.style.transform = `translate3d(${x}px,${y}px,0)`;
    }
  }

  return { setFloor, setRoom, placeHotspots, closeHotspots };
}
