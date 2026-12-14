// @vitest-environment node
// Node's FormData and Request follow the same WHATWG spec as the browser, so this shows
// what the browser does when it serialises the body.
import { describe, expect, it } from 'vitest';
import { buildFormData } from '../src/lib/formData';

describe('buildFormData', () => {
  it('returns a native FormData with text and file fields, skipping undefined', async () => {
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'evidence.jpg', { type: 'image/jpeg' });
    const formData = buildFormData({ caption: 'SAMPLE', file, note: undefined });

    expect(formData).toBeInstanceOf(FormData);
    expect(formData.get('caption')).toBe('SAMPLE');
    expect((formData.get('file') as File).name).toBe('evidence.jpg');
    expect(formData.has('note')).toBe(false);
  });

  it('lets the platform set multipart Content-Type with a boundary', () => {
    const request = new Request('http://localhost/upload', { method: 'POST', body: buildFormData({ caption: 'x' }) });
    expect(request.headers.get('content-type')).toMatch(/^multipart\/form-data; boundary=.+/);
  });

  it('a hand-written multipart header has no boundary (the legacy bug)', () => {
    const request = new Request('http://localhost/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data' },
      body: buildFormData({ caption: 'x' }),
    });
    expect(request.headers.get('content-type')).toBe('multipart/form-data');
  });
});