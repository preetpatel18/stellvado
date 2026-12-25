import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import test, { after, before, type TestContext } from "node:test";
import jwt from "jsonwebtoken";
import mongoose, { Types } from "mongoose";
import { app } from "../server/app.js";
import { AuditLog } from "../server/models/AuditLog.js";
import { Notification } from "../server/models/Notification.js";
import { Store } from "../server/models/Store.js";
import { Timesheet } from "../server/models/Timesheet.js";
import { User, type UserRole } from "../server/models/User.js";
import { UserSession } from "../server/models/UserSession.js";
import { ReturnReceipt } from "../server/models/ReturnReceipt.js";

let server: Server;
let apiUrl: string;
before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  apiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});
after(() => new Promise<void>((resolve) => server.close(() => resolve())));

function signedIn(t: TestContext, role: UserRole, revoked = false) {
  // Exercise the real session middleware and model queries with local database fixtures.
  Object.defineProperty(mongoose.connection, "readyState", { configurable: true, value: 1 });
  t.after(() => Reflect.deleteProperty(mongoose.connection, "readyState"));
  const user = {
    _id: new Types.ObjectId(), store: new Types.ObjectId(), role, name: "Sam Rivera",
    status: "Active", notificationPreferences: { messages: true, operations: false }
  };
  const session = {
    _id: new Types.ObjectId(), user: user._id, expiresAt: new Date(Date.now() + 60_000),
    revokedAt: revoked ? new Date() : null
  };
  t.mock.method(User.collection, "findOne", async () => user);
  t.mock.method(UserSession.collection, "findOne", async () => session);
  t.mock.method(UserSession.collection, "updateOne", async () => ({ matchedCount: 1 }));
  const token = jwt.sign({ id: user._id.toString(), sid: session._id.toString() }, process.env.JWT_SECRET ?? "dev-secret");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  return { user, headers };
}

test("health reports an offline database and active API areas report unavailability", async () => {
  const health = await fetch(`${apiUrl}/health`);
  assert.equal(health.status, 503);
  assert.equal((await health.json()).database.connected, false);
  assert.equal((await fetch(`${apiUrl}/stores`)).status, 503);
});

test("the retired messaging API returns 404 for conversations and sends", async () => {
  assert.equal((await fetch(`${apiUrl}/messages/conversations`)).status, 404);
  assert.equal((await fetch(`${apiUrl}/messages`, { method: "POST" })).status, 404);
});

test("a revoked session cannot load the profile", async (t) => {
  const { headers } = signedIn(t, "Employee", true);
  assert.equal((await fetch(`${apiUrl}/auth/me`, { headers })).status, 401);
});

test("profiles return operational preferences for users with legacy settings", async (t) => {
  const { headers } = signedIn(t, "Employee");
  const response = await fetch(`${apiUrl}/auth/me`, { headers });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).user.notificationPreferences, {
    inApp: true, operations: false, requests: true, security: true
  });
});

test("an owner can list stores and cannot clock in", async (t) => {
  const { headers } = signedIn(t, "Owner");
  t.mock.method(Store.collection, "find", () => ({ toArray: async () => [] }));
  const stores = await fetch(`${apiUrl}/stores`, { headers });
  assert.equal(stores.status, 200);
  assert.deepEqual(await stores.json(), []);
  assert.equal((await fetch(`${apiUrl}/timesheets/clock-in`, { method: "POST", headers })).status, 403);
});

test("store administrators cannot list the owner portfolio", async (t) => {
  const { headers } = signedIn(t, "Administrator");
  assert.equal((await fetch(`${apiUrl}/stores`, { headers })).status, 403);
});

const correction = "I finished at 17:30 after covering the closing shift.";

for (const [original, expected] of [["Active", "Active"], ["Completed", "Adjustment Requested"]]) {
  test(`a correction on a timesheet with status ${original} records the reason and alerts the supervisor`, async (t) => {
    const { user, headers } = signedIn(t, "Employee");
    const row = {
      _id: new Types.ObjectId(), employee: user._id, employeeName: user.name, store: user.store,
      department: "Print", date: "2026-06-01", clockIn: "09:00",
      clockOut: original === "Completed" ? "17:00" : null, status: original
    };
    const supervisor = { _id: new Types.ObjectId(), role: "Manager", store: user.store };
    t.mock.method(Timesheet.collection, "findOne", async () => row);
    const save = t.mock.method(Timesheet.collection, "updateOne", async () => ({ matchedCount: 1 }));
    const audit = t.mock.method(AuditLog.collection, "insertOne", async () => ({ acknowledged: true }));
    const recipients = t.mock.method(User.collection, "find", () => ({ toArray: async () => [supervisor] }));
    const alerts = t.mock.method(Notification.collection, "insertMany", async () => ({ acknowledged: true }));

    const response = await fetch(`${apiUrl}/timesheets/adjustment-request`, {
      method: "POST", headers, body: JSON.stringify({ timesheetId: row._id, message: correction })
    });
    assert.equal(response.status, 201);
    const { timesheet } = await response.json();
    assert.equal(timesheet.status, expected);
    assert.equal(timesheet.adjustmentReason, correction);
    assert.equal(save.mock.callCount(), 1);
    const auditEntry = audit.mock.calls[0].arguments[0];
    assert.ok(auditEntry);
    assert.equal(auditEntry.entity, "Timesheet");
    assert.deepEqual(auditEntry.metadata, { reason: correction });
    const audience = recipients.mock.calls[0].arguments[0];
    assert.ok(audience);
    assert.deepEqual(audience.store, user.store);
    assert.deepEqual(new Set(audience.role.$in), new Set(["Manager", "Administrator"]));
    const documents = alerts.mock.calls[0].arguments[0];
    assert.ok(documents && documents.length === 1);
    const [alert] = documents;
    assert.deepEqual(alert.recipient, supervisor._id);
    assert.equal(alert.link, "/timesheets");
    assert.equal(alert.category, "requests");
    assert.ok(alert.body.includes(correction));
  });
}

