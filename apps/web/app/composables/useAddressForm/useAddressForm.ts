import { type Address, AddressType, cartGetters, shippingProviderGetters } from '@plentymarkets/shop-api';
import { toTypedSchema } from '@vee-validate/yup';
import { boolean, object, string } from 'yup';

export const useAddressForm = (type: AddressType) => {
  const { create, clearInvalidVAT } = useCreateAddress(type);
  const { getShippingMethods } = useCartShippingMethods();
  const { fetchPaymentMethods } = usePaymentMethods();
  const { fetchSession } = useFetchSession();
  const { data: cartData } = useCart();
  const { send } = useNotification();
  const { restrictedAddresses } = useRestrictedAddress();
  const { getCountryZipCodeRegex } = useAggregatedCountries();

  const state = useState('useAddressForm' + type, () => ({
    isLoading: false,
    add: false,
    open: false,
    hasCompany: false,
    addressToSave: {} as Address,
    addressToEdit: {} as Address,
    defaultFormValues: {
      firstName: '',
      lastName: '',
      country: '',
      streetName: '',
      apartment: '',
      city: '',
      zipCode: '',
      companyName: '',
      vatNumber: '',
    } as Partial<Address>,
  }));

  const setInitialState = () => {
    state.value.isLoading = false;
    state.value.add = false;
    state.value.open = false;
    state.value.addressToSave = {} as Address;
    state.value.addressToEdit = {} as Address;
  };

  const save = async (closeForm = true) => {
    if (!state.value.addressToSave) return true;
    state.value.isLoading = true;

    try {
      const response = await create(state.value.addressToSave as Address);
      if (closeForm && response) {
        state.value.open = false;
        state.value.add = false;
      }
      clearInvalidVAT();
      return response;
    } finally {
      state.value.isLoading = false;
    }
  };

  const validationSchema = toTypedSchema(
    object({
      firstName: string().when([], {
        is: () => !state.value.hasCompany,
        then: () => string().required(t('error.requiredField')).default(state.value.defaultFormValues.firstName),
        otherwise: () => string().optional().default(state.value.defaultFormValues.firstName),
      }),
      lastName: string().when([], {
        is: () => !state.value.hasCompany,
        then: () => string().required(t('error.requiredField')).default(state.value.defaultFormValues.lastName),
        otherwise: () => string().optional().default(state.value.defaultFormValues.lastName),
      }),
      country: string()
        .required(t('error.requiredField'))
        .default(state.value.defaultFormValues.country ?? cartGetters.getShippingCountryId(cartData.value).toString()),
      streetName: string().required(t('error.requiredField')).default(state.value.defaultFormValues.streetName),
      apartment: string().required(t('error.requiredField')).default(state.value.defaultFormValues.apartment),
      city: string().required(t('error.requiredField')).default(state.value.defaultFormValues.city),
      state: string().default('').optional(),
      zipCode: string()
        .required(t('error.requiredField'))
        .when('country', ([countryId], schema) => {
          const zipCodeRegex = getCountryZipCodeRegex(Number(countryId), type);
          return zipCodeRegex
            ? schema.matches(zipCodeRegex, t('PreferredDelivery.packstation.zipcodeInvalid'))
            : schema;
        })
        .default(state.value.defaultFormValues.zipCode),
      primary: boolean().default(false),
      companyName: string().when([], {
        is: () => state.value.hasCompany,
        then: () => string().required(t('error.requiredField')).default(state.value.defaultFormValues.companyName),
        otherwise: () => string().optional().default(state.value.defaultFormValues.companyName),
      }),
      vatNumber: string().when([], {
        is: () => state.value.hasCompany,
        then: () => string().default(state.value.defaultFormValues.vatNumber),
        otherwise: () => string().optional().default(state.value.defaultFormValues.vatNumber),
      }),
    }),
  );

  const refreshAddressDependencies = async () => {
    const previousShippingProfile = shippingProviderGetters.getShippingProfileId(cartData.value);
    const previousPaymentMethod = cartData.value.methodOfPaymentId;
    if (!(await fetchSession())) return false;

    await Promise.all([getShippingMethods(), fetchPaymentMethods()]);

    if (!restrictedAddresses.value) {
      if (
        previousShippingProfile &&
        previousShippingProfile !== shippingProviderGetters.getShippingProfileId(cartData.value)
      ) {
        send({ message: t('shipping.methodChanged'), type: 'warning' });
      }
      if (previousPaymentMethod && previousPaymentMethod !== cartData.value.methodOfPaymentId) {
        send({ message: t('billing.methodChanged'), type: 'warning' });
      }
    }

    const { hasCheckoutAddress: hasBillingAddress, set: setBillingAddress } = useCheckoutAddress(AddressType.Billing);
    const { showBillingAddressSection } = useCheckout();

    if (
      type === AddressType.Shipping &&
      !hasBillingAddress &&
      cartData.value.customerInvoiceAddressId === cartData.value.customerShippingAddressId
    ) {
      const { checkoutAddress: shippingAddress } = useCheckoutAddress(AddressType.Shipping);
      await setBillingAddress(shippingAddress.value, true);
    }

    if (cartData.value.customerInvoiceAddressId) {
      showBillingAddressSection.value = true;
    }
    return true;
  };

  return {
    setInitialState,
    save,
    validationSchema,
    refreshAddressDependencies,
    ...toRefs(state.value),
  };
};
