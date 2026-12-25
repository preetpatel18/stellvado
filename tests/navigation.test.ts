import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "../src/components/AppShell.js";
import { Settings } from "../src/pages/Settings.js";

const staffPages = ["/", "/calendar", "/inventory", "/print-jobs", "/problem-log", "/requests-off", "/return-receipts", "/settings", "/timesheets"];
const navigation = {
  Employee: staffPages,
  Manager: [...staffPages, "/management"],
  Administrator: [...staffPages, "/management"],
  Owner: ["/", "/management", "/settings"]
};

for (const [role, allowed] of Object.entries(navigation)) {
  test(`${role} sees its permitted navigation links and account settings`, (t) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    // A session saved before the update can still contain the retired preference.
    const user = { role, name: "Test User", notificationPreferences: { messages: true, inApp: true } };
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: { getItem: () => JSON.stringify({ token: "test-session", user }) }
    });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, "localStorage", original);
      else Reflect.deleteProperty(globalThis, "localStorage");
    });

    const markup = renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: ["/settings"] },
        createElement(Routes, null,
          createElement(Route, { element: createElement(AppShell) },
            createElement(Route, { path: "/settings", element: createElement(Settings) })
          )
        )
      )
    );

    const links = new Set(Array.from(markup.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g), ([, href]) => href));
    assert.deepEqual(links, new Set(allowed));
    assert.match(markup, /In-app notifications/);
    assert.match(markup, /Change Password/);
    assert.doesNotMatch(markup, /\bMessages\b/i);
  });
}
