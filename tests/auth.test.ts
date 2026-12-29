import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
  assertAuthConfig
} from '../src/middleware/auth.ts';

describe('Auth utilities', () => {
  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('MiClaveSegura2026!');
    assert.ok(hash.includes(':'));
    assert.equal(verifyPassword('MiClaveSegura2026!', hash), true);
    assert.equal(verifyPassword('otraClave', hash), false);
    assert.equal(verifyPassword('MiClaveSegura2026!', 'formato-invalido'), false);
  });

  it('signs and verifies JWT tokens and rejects tampered or expired ones', () => {
    const token = signJwt('pro@glowbeauty.pro', 3600);
    const decoded = verifyJwt(token);
    assert.ok(decoded);
    assert.equal(decoded.email, 'pro@glowbeauty.pro');
    assert.equal(decoded.role, 'pro');

    const parts = token.split('.');
    const tampered = `${parts[0]}.${parts[1]}.tampered_sig`;
    assert.equal(verifyJwt(tampered), null);

    const expired = signJwt('pro@glowbeauty.pro', -10);
    assert.equal(verifyJwt(expired), null);
  });

  it('enforces strong JWT_SECRET in production', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;

    try {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;
      assert.throws(() => assertAuthConfig(), /JWT_SECRET/);

      process.env.JWT_SECRET = 'short';
      assert.throws(() => assertAuthConfig(), /JWT_SECRET/);

      process.env.JWT_SECRET = 'glowbeauty-pro-default-jwt-secret-change-in-production-2026';
      assert.throws(() => assertAuthConfig(), /JWT_SECRET/);

      process.env.JWT_SECRET = 'a_very_strong_and_random_secret_key_for_tests_2026!';
      assert.doesNotThrow(() => assertAuthConfig());
    } finally {
      if (prevEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevEnv;

      if (prevSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevSecret;
    }
  });
});
