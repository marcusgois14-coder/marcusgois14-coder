// Floor-plan panel (side card on desktop, bottom sheet on phones) and the interior bottom bar.
import { ROOMS } from './media.js';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];

export function createUI({ onRoom, onBackTower, onBackPlan }) {
  const $ = (id) => document.getElementById(id);
  const el = {
    eyebrow: $('panelEyebrow'),
    title: $('panelTitle'),
    beds: $('statBeds'),
    baths: $('statBaths'),
    sqft: $('statSqft'),
    priceLabel: $('priceLabel'),
    price: $('panelPrice'),
    copy: $('panelCopy'),
    barEyebrow: $('barEyebrow'),
    barTitle: $('barTitle'),
  };

  const tabs = ROOMS.map((room) => {
    const li = document.createElement('li');
    const link = document.createElement('button');
    link.type = 'button';
    link.textContent = room.label;
    link.addEventListener('click', () => onRoom(room.id));
    li.append(link);
    $('panelRooms').append(li);

    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tab';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-label', room.label);
    tab.innerHTML = '<span class="tab__long"></span><span class="tab__short"></span>';
    tab.firstChild.textContent = room.label;
    tab.lastChild.textContent = room.short;
    tab.addEventListener('click', () => onRoom(room.id));
    $('barTabs').append(tab);
    return { id: room.id, label: room.label, node: tab };
  });

  $('backTower').addEventListener('click', onBackTower);
  $('backPlan').addEventListener('click', onBackPlan);
  for (const node of document.querySelectorAll('[data-inert]')) node.addEventListener('click', (e) => e.preventDefault());

  return {
    setFloor(info) {
      el.eyebrow.textContent = `Floor ${info.label} · ${info.statusLabel}`;
      el.title.textContent = info.name;
      el.beds.textContent = info.beds;
      el.baths.textContent = info.baths;
      el.sqft.textContent = info.sqftLabel;
      el.priceLabel.textContent = info.status === 'sold' ? 'Last sold' : 'From';
      el.price.textContent = info.price;
      const balcony = Math.round((parseInt(info.sqftLabel.replace(',', ''), 10) * 0.083) / 10) * 10;
      el.copy.textContent =
        `A bay-facing ${WORDS[info.beds] || info.beds}-bedroom wrapped in floor-to-ceiling glass, with an open ` +
        `chef’s kitchen, a primary suite with spa bath and a ${balcony} SF balcony over the water.`;
      el.barEyebrow.textContent = `Floor ${info.label} · ${info.name}`;
    },
    setRoom(id) {
      for (const t of tabs) {
        const on = t.id === id;
        t.node.classList.toggle('is-active', on);
        t.node.setAttribute('aria-selected', on);
        if (on) el.barTitle.textContent = t.label;
      }
    },
  };
}
