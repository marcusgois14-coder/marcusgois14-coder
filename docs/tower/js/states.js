// State machine: "tower" (hero photograph), "floorplan" (cutaway model) and "interior" (a room).
// Requests are queued; an instant request fast-forwards any flight in progress and lands cleanly.
import { DEFAULT_FLOOR } from './floors.js';
import { ROOMS } from './media.js';

export const STATES = ['tower', 'floorplan', 'interior'];

export function createStates({ vp, tower, picker, plan, rooms, ui, flights, tweens, nextFrame, reduced }) {
  const body = document.body;
  const fade = document.getElementById('fade');
  let state = 'tower';
  let floor = DEFAULT_FLOOR;
  let room = ROOMS[0].id;
  let busy = false;
  let rushed = false;
  let instants = 0; // queued instant requests, which keep tweens fast-forwarding
  let chain = Promise.resolve();

  const setUI = (name) => {
    body.dataset.ui = name;
  };
  const band = () => tower.band(floor) || tower.band(DEFAULT_FLOOR);

  // the panel's size depends on its content, and the plan is framed around the panel
  function prepareFloor() {
    ui.setFloor(band().info);
    vp.measure();
    plan.layout();
  }

  async function land(name, { resetPlan = false, resetRoom = false } = {}) {
    if (name !== 'tower') prepareFloor();
    if (resetPlan) plan.reset();
    if (name === 'interior') ui.setRoom(room);
    await flights.settle(name, room, resetRoom);
    picker.setEnabled(name === 'tower');
    if (name === 'tower') picker.clear();
    state = name;
    body.dataset.state = name;
    setUI(name);
    if (name === 'floorplan') plan.invite(reduced());
    if (name === 'interior') rooms.invite(reduced());
  }

  // reduced motion (and floor changes away from the tower): dip to navy, swap, come back
  async function crossFade(name, opts) {
    setUI('none');
    await flights.prepare(name, room);
    fade.classList.add('is-on');
    await tweens.wait(0.2);
    await land(name, opts);
    await nextFrame();
    fade.classList.remove('is-on');
    await tweens.wait(0.2);
  }

  async function transition(name, opts) {
    if (!STATES.includes(name)) throw new Error(`Unknown state "${name}"`);
    const wantFloor = opts.floor && tower.band(opts.floor) ? opts.floor : floor;
    const wantRoom = ROOMS.some((r) => r.id === opts.room) ? opts.room : null;
    const from = state;
    const floorChanged = name !== 'tower' && wantFloor !== floor;
    const roomChanged = name === 'interior' && wantRoom && wantRoom !== room;
    if (name === from && !floorChanged && !roomChanged && !opts.instant) return;
    if (name !== 'tower') floor = wantFloor;
    if (wantRoom) room = wantRoom;
    else if (name === 'interior' && from !== 'interior') room = ROOMS[0].id;
    const fresh = { resetPlan: from === 'tower', resetRoom: from !== 'interior' || roomChanged };

    busy = true;
    body.classList.add('is-busy');
    try {
      if (opts.instant) {
        tweens.finish();
        await land(name, fresh);
      } else if (reduced() || (floorChanged && from !== 'tower')) {
        await crossFade(name, fresh);
      } else {
        // between rooms the bar stays, so the tab just tapped does not vanish
        if (from !== 'interior' || name !== 'interior') setUI('none');
        picker.setEnabled(false);
        plan.closeHots();
        if (from === 'tower') {
          prepareFloor();
          await flights.toPlan(band());
          if (name === 'interior') await flights.toRoom(room);
        } else if (from === 'floorplan' && name === 'interior') {
          await flights.toRoom(room);
        } else if (from === 'interior' && name === 'interior') {
          ui.setRoom(room);
          await rooms.swap(room);
        } else if (from === 'interior') {
          await flights.fromRoom();
          if (name === 'tower') await flights.toTower(band());
        } else {
          await flights.toTower(band());
        }
        await land(name);
      }
      await nextFrame();
    } finally {
      busy = false;
      body.classList.remove('is-busy');
      if (rushed) {
        rushed = false;
        tweens.skip = instants > 0;
      }
    }
  }

  // The screen changed size mid-flight: the flight was planned for the old one, so land it now.
  function rush() {
    if (!busy) return;
    rushed = true;
    tweens.skip = true;
    tweens.finish();
  }

  function go(name, opts = {}) {
    if (opts.instant) {
      instants++;
      tweens.skip = true;
      tweens.finish();
    }
    chain = chain.then(() => {
      if (opts.instant) {
        instants--;
        tweens.skip = instants > 0;
      }
      return transition(name, opts);
    });
    const result = chain;
    chain = chain.catch((err) => console.warn(err));
    return result;
  }

  return {
    go,
    land,
    rush,
    get state() {
      return state;
    },
    get busy() {
      return busy;
    },
  };
}
