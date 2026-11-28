import { createHash } from 'node:crypto';
import { MAX_PHOTOS, MAX_PHOTO_BYTES } from '../../js/repair-photos.js';

export function parsePhotos(photos, prefix) {
  if (!Array.isArray(photos) || photos.length > MAX_PHOTOS) throw new Error('Choose up to 5 photos.');
  return photos.map((photo, index) => {
    const content = photo?.content;
    if (typeof content !== 'string' || content.length > 4 * Math.ceil(MAX_PHOTO_BYTES / 3)) {
      throw new Error('One photo is too large. Please reselect it or send your request without photos.');
    }
    const bytes = Buffer.from(content, 'base64');
    if (bytes.toString('base64') !== content ||
        !bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ||
        !bytes.subarray(-2).equals(Buffer.from([255, 217]))) {
      throw new Error('A photo could not be read. Please reselect it or send your request without photos.');
    }
    return { filename: `${prefix}-${index + 1}.jpg`, content };
  });
}

export function photoDigests(attachments) {
  return attachments.map(({content}) =>
    createHash('sha256').update(content, 'base64').digest('hex')).sort();
}
