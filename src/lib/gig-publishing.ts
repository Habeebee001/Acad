import { createHash } from 'node:crypto';
import { HttpError } from './api';
import type { Store } from './db';
export function publicationFingerprint(body: unknown) { return createHash('sha256').update(JSON.stringify(body)).digest('hex'); }
export function existingPublication(db: Store, sellerId: string, key: string, fingerprint: string) {
  const existing = db.gigs.find(g => g.sellerId === sellerId && (g.publishKey === key || (g.publishFingerprint === fingerprint && Date.now() - Date.parse(g.createdAt) < 60000)));
  if (existing && (existing.publishFingerprint !== fingerprint || existing.status === 'DELETED')) throw new HttpError(409, 'This publication request was already used. Start a new gig form.');
  return existing;
}
export function requireApprovedImages(db: Store, images: string[], sellerId: string) {
  for (const image of images) {
    const id = image.match(/^\/api\/gig-images\/([a-f0-9-]{36})$/)?.[1];
    if (!id || !db.uploads.some(f => f.id === id && f.ownerId === sellerId && f.kind === 'GIG_IMAGE' && f.status === 'CLEAN' && f.brandingApproved === true)) throw new HttpError(400, 'Upload a cover image and pass the branding check before publishing. External image URLs are not accepted.');
  }
}
