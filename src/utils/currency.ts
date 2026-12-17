/**
 * Integer-paise monetary utilities.
 * All financial amounts are stored and calculated strictly as integer paise
 * (1 INR = 100 paise) to eliminate IEEE-754 floating-point rounding errors.
 */

const MAX_SAFE_PAISE = Number.MAX_SAFE_INTEGER;

/**
 * Parses a rupee string or number into exact integer paise using string splitting.
 * Avoids floating-point multiplication issues like 19.99 * 100 === 1998.9999999999998.
 */
export function rupeesToPaise(input: string | number): number {
  const raw = typeof input === 'number' ? input.toFixed(2) : input.trim();
  const cleaned = raw.replace(/[₹,\s]/g, '');

  if (!cleaned || cleaned === '-') {
    throw new Error(`Invalid monetary amount: "${input}"`);
  }

  const isNegative = cleaned.startsWith('-');
  const unsigned = isNegative ? cleaned.slice(1) : cleaned;

  if (!/^\d+(\.\d+)?$/.test(unsigned)) {
    throw new Error(`Invalid monetary amount: "${input}"`);
  }

  const [wholePart = '0', fracPart = ''] = unsigned.split('.');
  if (fracPart.length > 2) {
    throw new Error(`Amount cannot have more than 2 decimal places: "${input}"`);
  }

  const wholePaise = Number(wholePart) * 100;
  const paddedFrac = fracPart.padEnd(2, '0');
  const fracPaise = Number(paddedFrac);
  const total = wholePaise + fracPaise;

  if (!Number.isSafeInteger(total) || total > MAX_SAFE_PAISE) {
    throw new Error(`Monetary amount exceeds safe integer range: "${input}"`);
  }

  return isNegative ? -total : total;
}

/**
 * Formats integer paise into Indian Rupee notation (e.g., ₹1,25,000 or ₹250.50).
 */
export function formatINR(paise: number, options?: { showDecimals?: boolean }): string {
  if (!Number.isFinite(paise) || !Number.isInteger(paise)) {
    throw new Error(`Expected integer paise, received: ${paise}`);
  }

  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const formattedRupees = formatIndianInteger(rupees);
  const showDecimals = options?.showDecimals ?? remPaise !== 0;

  const prefix = isNegative ? '-₹' : '₹';
  if (showDecimals) {
    return `${prefix}${formattedRupees}.${String(remPaise).padStart(2, '0')}`;
  }
  return `${prefix}${formattedRupees}`;
}

/**
 * Formats an integer using the Indian numbering system (12,34,567).
 */
export function formatIndianInteger(value: number): string {
  const str = Math.trunc(Math.abs(value)).toString();
  if (str.length <= 3) {
    return str;
  }
  const lastThree = str.slice(-3);
  const remaining = str.slice(0, -3);
  const grouped = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${grouped},${lastThree}`;
}

/**
 * Formats integer paise into compact Indian notation (e.g., ₹1.25L, ₹25.5K).
 */
export function formatINRCompact(paise: number): string {
  const isNegative = paise < 0;
  const absRupees = Math.abs(paise) / 100;
  const prefix = isNegative ? '-₹' : '₹';

  if (absRupees >= 10_000_000) {
    return `${prefix}${(absRupees / 10_000_000).toFixed(2).replace(/\.00$/, '')}Cr`;
  }
  if (absRupees >= 100_000) {
    return `${prefix}${(absRupees / 100_000).toFixed(2).replace(/\.00$/, '')}L`;
  }
  if (absRupees >= 1_000) {
    return `${prefix}${(absRupees / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return formatINR(paise);
}

/**
 * Safely converts integer paise to decimal rupees for Excel numeric cells.
 */
export function paiseToRupeesDecimal(paise: number): number {
  if (!Number.isInteger(paise)) {
    throw new Error(`Expected integer paise, received: ${paise}`);
  }
  return paise / 100;
}

/**
 * Computes percentage (0..100) using integer arithmetic rounded to 1 decimal place.
 */
export function computePercentage(partPaise: number, totalPaise: number): number {
  if (totalPaise <= 0) {
    return 0;
  }
  return Math.round((partPaise * 1000) / totalPaise) / 10;
}
