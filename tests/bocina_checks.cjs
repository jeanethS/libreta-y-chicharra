"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("chicharra/static/bocina.html", "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

class Element {
  constructor(id, source) {
    this.id = id;
    this.children = [];
    this.className = "";
    this.hidden = /\shidden(?:\s|>)/.test(source);
    this.checked = /\schecked(?:\s|>)/.test(source);
    this.attributes = {};
    for (const match of source.matchAll(/([\w-]+)="([^"]*)"/g)) {
      this.attributes[match[1]] = match[2];
    }
    this._textContent = "";
  }
  get textContent() { return this._textContent; }
  set textContent(value) {
    this._textContent = String(value);
    if (!value) this.children = [];
  }
  get firstChild() { return this.children[0] || null; }
  get lastChild() { return this.children[this.children.length - 1] || null; }
  getAttribute(name) { return this.attributes[name] || null; }
  insertBefore(child) { this.children.unshift(child); }
  removeChild(child) { this.children.splice(this.children.indexOf(child), 1); }
}

function flush() {
  return new Promise((resolve) => setImmediate(resolve));
}

function boot({responses, wakeLock} = {}) {
  const elements = {};
  for (const match of html.matchAll(/<[^>]+\sid="([^"]+)"[^>]*>/g)) {
    elements[match[1]] = new Element(match[1], match[0]);
  }
  const documentListeners = {};
  const document = {
    visibilityState: "visible",
    getElementById: (id) => elements[id] || null,
    createElement: () => new Element("", ""),
    addEventListener: (name, callback) => { documentListeners[name] = callback; },
  };
  const calls = [];
  const spoken = [];
  let tones = 0;
  let interval;
  const queue = [...(responses || [])];
  const navigator = {};
  if (wakeLock !== undefined) navigator.wakeLock = wakeLock;

  class AudioContext {
    constructor() { this.currentTime = 0; this.destination = {}; }
    createOscillator() {
      return {
        frequency: {value: 0},
        connect() {},
        start() { tones += 1; },
        stop() {},
      };
    }
  }
  function SpeechSynthesisUtterance(text) { this.text = text; }

  const context = {
    AudioContext,
    URLSearchParams,
    SpeechSynthesisUtterance,
    document,
    location: {hash: "#token=tok-secreto"},
    navigator,
    speechSynthesis: {
      speak: (utterance) => spoken.push(utterance.text),
      cancel: () => { spoken.length = 0; },
    },
    fetch: (url, options) => {
      calls.push({url, options});
      const response = queue.shift();
      if (response instanceof Error) return Promise.reject(response);
      if (response && response.status) {
        return Promise.resolve({ok: false, status: response.status});
      }
      return Promise.resolve({ok: true, json: () => Promise.resolve(response)});
    },
    setInterval: (callback) => { interval = callback; },
    clearInterval() {},
    console,
  };
  context.window = context;
  vm.runInNewContext(script, context, {filename: "bocina.html"});
  return {
    calls,
    document,
    elements,
    spoken,
    get tones() { return tones; },
    async flush() { await flush(); await flush(); },
    async tick() { interval(); await this.flush(); },
    setVisibility(state) {
      document.visibilityState = state;
      documentListeners.visibilitychange();
    },
  };
}

function ok(ultimo, pregones = []) {
  return {ultimo, pregones};
}

async function wakeLockScenario() {
  let requests = 0;
  const lock = {addEventListener() {}};
  const env = boot({
    responses: [ok(0)],
    wakeLock: {request: async (kind) => {
      assert.equal(kind, "screen");
      requests += 1;
      return lock;
    }},
  });
  await env.flush();
  env.elements.activar.onclick();
  await env.flush();
  assert.equal(requests, 1, "activation should request a screen wake lock");
  env.setVisibility("hidden");
  env.setVisibility("visible");
  await env.flush();
  assert.equal(requests, 2, "returning visible should reacquire the wake lock");

  const unsupported = boot({responses: [ok(0)]});
  await unsupported.flush();
  unsupported.elements.activar.onclick();
  assert.match(unsupported.elements.estado.textContent, /no permite mantenerla encendida/i);

  const refused = boot({
    responses: [ok(0)],
    wakeLock: {request: async () => { throw new Error("denied"); }},
  });
  await refused.flush();
  refused.elements.activar.onclick();
  await refused.flush();
  assert.match(refused.elements.estado.textContent, /no se pudo mantener la pantalla encendida/i);
}

