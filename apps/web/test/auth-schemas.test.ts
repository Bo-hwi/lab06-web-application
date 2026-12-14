import { describe, expect, it } from 'vitest';
import { LoginSchema, RegisterSchema } from '../src/types/auth';

const valid = { email: 'mod@example.com', password: 'longenough', displayName: 'Moderator' };

describe('LoginSchema', () => {
  it('accepts a valid email and an 8-character password', () => {
    expect(LoginSchema.safeParse({ email: valid.email, password: '12345678' }).success).toBe(true);
  });

  it('rejects an invalid email', () => {
    const result = LoginSchema.safeParse({ email: 'not-an-email', password: valid.password });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['email']);
  });

  it('rejects a 7-character password', () => {
    const result = LoginSchema.safeParse({ email: valid.email, password: '1234567' });
    expect(result.error?.issues[0]?.message).toBe('Password must be at least 8 characters');
  });
});

describe('RegisterSchema', () => {
  it('accepts a valid registration', () => {
    expect(RegisterSchema.parse(valid)).toEqual(valid);
  });

  it('trims the display name before checking its length', () => {
    expect(RegisterSchema.safeParse({ ...valid, displayName: '  a  ' }).success).toBe(false);
    expect(RegisterSchema.parse({ ...valid, displayName: '  Ab  ' }).displayName).toBe('Ab');
  });

  it('enforces the 2-50 character display name range', () => {
    expect(RegisterSchema.safeParse({ ...valid, displayName: 'x'.repeat(50) }).success).toBe(true);
    expect(RegisterSchema.safeParse({ ...valid, displayName: 'x'.repeat(51) }).success).toBe(false);
  });

  it('requires the display name', () => {
    expect(RegisterSchema.safeParse({ email: valid.email, password: valid.password }).success).toBe(false);
  });
});