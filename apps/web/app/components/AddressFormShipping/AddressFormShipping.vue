<template>
  <form
    novalidate
    class="grid grid-cols-1 @md:grid-cols-[50%_1fr_120px] gap-4"
    data-testid="shipping-address-form"
    :aria-busy="shippingAddressUpdating"
    :inert="shippingAddressUpdating"
    @submit.prevent="validateAndSubmitForm"
  >
    <label class="@md:col-span-3" for="checkout-delivery-country">
      <UiFormLabel>{{ t('cart.deliveryCountry') }} {{ t('form.required') }}</UiFormLabel>
      <SfSelect
        id="checkout-delivery-country"
        v-model="country"
        name="country"
        v-bind="countryAttributes"
        :placeholder="t('form.selectPlaceholder')"
        :invalid="!!errors['country']"
        aria-describedby="checkout-delivery-country-hint"
        wrapper-class-name="bg-white"
        class="!ring-1 !ring-neutral-200"
        autocomplete="country"
      >
        <option
          v-for="shippingCountry in shippingCountries"
          :key="shippingCountry.id"
          :value="String(shippingCountry.id)"
        >
          {{ shippingCountry.currLangName }}
        </option>
      </SfSelect>
      <span id="checkout-delivery-country-hint" class="block mt-1 text-sm text-neutral-700">
        {{ t('checkout.deliveryCountryHint') }}
      </span>
      <ErrorMessage as="span" name="country" class="flex text-negative-700 text-sm mt-2" />
    </label>

    <label>
      <UiFormLabel class="flex">
        <span class="mr-1">
          {{ firstNameLabelText }}
        </span>
        <UiFormHelperText v-if="firstNameHelperText">({{ firstNameHelperText }})</UiFormHelperText>
      </UiFormLabel>
      <SfInput
        v-model="firstName"
        name="firstName"
        autocomplete="given-name"
        v-bind="firstNameAttributes"
        :invalid="!!errors['firstName']"
      />
      <ErrorMessage as="span" name="firstName" class="flex text-negative-700 text-sm mt-2" />
    </label>

    <label class="@md:col-span-2">
      <UiFormLabel class="flex">
        <span class="mr-1">
          {{ lastNameLabel }}
        </span>
        <UiFormHelperText v-if="lastNameHelperText">({{ lastNameHelperText }})</UiFormHelperText>
      </UiFormLabel>
      <SfInput
        v-model="lastName"
        name="lastName"
        autocomplete="family-name"
        v-bind="lastNameAttributes"
        :invalid="!!errors['lastName']"
      />
      <ErrorMessage as="span" name="lastName" class="flex text-negative-700 text-sm mt-2" />
    </label>

    <div class="@md:col-span-3">
      <UiLink
        class="select-none hover:cursor-pointer"
        role="button"
        tabindex="0"
        :aria-pressed="hasShippingCompany"
        :aria-label="!hasShippingCompany ? t('form.addCompany') : t('form.removeCompany')"
        @click="hasShippingCompany = !hasShippingCompany"
        @keydown.enter.space="hasShippingCompany = !hasShippingCompany"
      >
        {{ !hasShippingCompany ? t('form.addCompany') : t('form.removeCompany') }}
      </UiLink>
    </div>

    <label v-if="hasShippingCompany" for="shippingCompanyName">
      <UiFormLabel for="shippingCompanyName">{{ t('form.companyLabel') }} {{ t('form.required') }}</UiFormLabel>
      <SfInput
        id="shippingCompanyName"
        v-model="companyName"
        name="companyName"
        autocomplete="organization"
        v-bind="companyNameAttributes"
        :invalid="!!errors['companyName']"
        :aria-invalid="!!errors['companyName']"
      />
      <ErrorMessage as="span" name="companyName" class="flex text-negative-700 text-sm mt-2" />
    </label>

    <label v-if="hasShippingCompany" class="@md:col-span-2" for="shippingVatNumber">
      <UiFormLabel class="flex">
        <span class="mr-1">
          {{ t('form.vatIdLabel') }}
        </span>
        <UiFormHelperText>({{ t('form.optional') }})</UiFormHelperText>
      </UiFormLabel>
      <SfInput
        id="shippingVatNumber"
        v-model="vatNumber"
        name="vatNumber"
        autocomplete="vat-number"
        v-bind="vatNumberAttributes"
        :invalid="invalidVAT"
        :aria-invalid="invalidVAT"
        @input="clearInvalidVAT"
      />
      <span v-if="invalidVAT" class="flex text-negative-700 text-sm mt-2">
        {{ t('storefrontError.address.vatInvalid') }}
      </span>
    </label>

    <label class="@md:col-span-2">
      <UiFormLabel>{{ t('form.streetNameLabel') }} {{ t('form.required') }}</UiFormLabel>
      <SfInput
        v-model="streetName"
        name="streetName"
        autocomplete="address-line1"
        v-bind="streetNameAttributes"
        :invalid="!!errors['streetName']"
      />
      <ErrorMessage as="span" name="streetName" class="flex text-negative-700 text-sm mt-2" />
    </label>

    <label>
      <UiFormLabel>{{ t('form.streetNumberLabel') }} {{ t('form.required') }}</UiFormLabel>
      <SfInput
        v-model="apartment"
        name="streetNumber"
        autocomplete="address-line2"
        v-bind="apartmentAttributes"
        :invalid="!!errors['apartment']"
      />
      <ErrorMessage as="span" name="apartment" class="flex text-negative-700 text-sm mt-2" />
    </label>

    <label>
      <UiFormLabel>{{ t('form.postalCodeLabel') }} {{ t('form.required') }}</UiFormLabel>
      <SfInput
        v-model="zipCode"
        name="zipCode"
        autocomplete="postal-code"
        v-bind="zipCodeAttributes"
        :invalid="!!errors['zipCode']"
      />
      <ErrorMessage as="span" name="zipCode" class="flex text-negative-700 text-sm mt-2" />
    </label>

    <label class="@md:col-span-2">
      <UiFormLabel>{{ t('form.cityLabel') }} {{ t('form.required') }}</UiFormLabel>
      <SfInput
        v-model="city"
        name="city"
        autocomplete="address-level2"
        v-bind="cityAttributes"
        :invalid="!!errors['city']"
      />
      <ErrorMessage as="span" name="city" class="flex text-negative-700 text-sm mt-2" />
    </label>

    <p v-if="addressUpdateFailed" role="alert" class="@md:col-span-3 text-negative-700 text-sm">
      {{ t('checkout.deliveryAddressUpdateFailed') }}
    </p>

    <div
      v-if="!restrictedAddresses || showAddressSaveButton"
      class="@md:col-span-3 flex flex-col @sm:flex-row @sm:justify-between @sm:items-center"
    >
      <label v-if="!restrictedAddresses" class="flex items-center gap-2">
        <SfCheckbox v-model="shippingAsBilling" data-testid="use-shipping-as-billing" />
        <span class="cursor-pointer select-none">{{ t('form.useAsBillingLabel') }}</span>
      </label>

      <div v-if="showAddressSaveButton" :class="{ 'mt-3 @sm:mt-0': !restrictedAddresses }" class="flex items-center">
        <UiButton
          :data-testid="`save-address-${AddressType.Shipping}`"
          :disabled="disabled || shippingAddressUpdating"
          variant="secondary"
          type="submit"
        >
          {{ t('common.actions.saveAddress') }}
        </UiButton>

        <UiButton
          v-if="hasShippingAddress"
          :disabled="shippingAddressUpdating || disabled"
          variant="secondary"
          class="ml-2"
          :data-testid="`close-address-${AddressType.Shipping}`"
          :aria-label="t('common.navigation.closeAddressForm')"
          @click="edit"
        >
          <SfIconClose />
        </UiButton>
      </div>
    </div>
  </form>
