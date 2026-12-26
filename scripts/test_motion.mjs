import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const code = readFileSync(new URL("../dist/motion-v4.js", import.meta.url), "utf8");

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

function setupExposure() {
  const events = {}, classes = new Set(), observers = [];
  const root = {scrollHeight: 3000, style: {setProperty() {}}, classList: {
    toggle: (name, state) => state ? classes.add(name) : classes.delete(name)
  }};
  function target(loop) {
    const state = new Set();
    return {
      state,
      hasAttribute: (name) => name === "data-loop" && loop,
      classList: {toggle: (name, active) => active ? state.add(name) : state.delete(name)}
    };
  }
  const loop = target(true), reveal = target(false);
  class FakeObserver {
    constructor(callback, options) {this.callback = callback; this.options = options; this.targets = new Set(); observers.push(this);}
    observe(el) {this.targets.add(el);}
    unobserve(el) {this.targets.delete(el);}
    report(el, ratio) {this.callback([{target: el, isIntersecting: ratio > 0, intersectionRatio: ratio}]);}
  }
  const pref = {matches: false, addEventListener(event, listener) {events.preference = listener;}};
  const document = {
    hidden: false, documentElement: root,
    querySelectorAll: (selector) => selector === "[data-loop]" ? [loop] : selector === "[data-reveal]" ? [reveal] : [],
    querySelector: (selector) => selector === ".masthead" ? {getBoundingClientRect: () => ({height: 68})} : null,
    addEventListener: (event, listener) => events[event] = listener
  };
  const window = {
    matchMedia: () => pref, innerHeight: 800, scrollY: 0,
    IntersectionObserver: FakeObserver, addEventListener() {}
  };
  vm.runInNewContext(code, {document, window, IntersectionObserver: FakeObserver, requestAnimationFrame: () => 1, cancelAnimationFrame() {}});
  const visibility = observers.find(item => Array.isArray(item.options.threshold));
  assert(visibility.targets.has(loop));
  assert(visibility.targets.has(reveal));
  assert(classes.has("loop-enabled") && classes.has("reveal-enabled"));
  visibility.report(loop,.35);
  assert(loop.state.has("loop-visible"));
  visibility.report(loop,.02);
  assert(!loop.state.has("loop-visible"));
  visibility.report(loop,0);
  assert(!loop.state.has("loop-visible"));
  visibility.report(reveal,.5);
  assert(reveal.state.has("did-enter"));
  assert(!visibility.targets.has(reveal), "entry transitions run only once");
  document.hidden = true;
  events.visibilitychange();
  assert(classes.has("page-hidden"), "background tabs pause looping animations");
  document.hidden = false;
  events.visibilitychange();
  assert(!classes.has("page-hidden"));
  pref.matches = true;
  events.preference();
  assert(!classes.has("motion-enabled"), "OS reduced-motion disables loops and reveals");
}
setupExposure();
console.log("Exposure checks passed: offscreen pause, background pause, reveal once");