async function outageScenario() {
  const env = boot({responses: [
    ok(10, [{id: 10, texto: "histórico secreto"}]),
    new Error("offline"),
    {status: 401},
    ok(12, [
      {id: 11, texto: "¡Cayeron 20! Referencia AAAA"},
      {id: 12, texto: "¡Cayeron 30! Referencia BBBB"},
    ]),
    ok(12),
    new Error("offline again"),
  ]});
  await env.flush();
  assert.equal(env.elements.lista.children.length, 0, "history should not be displayed");
  env.elements.activar.onclick();

  await env.tick();
  assert.equal(env.elements.alerta.hidden, false, "outage warning should fill the active UI");
  assert.equal(env.elements.alerta.getAttribute("role"), "alert");
  assert.equal(env.tones, 1, "first failure should sound one alert tone");

  await env.tick();
  assert.equal(env.tones, 1, "the same outage must stay silent after its first tone");
  assert.ok(!env.elements.estado.textContent.includes("tok-secreto"), "token must not leak into errors");

  await env.tick();
  assert.equal(env.elements.alerta.hidden, true, "recovery should dismiss the warning");
  assert.match(env.elements.estado.textContent, /escuchando pagos/i);
  assert.deepEqual(env.spoken.slice(1), [
    "¡Cayeron 20! Referencia AAAA",
    "¡Cayeron 30! Referencia BBBB",
  ]);
  assert.equal(env.elements.lista.children.length, 1, "only the latest payment should remain visible");
  assert.equal(env.elements.lista.firstChild.textContent, "¡Cayeron 30! Referencia BBBB");

  await env.tick();
  assert.equal(env.spoken.length, 3, "a repeated poll must not announce payments twice");
  await env.tick();
  assert.equal(env.tones, 2, "a later outage should sound its own single alert");
  assert.deepEqual(env.calls.map((call) => call.url), [
    "/bocina/eventos?desde=0",
    "/bocina/eventos?desde=10",
    "/bocina/eventos?desde=10",
    "/bocina/eventos?desde=10",
    "/bocina/eventos?desde=12",
    "/bocina/eventos?desde=12",
  ]);
  for (const call of env.calls) {
    assert.equal(call.options.headers.Authorization, "Bearer tok-secreto");
    assert.ok(!call.url.includes("tok-secreto"), "token belongs only in the auth header");
  }
}

async function discreetScenario() {
  const env = boot({responses: [
    ok(3),
    ok(4, [{id: 4, texto: "Pago pendiente de locución por 300"}]),
    ok(5, [{id: 5, texto: "¡Cayeron 500! Referencia 4F2A"}]),
    ok(6, [{id: 6, texto: "Ojo: llegó otro pago de $500 al QR ya pagado. No se contó como venta. Referencia 4F2A"}]),
  ]});
  await env.flush();
  env.elements.activar.onclick();
  await env.tick();
  assert.match(env.spoken.at(-1), /300/);
  env.elements.discreto.checked = true;
  env.elements.discreto.onchange();
  assert.ok(!env.spoken.some(t => t.includes("300")), "el modo discreto debe cortar la cola de voz");
  await env.tick();

  assert.equal(env.elements.lista.children.length, 1);
  assert.match(env.elements.lista.firstChild.textContent, /pago confirmado/i);
  assert.ok(!env.elements.lista.firstChild.textContent.includes("500"));
  assert.ok(!env.elements.lista.firstChild.textContent.includes("4F2A"));
  assert.match(env.spoken.at(-1), /pago confirmado/i);
  assert.ok(!env.spoken.at(-1).includes("500"));
  assert.ok(!env.spoken.at(-1).includes("4F2A"));
  await env.tick();
  assert.match(env.spoken.at(-1), /no se contó como venta/i);
  assert.ok(!env.spoken.at(-1).includes("500"));
  assert.ok(!env.spoken.at(-1).includes("4F2A"));
}

const scenarios = {
  "wake-lock": wakeLockScenario,
  outage: outageScenario,
  discreet: discreetScenario,
};

scenarios[process.argv[2]]().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