</template>

<script setup lang="ts">
import { type Address, AddressType, ApiError, cartGetters, userAddressGetters } from '@plentymarkets/shop-api';
import { SfCheckbox, SfIconClose, SfInput, SfSelect } from '@storefront-ui/vue';
import { ErrorMessage, useForm } from 'vee-validate';
import type { AddressFormShippingProps } from './types';

const { disabled, address, addAddress = false } = defineProps<AddressFormShippingProps>();

const { isGuest, missingGuestCheckoutEmail, backToContactInformation } = useCustomer();
const { data: cart } = useCart();
const { fetchSession } = useFetchSession();
const { default: shippingCountries } = useAggregatedCountries();
const { shippingAsBilling } = useShippingAsBilling();
const { handleCartTotalChanges } = useCartTotalChange();
const { addresses: shippingAddresses } = useAddressStore(AddressType.Shipping);
const { addresses: billingAddresses } = useAddressStore(AddressType.Billing);
const { set: setShippingAddress, hasCheckoutAddress: hasShippingAddress } = useCheckoutAddress(AddressType.Shipping);
const { set: setBillingAddress } = useCheckoutAddress(AddressType.Billing);
const { hasCheckoutAddress: hasBillingAddress } = useCheckoutAddress(AddressType.Billing);
const { addressToSave: billingAddressToSave, save: saveBillingAddress } = useAddressForm(AddressType.Billing);
const { restrictedAddresses } = useRestrictedAddress();
const { shippingAddressUpdating, showBillingAddressSection } = useCheckout();
const {
  add: showNewForm,
  open: editing,
  addressToEdit,
  defaultFormValues,
  hasCompany: hasShippingCompany,
  addressToSave: shippingAddressToSave,
  save: saveShippingAddress,
  validationSchema: shippingSchema,
  refreshAddressDependencies,
} = useAddressForm(AddressType.Shipping);
const { invalidVAT, clearInvalidVAT, vatServerError } = useCreateAddress(AddressType.Shipping);
const basketCountry = cartGetters.getShippingCountryId(cart.value);
const countryIsAvailable = shippingCountries.value.some(({ id }) => id === basketCountry);
const { defineField, errors, setValues, handleSubmit } = useForm({
  validationSchema: shippingSchema,
  initialValues: addAddress && countryIsAvailable ? { country: String(basketCountry) } : undefined,
});

