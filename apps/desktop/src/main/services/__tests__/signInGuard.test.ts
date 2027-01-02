import { describe, expect, it, vi } from 'vitest';
import { createSignInGuard } from '../signInGuard';

describe('createSignInGuard', () => {
  it('lets in the address that asked, once', async () => {
    const confirm = vi.fn().mockResolvedValue(false);
    const guard = createSignInGuard(confirm);
    guard.requested('Ana@Example.com ');
    expect(await guard.allows('ana@example.com')).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(await guard.allows('ana@example.com')).toBe(false);
  });

  it('asks about a link nobody requested here', async () => {
    const confirm = vi.fn().mockResolvedValue(false);
    expect(await createSignInGuard(confirm).allows('other@example.com')).toBe(false);
    expect(confirm).toHaveBeenCalledWith('other@example.com');
  });

  it('asks about another account, and keeps the real request', async () => {
    const confirm = vi.fn().mockResolvedValue(false);
    const guard = createSignInGuard(confirm);
    guard.requested('ana@example.com');
    expect(await guard.allows('other@example.com')).toBe(false);
    expect(await guard.allows('ana@example.com')).toBe(true);
  });

  it('asks once the request is old', async () => {
    let time = 0;
    const confirm = vi.fn().mockResolvedValue(true);
    const guard = createSignInGuard(confirm, () => time);
    guard.requested('ana@example.com');
    time = 2 * 60 * 60 * 1000;
    expect(await guard.allows('ana@example.com')).toBe(true);
    expect(confirm).toHaveBeenCalledOnce();
  });
});
