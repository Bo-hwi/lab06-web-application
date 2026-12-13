import { describe, expect, it } from 'vitest';
import { MAX_EVIDENCE_BYTES, validateEvidenceFile } from '../src/lib/uploadRules';

function fileOf(bytes: number, type: string, name = 'evidence.png'): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe('validateEvidenceFile', () => {
  it.each([
    ['image/jpeg', 'a.jpg'],
    ['image/png', 'a.png'],
    ['image/webp', 'a.webp'],
  ])('accepts %s', (type, name) => {
    expect(validateEvidenceFile(fileOf(1024, type, name))).toBeNull();
  });

  it('accepts exactly 5 MB', () => {
    expect(validateEvidenceFile(fileOf(MAX_EVIDENCE_BYTES, 'image/png'))).toBeNull();
  });

  it('rejects 5 MB + 1 byte', () => {
    expect(validateEvidenceFile(fileOf(MAX_EVIDENCE_BYTES + 1, 'image/png'))).toMatch(/5 MB/);
  });

  it.each(['image/gif', 'image/svg+xml', 'application/pdf', ''])('rejects type "%s"', (type) => {
    expect(validateEvidenceFile(fileOf(1024, type))).toMatch(/JPEG, PNG or WebP/);
  });

  it('rejects an empty file', () => {
    expect(validateEvidenceFile(fileOf(0, 'image/png'))).toMatch(/empty/);
  });
});