const { labelText: firstNameLabelText, helperText: firstNameHelperText } = useFormLabel(
  t('form.firstNameLabel'),
  hasShippingCompany,
);
const { labelText: lastNameLabel, helperText: lastNameHelperText } = useFormLabel(
  t('form.lastNameLabel'),
  hasShippingCompany,
);

const [firstName, firstNameAttributes] = defineField('firstName');
const [lastName, lastNameAttributes] = defineField('lastName');
const [country, countryAttributes] = defineField('country');
const [streetName, streetNameAttributes] = defineField('streetName');
const [apartment, apartmentAttributes] = defineField('apartment');
const [city, cityAttributes] = defineField('city');
const [zipCode, zipCodeAttributes] = defineField('zipCode');
const [companyName, companyNameAttributes] = defineField('companyName');
const [vatNumber, vatNumberAttributes] = defineField('vatNumber');

const showAddressSaveButton = computed(() => editing.value || showNewForm.value);
const addressUpdateFailed = ref(false);
const savedAddressId = ref(address?.id);

if (!addAddress && address) {
  hasShippingCompany.value = shippingAddressToSave.value?.companyName
    ? true
    : !!userAddressGetters.getCompanyName(address as Address);

  const addressSource = invalidVAT.value || vatServerError.value ? shippingAddressToSave.value : address;

  setValues({
    ...address,
    firstName: addressSource?.firstName || '',
    lastName: addressSource?.lastName || '',
    country: addressSource?.country || '',
    streetName: addressSource?.streetName || '',
    apartment: addressSource?.apartment || '',
    city: addressSource?.city || '',
    zipCode: addressSource?.zipCode || '',
    companyName: addressSource.companyName || '',
    vatNumber: addressSource.vatNumber || '',
  } as unknown as Record<string, string>);

  if (!hasShippingCompany.value) {
    companyName.value = '';
    vatNumber.value = '';
  }
}

