import { describe, expect, it } from 'vitest';
import { round2 } from './money';

describe('round2', () => {
  it('redondea a 2 decimales', () => {
    expect(round2(10.126)).toBe(10.13);
    expect(round2(10.124)).toBe(10.12);
  });

  it('redondea .005 hacia arriba sin error de float', () => {
    expect(round2(1.005)).toBe(1.01);
  });

  it('deja intactos enteros y valores ya redondeados', () => {
    expect(round2(5)).toBe(5);
    expect(round2(19.99)).toBe(19.99);
    expect(round2(0)).toBe(0);
  });

  it('suma de importes tipicos queda exacta a centavos', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });
});
