import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const code = readFileSync(new URL("../dist/motion-v2.js", import.meta.url), "utf8");

function setup(reduced = false) {
  const values = new Map(), classes = new Set(), pending = new Map();
  const events = {}, controlEvents = {};
  let id = 0, heroTop = 68;
  const root = {
    scrollHeight: 3000,
    style: {setProperty: (key, value) => values.set(key, value)},
    classList: {toggle: (name, state) => state ? classes.add(name) : classes.delete(name)}
  };
  const preference = {matches: reduced, addEventListener: (event, listener) => events.preference = listener};
  const hero = {
    dataset: {scene: "hero"},
    getBoundingClientRect: () => ({top: heroTop, height: 1100}),
    style: {setProperty: (key, value) => values.set(key, value)}
  };
  const control = {
    hidden: true, disabled: false,
    setAttribute: (key, value) => values.set(key, value),
    addEventListener: (event, listener) => controlEvents[event] = listener
  };
  const header = {getBoundingClientRect: () => ({height: 68})};
  const document = {
    documentElement: root, hidden: false,
    querySelectorAll: () => [hero],
    querySelector: (selector) => selector === ".masthead" ? header : control,
    addEventListener: (event, listener) => events[event] = listener
  };
  const window = {
    matchMedia: () => preference, innerHeight: 800, scrollY: 0,
    addEventListener: (event, listener) => events[event] = listener
  };
  const context = {
    document, window,
    requestAnimationFrame: (fn) => {pending.set(++id, fn); return id;},
    cancelAnimationFrame: (handle) => pending.delete(handle)
  };
  vm.runInNewContext(code, context);
  return {
    classes, values, pending, preference, control,
    runFrame: () => {
      const queued = Array.from(pending.values());
      pending.clear();
      queued.forEach(fn => fn());
    },
    scroll(y) {window.scrollY = y; heroTop = 68 - y; events.scroll();},
    changePreference(value) {preference.matches = value; events.preference();},
    pause() {controlEvents.click();}
  };
}

const normal = setup(false);
assert(normal.classes.has("motion-enabled"));
assert.equal(normal.control.hidden, false);
assert.equal(normal.values.get("aria-pressed"), "false");
normal.runFrame();
assert.equal(normal.values.get("--hero-progress"), "0.0000");
normal.scroll(145);
normal.scroll(165);
assert.equal(normal.pending.size, 1, "scroll events must be coalesced");
normal.runFrame();
assert(Number(normal.values.get("--hero-progress")) > 0);
normal.pause();
assert(normal.classes.has("motionless"));
assert.equal(normal.values.get("aria-pressed"), "true");
normal.scroll(300);
assert.equal(normal.pending.size, 0);
normal.pause();
assert(normal.classes.has("motion-enabled"));
normal.changePreference(true);
assert(normal.classes.has("motionless"));
assert.equal(normal.control.disabled, true);
assert.equal(normal.pending.size, 0);
normal.changePreference(false);
assert(normal.classes.has("motion-enabled"));

const reduced = setup(true);
assert(reduced.classes.has("motionless"));
assert(!reduced.classes.has("motion-enabled"));
assert.equal(reduced.control.disabled, true);
assert.equal(reduced.pending.size, 0);
reduced.scroll(300);
assert.equal(reduced.pending.size, 0);
console.log("Motion checks passed: scroll coalescing, toggle, reduced-motion preference");
