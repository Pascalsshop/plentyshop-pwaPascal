import type { Product } from '@plentymarkets/shop-api';

const foreignEuCountries = new Set([
  'at',
  'be',
  'bg',
  'hr',
  'cy',
  'cz',
  'dk',
  'ee',
  'fi',
  'fr',
  'gr',
  'hu',
  'ie',
  'it',
  'lv',
  'lt',
  'lu',
  'mt',
  'nl',
  'pl',
  'pt',
  'ro',
  'sk',
  'si',
  'es',
  'se',
]);

export const usesAmikonEuNetCart = (shippingCountryIso: string): boolean => foreignEuCountries.has(shippingCountryIso);

export const getAmikonNetBasePrice = (
  tier: NonNullable<Product['prices']>['default'] | null | undefined,
  format: (amount: number) => string | undefined,
): string | undefined => {
  if (!tier?.basePrice) return undefined;
  if (tier.isNet) return tier.basePrice;

  const { basePrice, basePriceNet } = tier.data ?? {};
  const perUnit = tier.baseSinglePrice;
  const unit = tier.basePrice.split(' / ')[1];
  if (!basePrice || perUnit == null || basePriceNet == null || !unit) return undefined;
  if (!Number.isFinite(basePrice) || !Number.isFinite(perUnit) || !Number.isFinite(basePriceNet)) return undefined;

  const amount = format((perUnit * basePriceNet) / basePrice);
  return amount ? `${amount} / ${unit}` : undefined;
};
