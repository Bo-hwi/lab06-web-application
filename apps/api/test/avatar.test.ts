import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { MAX_AVATAR_BYTES } from '../src/routes/avatar.js';
import { createTestApp } from './helpers.js';

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const WEBP_HEADER = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP')]);
// "MZ" is the header of a Windows executable.
const EXE_HEADER = Buffer.from([0x4d, 0x5a, 0x90, 0x00]);

function fileOf(header: Buffer, totalBytes = 1024): Buffer {
  return Buffer.concat([header, Buffer.alloc(Math.max(0, totalBytes - header.length))]);
}

function setup() {
  const uploadAvatar = vi.fn(async (uid: string) => `https://example.test/avatars/${uid}.png`);
  const app = createTestApp(uploadAvatar);
  const upload = (file: Buffer, filename: string, contentType: string) =>
    request(app)
      .post('/api/v2/users/me/avatar')
      .set('Authorization', 'Bearer token-alice')
      .attach('avatar', file, { filename, contentType });
  return { app, uploadAvatar, upload };
}

describe('POST /api/v2/users/me/avatar (multer 2.5, magic bytes)', () => {
  it('returns 401 without a token, before reading the file', async () => {
    const { app, uploadAvatar } = setup();
    const res = await request(app)
      .post('/api/v2/users/me/avatar')
      .attach('avatar', fileOf(PNG_HEADER), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(401);
    expect(uploadAvatar).not.toHaveBeenCalled();
  });

  it.each([
    ['PNG', PNG_HEADER, 'a.png', 'image/png'],
    ['JPEG', JPEG_HEADER, 'a.jpg', 'image/jpeg'],
    ['WebP', WEBP_HEADER, 'a.webp', 'image/webp'],
  ])('accepts a real %s', async (_label, header, filename, contentType) => {
    const { uploadAvatar, upload } = setup();
    const res = await upload(fileOf(header), filename, contentType);
    expect(res.status).toBe(200);
    expect(res.body.avatarUrl).toBe('https://example.test/avatars/uid-alice.png');
    expect(uploadAvatar).toHaveBeenCalledOnce();
  });

  it('rejects an executable (MZ header) named avatar.png and sent as image/png', async () => {
    const { uploadAvatar, upload } = setup();
    const res = await upload(fileOf(EXE_HEADER), 'avatar.png', 'image/png');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('File content does not match an allowed image type');
    expect(uploadAvatar).not.toHaveBeenCalled();
  });

  it('rejects JPEG bytes declared as PNG', async () => {
    const { uploadAvatar, upload } = setup();
    const res = await upload(fileOf(JPEG_HEADER), 'avatar.png', 'image/png');
    expect(res.status).toBe(400);
    expect(uploadAvatar).not.toHaveBeenCalled();
  });

  it('rejects a disallowed MIME type in the synchronous fileFilter', async () => {
    const { uploadAvatar, upload } = setup();
    const res = await upload(Buffer.from('hello'), 'notes.txt', 'text/plain');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Unsupported file type');
    expect(uploadAvatar).not.toHaveBeenCalled();
  });

  it('accepts exactly 5 MB', async () => {
    const { upload } = setup();
    const res = await upload(fileOf(PNG_HEADER, MAX_AVATAR_BYTES), 'max.png', 'image/png');
    expect(res.status).toBe(200);
  });

  it('rejects 5 MB + 1 byte with 413 LIMIT_FILE_SIZE', async () => {
    const { uploadAvatar, upload } = setup();
    const res = await upload(fileOf(PNG_HEADER, MAX_AVATAR_BYTES + 1), 'big.png', 'image/png');
    expect(res.status).toBe(413);
    expect(res.body.code).toBe('LIMIT_FILE_SIZE');
    expect(uploadAvatar).not.toHaveBeenCalled();
  });

  it('rejects a second file with 400', async () => {
    const { app } = setup();
    const res = await request(app)
      .post('/api/v2/users/me/avatar')
      .set('Authorization', 'Bearer token-alice')
      .attach('avatar', fileOf(PNG_HEADER), { filename: 'a.png', contentType: 'image/png' })
      .attach('avatar', fileOf(PNG_HEADER), { filename: 'b.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when no file is attached', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/v2/users/me/avatar').set('Authorization', 'Bearer token-alice');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Missing avatar file');
  });
});
