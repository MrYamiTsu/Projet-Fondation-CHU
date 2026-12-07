import { describe, it, expect } from 'vitest';
import { verifierImage } from '../../src/utils/cloudinary.mjs';

const CINQ_MO = 5 * 1024 * 1024;
const image = (size) => ({ buffer: Buffer.from([1]), mimetype: 'image/png', size });

describe('verifierImage avec la limite de 5 Mo des étages', () => {
  it('accepte une image de 5 Mo pile', () => {
    expect(() => verifierImage(image(CINQ_MO), 5)).not.toThrow();
  });

  it('refuse une image de 5 Mo et 1 octet avec 400', () => {
    expect(() => verifierImage(image(CINQ_MO + 1), 5)).toThrow(
      expect.objectContaining({ status: 400, message: "L'image ne doit pas dépasser 5 Mo" }),
    );
  });
});
