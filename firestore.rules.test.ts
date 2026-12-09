import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

describe('G Hub Firestore Rules Static Verification', () => {
  it('enforces default-deny, verified auth, and no blanket reads', () => {
    const rules = fs.readFileSync('firestore.rules', 'utf8');
    assert.ok(rules.includes("rules_version = '2';"));
    assert.ok(rules.includes('allow read, write: if false;'));
    assert.ok(rules.includes('request.auth.token.email_verified == true'));
    assert.ok(rules.includes('request.time'));
    assert.ok(!rules.includes('allow read: if isSignedIn();'));
  });
});