const setDefaultFormValues = () => {
  defaultFormValues.value = {
    firstName: firstName.value,
    lastName: lastName.value,
    country: country.value,
    streetName: streetName.value,
    apartment: apartment.value,
    city: city.value,
    zipCode: zipCode.value,
    companyName: companyName.value,
    vatNumber: vatNumber.value,
  };
};

const saveSameBillingAddress = async (shippingAddressForm: Address, savedAddress: Address) => {
  if (restrictedAddresses.value || !shippingAsBilling.value) return true;

  billingAddressToSave.value = { ...(isGuest.value ? savedAddress : shippingAddressForm) };
  if (addAddress) billingAddressToSave.value.primary = true;
  if (!hasShippingCompany.value) {
    billingAddressToSave.value.companyName = '';
    billingAddressToSave.value.vatNumber = '';
  }
  if (!(await saveBillingAddress())) return false;

  const billingAddress =
    addAddress || isGuest.value ? billingAddresses.value[0] : userAddressGetters.getDefault(billingAddresses.value);
  if (!billingAddress || !(await setBillingAddress(billingAddress as Address))) return false;

  usePrimaryAddress(AddressType.Billing).primaryAddressId.value =
    billingAddresses.value.find((item) => item.primary === true)?.id || -1;
  return true;
};

const validateAndSubmitForm = async () => {
  if (disabled || shippingAddressUpdating.value) return;
  if (missingGuestCheckoutEmail.value) return backToContactInformation();

  addressUpdateFailed.value = false;
  shippingAddressUpdating.value = true;
  try {
    let updated: boolean | undefined;
    try {
      updated = await submitForm();
    } catch (error) {
      if (!(error instanceof Error) || error.message !== getErrorCode('1400')) throw error;
      await fetchSession();
      updated = await submitForm();
    }
    if (updated) {
      showNewForm.value = false;
      editing.value = false;
    }
    addressUpdateFailed.value = updated === false;
  } catch (error) {
    if (error instanceof ApiError) useHandleError(error);
    addressUpdateFailed.value = !invalidVAT.value && !vatServerError.value;
  } finally {
    shippingAddressUpdating.value = false;
  }
};

const submitForm = handleSubmit(async (shippingAddressForm) => {
  if (hasShippingCompany.value) setDefaultFormValues();
  shippingAddressToSave.value = { ...shippingAddressForm, id: savedAddressId.value } as Address;
  if (addAddress) shippingAddressToSave.value.primary = true;
  if (!hasShippingCompany.value) {
    shippingAddressToSave.value.companyName = '';
    shippingAddressToSave.value.vatNumber = '';
  }
  const previousAddressIds = new Set(shippingAddresses.value.map(({ id }) => id));
  if (!(await saveShippingAddress(false))) return false;

  const savedAddress = savedAddressId.value
    ? shippingAddresses.value.find(({ id }) => id === savedAddressId.value)
    : (shippingAddresses.value.find(({ id }) => !previousAddressIds.has(id)) ??
      (isGuest.value ? shippingAddresses.value[0] : undefined));
  if (!savedAddress) return false;

  savedAddressId.value = savedAddress.id;
  if (!(await setShippingAddress(savedAddress))) return false;
  usePrimaryAddress(AddressType.Shipping).primaryAddressId.value =
    shippingAddresses.value.find((item) => item.primary === true)?.id || -1;

  if (!(await saveSameBillingAddress(shippingAddressToSave.value, savedAddress))) return false;
  if (!(await refreshAddressDependencies())) return false;
  await handleCartTotalChanges();
  return cartGetters.getShippingCountryId(cart.value) === Number(shippingAddressForm.country);
});

const edit = (address: Address) => {
  if (disabled) return;
  addressToEdit.value = editing.value || showNewForm.value ? ({} as Address) : address;
  editing.value = !(editing.value || showNewForm.value);
  showNewForm.value = false;
};

watch(shippingAsBilling, () => {
  showBillingAddressSection.value = !shippingAsBilling.value || hasBillingAddress.value;
});
</script>
