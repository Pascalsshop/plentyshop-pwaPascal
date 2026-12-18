import { type Address, type ApiError, AddressType } from '@plentymarkets/shop-api';

export const useCheckoutAddress = (type: AddressType) => {
  const state = useState('useCheckoutAddress' + type, () => ({
    checkoutAddress: {} as Address,
    loading: false,
  }));

  const set = async (address: Address, clientOnly = false) => {
    if (clientOnly) {
      state.value.checkoutAddress = address;
      return true;
    }

    state.value.loading = true;
    try {
      await useSdk().plentysystems.setCheckoutAddress({
        typeId: type,
        addressId: Number(address.id),
      });
      state.value.checkoutAddress = address;
      return true;
    } catch (error: unknown) {
      useHandleError(error as ApiError);
      return false;
    } finally {
      state.value.loading = false;
    }
  };

  const handleGuestAddressCleanup = (addressId: number) => {
    const addressType = type === AddressType.Shipping ? AddressType.Billing : AddressType.Shipping;
    const { hasCheckoutAddress: hasAddress, clear: clearAddress } = useCheckoutAddress(addressType);
    const { get: getAddress, destroy: destroyAddress } = useAddressStore(addressType);

    if (hasAddress.value) clearAddress();
    if (getAddress(addressId) !== undefined) destroyAddress(addressId);
  };

  const clear = () => {
    const { shippingAsBilling } = useShippingAsBilling();
    const { isGuest } = useCustomer();

    const addressId = state.value.checkoutAddress?.id;
    state.value.checkoutAddress = {} as Address;

    if (!addressId || !isGuest.value || !shippingAsBilling.value) return;
    handleGuestAddressCleanup(addressId);
  };

  const hasCheckoutAddress = computed(() => {
    return Number(state.value.checkoutAddress?.id) > 0;
  });

  const countryHasDelivery = computed(() => {
    return hasCheckoutAddress.value && Number(state.value.checkoutAddress.country) === 1;
  });

  return {
    set,
    clear,
    hasCheckoutAddress,
    countryHasDelivery,
    ...toRefs(state.value),
  };
};
