import {
  computePercentage,
  formatIndianInteger,
  formatINR,
  formatINRCompact,
  paiseToRupeesDecimal,
  rupeesToPaise,
} from '@/utils/currency';

describe('Currency utilities (integer paise)', () => {
  it('converts rupee strings and numbers to exact integer paise', () => {
    expect(rupeesToPaise('0')).toBe(0);
    expect(rupeesToPaise('0.01')).toBe(1);
    expect(rupeesToPaise('100')).toBe(10000);
    expect(rupeesToPaise('100.50')).toBe(10050);
    expect(rupeesToPaise('250.5')).toBe(25050);
    expect(rupeesToPaise('₹1,25,000.75')).toBe(12500075);
    expect(rupeesToPaise(19.99)).toBe(1999);
  });

  it('rejects invalid or over-precision amounts', () => {
    expect(() => rupeesToPaise('')).toThrow();
    expect(() => rupeesToPaise('abc')).toThrow();
    expect(() => rupeesToPaise('10.123')).toThrow();
  });

  it('formats Indian numbers and INR amounts accurately', () => {
    expect(formatIndianInteger(0)).toBe('0');
    expect(formatIndianInteger(1000)).toBe('1,000');
    expect(formatIndianInteger(25500)).toBe('25,500');
    expect(formatIndianInteger(125000)).toBe('1,25,000');
    expect(formatIndianInteger(12345678)).toBe('1,23,45,678');

    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(1)).toBe('₹0.01');
    expect(formatINR(10050)).toBe('₹100.50');
    expect(formatINR(12500000)).toBe('₹1,25,000');
    expect(formatINR(-25050)).toBe('-₹250.50');
  });

  it('formats compact INR values', () => {
    expect(formatINRCompact(2550000)).toBe('₹25.5K');
    expect(formatINRCompact(12500000)).toBe('₹1.25L');
    expect(formatINRCompact(1000000000)).toBe('₹1Cr');
  });

  it('converts paise to decimal rupees and computes percentages', () => {
    expect(paiseToRupeesDecimal(25050)).toBe(250.5);
    expect(computePercentage(2500, 10000)).toBe(25);
    expect(computePercentage(1000, 0)).toBe(0);
  });
});
