import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";

const source = fs.readFileSync("admin-app/web/assets/admin.js", "utf8");
const code = source.slice(source.indexOf("// Fare changes are a single direct save."));
const panel = (poll, status, form = "") =>
  '<section data-fare-panel data-fare-poll="' +
  poll +
  '"><p data-fare-refresh-note>' +
  status +
  "</p>" +
  form +
  "</section>";
const form =
  '<form data-fares-form><input type="number" data-fare-input data-original="550" value="550" min="100" max="15000"><button data-fare-row-save>Save</button><button data-fare-save-all>Save all</button><span data-fare-form-status></span></form>';
function setup(html, result) {
  const dom = new JSDOM(html, {
    url: "https://example.com/admin/?page=pricing",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const { window } = dom;
  const timers = [],
    requests = [];
  window.setTimeout = (callback, delay) => {
    timers.push({ callback, delay });
    return timers.length;
  };
  window.AbortSignal.timeout = () => new window.AbortController().signal;
  window.fetch = async (url, options) => {
    requests.push({ url, options });
    return { ok: true, status: 200, text: async () => result };
  };
  window.eval(code);
  return { dom, window, timers, requests };
}

test("pending status polls every 15 seconds, updates panel and stops on Published", async () => {
  const { dom, window, timers, requests } = setup(
    panel(15, "Validating"),
    panel(0, "Published", form),
  );
  try {
    assert.equal(timers[0].delay, 15000);
    await timers.shift().callback();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, "/admin/?page=pricing");
    assert.equal(requests[0].options.credentials, "same-origin");
    assert.equal(
      window.document.querySelector("[data-fare-refresh-note]").textContent,
      "Published",
    );
    assert.equal(
      window.document.querySelector("[data-fares-form]").dataset.fareInitialized,
      "true",
    );
    assert.equal(timers.length, 0);
  } finally {
    dom.window.close();
  }
});

test("dirty fields survive scheduled refresh; overdue checks use slower interval", async () => {
  const { dom, window, timers, requests } = setup(
    panel(60, "Delayed", form),
    panel(0, "Published", form),
  );
  try {
    const input = window.document.querySelector("[data-fare-input]");
    input.value = "600";
    assert.equal(timers[0].delay, 60000);
    await timers.shift().callback();
    assert.equal(requests.length, 0);
    assert.equal(input.value, "600");
    input.value = "550";
    await timers.shift().callback();
    assert.equal(requests.length, 1);
    assert.equal(timers.length, 0);
  } finally {
    dom.window.close();
  }
});

test("terminal status does not poll", () => {
  const { dom, timers } = setup(panel(0, "Publication failed"), "");
  try {
    assert.equal(timers.length, 0);
  } finally {
    dom.window.close();
  }
});
