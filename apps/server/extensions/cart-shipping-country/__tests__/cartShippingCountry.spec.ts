import { createApiClient } from '@plentymarkets/shop-api/server';
import type { MiddlewareConfig } from '@plentymarkets/shop-api/server/types/config';
import { LoggerFactory, LoggerType } from '@vue-storefront/logger';
import type { AxiosAdapter, AxiosInstance } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import config from '../../../middleware.config';

async function createContext({ hasAddress = false, appliesCountry = true } = {}) {
  const create = createApiClient<MiddlewareConfig, AxiosInstance>;
  const instance = await create.call(
    {
      middleware: {
        extensions: config.integrations.plentysystems.extensions([]),
        res: { locals: { alokai: { logger: LoggerFactory.create(LoggerType.ConsolaGcp) } } },
      },
    },
    {
      api: { url: 'https://backend.example.test', securityToken: 'test-token' },
      _middlewareRequestHeaders: { cookie: 'pwa-session-id=test-session; vsf-locale=en' },
    },
  );
  let selectedCountryId = 1;
  const amounts = new Map([
    [1, 2975],
    [10, 3000],
    [21, 3025],
  ]);
  const mutateCountry = vi.fn<(options: { shippingCountryId: number }) => void>();
  const adapter: AxiosAdapter = async (request) => {
    const pathname = new URL(request.url!).pathname;
    let response: unknown;
    switch (pathname) {
      case '/rest/storefront/countries':
        response = [1, 10, 21].map((id) => ({ id }));
        break;
      case '/rest/storefront/session/':
        response = {
          cart: {
            shippingCountryId: selectedCountryId,
            customerShippingAddressId: hasAddress ? 7 : null,
            basketAmount: amounts.get(selectedCountryId),
          },
          cartItems: [],
        };
        break;
      case '/rest/io/shipping/country': {
        expect(request.method).toBe('post');
        expect(request.headers.cookie).toContain('plentyID=test-session');
        expect(request.headers.cookie).toContain('vsf-locale=en');
        expect(request.headers['Content-Type']).toContain('application/x-www-form-urlencoded');
        const shippingCountryId = Number(new URLSearchParams(String(request.data)).get('shippingCountryId'));
        const payload = { shippingCountryId };
        mutateCountry(payload);
        if (appliesCountry) selectedCountryId = shippingCountryId;
        response = shippingCountryId;
        break;
      }
      default:
        throw new Error(`Unexpected request: ${pathname}`);
    }

    return { data: { data: response }, status: 200, statusText: 'OK', headers: {}, config: request };
  };
  instance.client.defaults.adapter = adapter;
  return { setCartShippingCountry: instance.api.setCartShippingCountry, mutateCountry };
}

describe('cart shipping country middleware', () => {
  it('updates the same cart session for France and the Netherlands while retaining the English locale', async () => {
    const { setCartShippingCountry, mutateCountry } = await createContext();

    for (const [countryId, basketAmount] of [
      [10, 3000],
      [21, 3025],
    ] as const) {
      await expect(setCartShippingCountry(countryId)).resolves.toMatchObject({
        data: { shippingCountryId: countryId, basketAmount },
      });
    }

    expect(mutateCountry.mock.calls).toEqual([[{ shippingCountryId: 10 }], [{ shippingCountryId: 21 }]]);
  });

  it('keeps the existing country without writing to the basket when reselected', async () => {
    const { setCartShippingCountry, mutateCountry } = await createContext();
    await expect(setCartShippingCountry(1)).resolves.toMatchObject({ data: { shippingCountryId: 1 } });
    expect(mutateCountry).not.toHaveBeenCalled();
  });

  it('rejects a country that is unavailable for delivery', async () => {
    const { setCartShippingCountry, mutateCountry } = await createContext();
    await expect(setCartShippingCountry(999)).rejects.toMatchObject({ message: 'Shipping country is unavailable' });
    expect(mutateCountry).not.toHaveBeenCalled();
  });

  it('requires an address change once a shipping address is selected', async () => {
    const { setCartShippingCountry, mutateCountry } = await createContext({ hasAddress: true });
    await expect(setCartShippingCountry(10)).rejects.toMatchObject({ code: '409' });
    expect(mutateCountry).not.toHaveBeenCalled();
  });

  it('rejects success from the LTS route if the native PWA basket is unchanged', async () => {
    const { setCartShippingCountry, mutateCountry } = await createContext({ appliesCountry: false });
    await expect(setCartShippingCountry(10)).rejects.toMatchObject({ code: '409' });
    expect(mutateCountry).toHaveBeenCalledExactlyOnceWith({ shippingCountryId: 10 });
  });
});