test("a correction is limited to the employee's own timesheet and store", async (t) => {
  const { user, headers } = signedIn(t, "Employee");
  const timesheetId = new Types.ObjectId();
  const lookup = t.mock.method(Timesheet.collection, "findOne", async () => null);
  const response = await fetch(`${apiUrl}/timesheets/adjustment-request`, {
    method: "POST", headers, body: JSON.stringify({ timesheetId, message: correction })
  });
  assert.equal(response.status, 404);
  const filter = lookup.mock.calls[0].arguments[0];
  assert.ok(filter);
  assert.deepEqual(filter._id, timesheetId);
  assert.deepEqual(filter.employee, user._id);
  assert.deepEqual(filter.store, user.store);
});

test("the notification feed opens earlier correction requests in timesheets and retains operational links", async (t) => {
  const { user, headers } = signedIn(t, "Manager");
  const notifications = [
    { _id: new Types.ObjectId(), recipient: user._id, type: "Request", category: "requests", link: "/messages" },
    { _id: new Types.ObjectId(), recipient: user._id, type: "Alert", category: "operations", link: "/inventory" }
  ];
  const find = t.mock.method(Notification.collection, "find", () => ({ toArray: async () => notifications }));
  const response = await fetch(`${apiUrl}/notifications`, { headers });
  assert.equal(response.status, 200);
  const rows: { link: string }[] = await response.json();
  assert.deepEqual(rows.map((row) => row.link), ["/timesheets", "/inventory"]);
  const filter = find.mock.calls[0].arguments[0];
  assert.ok(filter);
  assert.deepEqual(filter.recipient, user._id);
  assert.deepEqual(filter.type, { $ne: "Message" });
  assert.deepEqual(filter.category, { $ne: "messages" });
});

test("return receipt photos reject malformed images and scope reads to the signed-in store", async (t) => {
  const { user, headers } = signedIn(t, "Employee");
  const bad = await fetch(`${apiUrl}/return-receipts`, { method: "POST", headers, body: JSON.stringify({ image: "data:image/jpeg;base64,YWJj" }) });
  assert.equal(bad.status, 400);
  let observedStore: unknown;
  t.mock.method(ReturnReceipt.collection, "findOne", async (filter: { store?: unknown }) => { observedStore = filter.store; return null; });
  const missing = await fetch(`${apiUrl}/return-receipts/${new Types.ObjectId()}`, { headers });
  assert.equal(missing.status, 404);
  assert.equal(String(observedStore), String(user.store));
});

test("return receipt photos are saved and can be viewed by the same store", async (t) => {
  const { user, headers } = signedIn(t, "Employee");
  let saved: Record<string, unknown> = {};
  t.mock.method(ReturnReceipt.collection, "insertOne", async (doc: Record<string, unknown>) => {
    saved = doc;
    return { acknowledged: true, insertedId: doc._id };
  });
  const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
  const response = await fetch(`${apiUrl}/return-receipts`, { method: "POST", headers, body: JSON.stringify({ image }) });
  assert.equal(response.status, 201);
  const created = await response.json() as { _id: string; color: string; image?: string };
  assert.equal(created.color, "Unknown");
  assert.equal(created.image, undefined);
  assert.equal(String(saved.store), String(user.store));
  t.mock.method(ReturnReceipt.collection, "findOne", async () => saved);
  const detail = await fetch(`${apiUrl}/return-receipts/${created._id}`, { headers });
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).image, image);
});

test("receipt confirmation validates count and scopes updates", async (t) => {
  const { user, headers } = signedIn(t, "Employee");
  const id = new Types.ObjectId();
  let scoped: unknown;
  let changes: any;
  t.mock.method(ReturnReceipt.collection, "findOneAndUpdate", async (filter: any, update: any) => { scoped = filter.store; changes = update.$set; return { _id: id, store: user.store, color: "Blue", packageCount: 7 }; });
  const invalid = await fetch(`${apiUrl}/return-receipts/${id}`, { method: "PATCH", headers, body: JSON.stringify({ color: "Blue", packageCount: -1 }) });
  assert.equal(invalid.status, 400);
  const valid = await fetch(`${apiUrl}/return-receipts/${id}`, { method: "PATCH", headers, body: JSON.stringify({ color: "Blue", packageCount: 7 }) });
  assert.equal(valid.status, 200);
  assert.equal(String(scoped), String(user.store));
  assert.equal(changes.packageCount, 7);
  assert.equal(changes.color, "Blue");
});