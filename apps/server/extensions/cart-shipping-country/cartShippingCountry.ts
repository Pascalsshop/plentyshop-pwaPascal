import { ApiError, type Cart, type Data } from '@plentymarkets/shop-api';
import type { PlentysystemsIntegrationContext } from '@plentymarkets/shop-api/server/types/context';

type CartShippingCountryContext = Pick<PlentysystemsIntegrationContext, 'api' | 'client' | 'config'>;

const countryError = (code: string, message: string) =>
  new ApiError({ key: 'cartShippingCountry', code, message, cause: '' });

export async function setCartShippingCountry(
  context: CartShippingCountryContext,
  countryId: number,
): Promise<Data<Cart>> {
  if (!Number.isInteger(countryId) || countryId < 1) {
    throw countryError('400', 'Invalid shipping country');
  }

  const [session, countries] = await Promise.all([context.api.getSession(), context.api.getActiveShippingCountries()]);
  if (!session.data || !countries.data?.some(({ id }) => id === countryId)) {
    throw countryError('400', 'Shipping country is unavailable');
  }

  const { basket } = session.data;
  if (basket.shippingCountryId === countryId) return { data: basket };
  if (basket.customerShippingAddressId || basket.customerInvoiceAddressId) {
    throw countryError('409', 'Change the shipping country through the checkout address');
  }

  // Use the LTS country operation in the current shopper session, then read the native PWA basket.
  const url = new URL('/rest/io/shipping/country', context.config.api.url);
  await context.client.post(url.href, new URLSearchParams({ shippingCountryId: String(countryId) }));

  const { data } = await context.api.getSession();
  if (data?.basket.shippingCountryId !== countryId) {
    throw countryError('409', 'The basket did not confirm the requested shipping country');
  }

  return { data: data.basket };
}

export const cartShippingCountryExtension = {
  name: 'amikon-cart-shipping-country',
  extendApiMethods: { setCartShippingCountry },
};
