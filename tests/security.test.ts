import assert from "node:assert/strict";
import test from "node:test";
import {
  clearLoginFailures,
  getLoginLockSeconds,
  loginAttemptKey,
  recordFailedLogin,
  validatePasswordStrength
} from "../server/utils/security.js";

test("password changes require eight characters, mixed case, and a digit", () => {
  for (const password of ["Ab1", "lowercase1", "UPPERCASE1", "NoNumbers"]) {
    assert.equal(validatePasswordStrength(password).valid, false, password);
  }
  assert.deepEqual(validatePasswordStrength("StoreOps1"), { valid: true, issues: [] });
});

test("five recent login failures lock only that account and IP for fifteen minutes", (t) => {
  const key = loginAttemptKey("Employee@example.com", "192.0.2.1");
  const sameKey = loginAttemptKey("employee@example.com", "192.0.2.1");
  t.after(() => clearLoginFailures(key));

  for (let attempt = 1; attempt <= 4; attempt++) {
    assert.equal(recordFailedLogin(key, 1_000 * attempt), 0);
  }
  assert.equal(recordFailedLogin(sameKey, 5_000), 900);
  assert.equal(getLoginLockSeconds(key, 904_999), 1);
  assert.equal(getLoginLockSeconds(key, 905_000), 0);
  assert.equal(getLoginLockSeconds(loginAttemptKey("Employee@example.com", "192.0.2.2"), 5_000), 0);
  assert.equal(getLoginLockSeconds(loginAttemptKey("Manager@example.com", "192.0.2.1"), 5_000), 0);
});

test("old failures and failures cleared by a successful login do not count towards a lock", (t) => {
  const key = loginAttemptKey("manager", "192.0.2.2");
  t.after(() => clearLoginFailures(key));
  for (let attempt = 0; attempt < 4; attempt++) {
    recordFailedLogin(key, 1_000);
  }
  assert.equal(recordFailedLogin(key, 902_000), 0);

  clearLoginFailures(key);
  for (let attempt = 0; attempt < 4; attempt++) {
    assert.equal(recordFailedLogin(key, 903_000), 0);
  }
});
