import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { AddressType } from '@plentymarkets/shop-api';
import type { ActiveShippingCountry, Address, Cart } from '@plentymarkets/shop-api';
import AddressFormShipping from '~/components/AddressFormShipping/AddressFormShipping.vue';

const { sdk } = vi.hoisted(() => ({
  sdk: {
    doSaveAddress: vi.fn(),
    setCheckoutAddress: vi.fn(),
    getSession: vi.fn(),
    getShippingProvider: vi.fn(),
    getPaymentProviders: vi.fn(),
    getBlocksWithGlobalBlocks: vi.fn().mockResolvedValue({ data: { blocks: [] } }),
  },
}));

mockNuxtImport('useSdk', () => () => ({ plentysystems: sdk }));
mockNuxtImport('useCustomer', () => () => ({
  isGuest: ref(false),
  isAuthorized: ref(true),
  missingGuestCheckoutEmail: ref(false),
  setUser: vi.fn(),
}));

const primaryAddress: Address = {
  id: 1,
  firstName: 'Test',
  lastName: 'Customer',
  streetName: 'Teststrasse',
  apartment: '1',
  city: 'Teststadt',
  zipCode: '12345',
  country: '1',
  phoneNumber: null,
  primary: true,
};
const editedAddress = { ...primaryAddress, id: 2, primary: false };
const countries = [
  { id: 1, currLangName: 'Germany' },
  { id: 10, currLangName: 'France' },
  { id: 21, currLangName: 'Netherlands' },
] as ActiveShippingCountry[];

const basket = (shippingCountryId: number) =>
  ({ shippingCountryId, customerShippingAddressId: 2, items: [], basketAmount: 120 }) as Cart;

beforeEach(() => {
  useCart().setCart(basket(1));
  useAggregatedCountries().setCountries(countries, []);
  useAddressStore(AddressType.Shipping).set([primaryAddress, editedAddress]);
  useShippingAsBilling().shippingAsBilling.value = false;
  const form = useAddressForm(AddressType.Shipping);
  form.setInitialState();
  form.open.value = true;
  sdk.setCheckoutAddress.mockResolvedValue({ data: '2' });
  sdk.getShippingProvider.mockResolvedValue({ data: { list: [] } });
  sdk.getPaymentProviders.mockResolvedValue({ data: { list: [] } });
});

it('prefills a new shipping form with the active country from the cart', async () => {
  useCart().setCart(basket(21));
  const page = await mountSuspended(AddressFormShipping, { props: { addAddress: true, disabled: false } });
  expect(page.get<HTMLSelectElement>('#checkout-delivery-country').element.value).toBe('21');
  page.unmount();
});

it.each([10, 21])(
  'activates the edited address and reads the new basket before providers for country %s',
  async (countryId) => {
    sdk.doSaveAddress.mockResolvedValue({ data: [primaryAddress, { ...editedAddress, country: String(countryId) }] });
    const refreshedSession = Promise.withResolvers<{ data: { basket: Cart } }>();
    sdk.getSession.mockReturnValue(refreshedSession.promise);
    const page = await mountSuspended(AddressFormShipping, { props: { address: editedAddress, disabled: false } });
    await page.get('#checkout-delivery-country').setValue(String(countryId));
    expect(sdk.setCheckoutAddress).not.toHaveBeenCalled();
    await page.get('form').trigger('submit');
    await vi.waitFor(() => expect(sdk.getSession).toHaveBeenCalledOnce());

    expect(sdk.setCheckoutAddress).toHaveBeenCalledExactlyOnceWith({ typeId: AddressType.Shipping, addressId: 2 });
    expect(sdk.getShippingProvider).not.toHaveBeenCalled();
    refreshedSession.resolve({ data: { basket: basket(countryId) } });

    await vi.waitFor(() => expect(useCheckout().shippingAddressUpdating.value).toBe(false));
    expect(useCart().data.value.shippingCountryId).toBe(countryId);
    expect(sdk.getShippingProvider).toHaveBeenCalledOnce();
    expect(useAddressForm(AddressType.Shipping).open.value).toBe(false);
    page.unmount();
  },
);

it('keeps the form open if Plenty does not confirm the requested country', async () => {
  sdk.doSaveAddress.mockResolvedValue({ data: [primaryAddress, { ...editedAddress, country: '10' }] });
  sdk.getSession.mockResolvedValue({ data: { basket: basket(1) } });
  const page = await mountSuspended(AddressFormShipping, { props: { address: editedAddress, disabled: false } });
  await page.get('#checkout-delivery-country').setValue('10');
  await page.get('form').trigger('submit');

  await vi.waitFor(() => expect(page.find('[role="alert"]').exists()).toBe(true));
  expect(useAddressForm(AddressType.Shipping).open.value).toBe(true);
  expect(useCart().data.value.shippingCountryId).toBe(1);
  page.unmount();
});
