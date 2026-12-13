import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { bootstrapStoreDatabase, storeDatabaseName } from "../server/utils/storeDatabases.js";

test("a store keeps its assigned database when its number changes", () => {
  const databaseName = storeDatabaseName({ storeNumber: "1201" });
  assert.equal(databaseName, "storeops_1201");
  assert.equal(storeDatabaseName({ databaseName, storeNumber: "2045" }), databaseName);
});

test("provisioning a store writes its profile and creates operational collections", async (t) => {
  const store = { id: "store-1201", name: "Downtown", storeNumber: "1201" };
  const storeDb = mongoose.createConnection();
  t.after(() => storeDb.destroy());
  const useDb = t.mock.method(mongoose.connection, "useDb", () => storeDb);
  const profile = t.mock.method(storeDb.collection("storeprofile"), "updateOne", async () => ({}));
  const createCollection = t.mock.method(storeDb, "createCollection", async () => ({}));

  assert.equal(await bootstrapStoreDatabase(store), "storeops_1201");
  assert.equal(useDb.mock.calls[0].arguments[0], "storeops_1201");
  const [filter, update, options] = profile.mock.calls[0].arguments;
  assert.deepEqual(filter, { storeId: store.id });
  assert.ok(update && !Array.isArray(update));
  assert.equal(update.$set?.storeName, store.name);
  assert.equal(update.$set?.storeNumber, store.storeNumber);
  assert.equal(options?.upsert, true);

  const created = new Set(createCollection.mock.calls.map((call) => call.arguments[0]));
  for (const name of ["timesheets", "inventoryitems", "notifications", "auditlogs"]) {
    assert.ok(created.has(name), `Missing collection: ${name}`);
  }
  assert.ok(!created.has("messages"));
  assert.ok(!created.has("conversations"));
});
