import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import CartPage from '~/pages/cart.vue';

const mocks = vi.hoisted(() => ({
  useCart: vi.fn(),
  setCartShippingCountry: vi.fn(),
  fetchSession: vi.fn(),
}));

mockNuxtImport('useCart', () => mocks.useCart);
mockNuxtImport('useFetchSession', () => () => ({ fetchSession: mocks.fetchSession }));
mockNuxtImport('useSdk', () => () => ({
  plentysystems: {
    setCartShippingCountry: mocks.setCartShippingCountry,
    getBlocksWithGlobalBlocks: vi.fn().mockResolvedValue({}),
  },
}));
mockNuxtImport('useAggregatedCountries', () => () => ({
  default: ref([
    { id: 1, currLangName: 'Germany', isoCode2: 'DE' },
    { id: 10, currLangName: 'France', isoCode2: 'FR' },
    { id: 21, currLangName: 'Netherlands', isoCode2: 'NL' },
  ]),
}));
mockNuxtImport('useCustomer', () => () => ({ isAuthorized: ref(false) }));
mockNuxtImport('useLocalizedPath', () => () => (path: string) => `/en${path}`);
mockNuxtImport('useCoupon', () => () => ({ loading: ref(false) }));
mockNuxtImport('usePageMeta', () => () => ({ setPageMeta: vi.fn() }));
mockNuxtImport('useViewport', () => () => ({ isLessThan: () => false, isGreaterOrEquals: () => true }));

async function mountCart({ hasAddress = false } = {}) {
  const cart = ref({
    shippingCountryId: 1,
    customerShippingAddressId: hasAddress ? 7 : null,
    items: [{ id: 1 }],
  });
  const setCart = vi.fn((data: typeof cart.value) => (cart.value = data));
  mocks.useCart.mockReturnValue({ data: cart, cartIsEmpty: ref(false), loading: ref(false), setCart });
  const wrapper = await mountSuspended(CartPage, {
    global: {
      stubs: {
        NuxtLayout: { template: '<main><slot /></main>' },
        AmikonCartAppearance: { template: '<div><slot /></div>' },
        OrderSummary: { props: ['cart', 'netOnly'], template: '<section :data-net-only="netOnly"><slot /></section>' },
        UiCartProductCard: true,
        Coupon: true,
        PayPalExpressButton: true,
        PayPalPayLaterBanner: true,
      },
    },
  });
  return { wrapper, cart, setCart, select: wrapper.get<HTMLSelectElement>('#cart-delivery-country') };
}

describe('cart delivery country', () => {
  it('updates the shared basket and keeps checkout in the selected shop language', async () => {
    const { wrapper, cart, select, setCart } = await mountCart();
    const checkout = wrapper.get('[data-testid="checkout-button"]');
    const checkoutPath = checkout.attributes('to') ?? checkout.attributes('href');
    expect(checkoutPath).toMatch(/^\/en\//);
    for (const countryId of [10, 21, 1]) {
      const newBasket = { ...cart.value, shippingCountryId: countryId };
      mocks.setCartShippingCountry.mockResolvedValueOnce({ data: newBasket });
      await select.setValue(String(countryId));
      await flushPromises();
      expect(select.element.value).toBe(String(countryId));
      expect(setCart).toHaveBeenLastCalledWith(newBasket);
      expect(wrapper.get('[data-net-only]').attributes('data-net-only')).toBe(String(countryId !== 1));
      expect(checkout.attributes('to') ?? checkout.attributes('href')).toBe(checkoutPath);
    }
    expect(mocks.setCartShippingCountry.mock.calls).toEqual([[10], [21], [1]]);
    wrapper.unmount();
  });

  it('shows the confirmed country and a retry message when the update fails', async () => {
    const { wrapper, select, setCart } = await mountCart();
    mocks.setCartShippingCountry.mockRejectedValueOnce(new Error('Shipping country request failed'));
    await select.setValue('10');
    await flushPromises();

    expect(select.element.value).toBe('1');
    expect(setCart).not.toHaveBeenCalled();
    expect(mocks.fetchSession).toHaveBeenCalledOnce();
    expect(wrapper.get('[role="alert"]').text()).not.toBe('');
    wrapper.unmount();
  });

  it('points to the checkout address once it is selected', async () => {
    const { wrapper, select } = await mountCart({ hasAddress: true });

    expect(select.element.disabled).toBe(true);
    expect(select.attributes('aria-describedby')).toBe('cart-delivery-country-message');
    expect(wrapper.get('#cart-delivery-country-message').text()).not.toBe('');
    wrapper.unmount();
  });
});
