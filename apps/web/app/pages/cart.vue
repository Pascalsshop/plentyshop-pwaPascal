<template>
  <AmikonCartAppearance>
    <NuxtLayout
      name="checkout"
      :back-label-desktop="t('common.actions.back')"
      :back-label-mobile="t('common.actions.back')"
      :heading="t('cart.myCart')"
    >
      <div v-if="!cartIsEmpty" class="@md:grid @md:grid-cols-12 @md:gap-x-6" data-testid="cart-page-content">
        <div class="col-span-7 mb-2 @md:mb-0" :inert="changingDeliveryCountry">
          <div v-for="(cartItem, index) in cart?.items" :key="cartItem.id">
            <UiCartProductCard :cart-item="cartItem" :net-only="netOnly" :class="{ 'border-t': index === 0 }" />
          </div>
          <Coupon v-if="viewport.isLessThan('lg')" class="mb-2" />
        </div>
        <div
          class="relative col-span-5 @md:sticky @md:top-10 h-fit"
          :class="{ 'pointer-events-none opacity-50': loading }"
        >
          <div v-if="shippingCountries.length" class="mb-4 px-4 @md:px-0" :aria-busy="changingDeliveryCountry">
            <label for="cart-delivery-country" class="mb-1 block font-medium">{{ t('cart.deliveryCountry') }}</label>
            <SfSelect
              id="cart-delivery-country"
              v-model="countryField"
              :placeholder="t('form.selectPlaceholder')"
              :disabled="loading || couponLoading || changingDeliveryCountry || hasCheckoutAddress"
              :aria-describedby="
                hasCheckoutAddress || deliveryCountryError ? 'cart-delivery-country-message' : undefined
              "
              data-testid="cart-delivery-country"
              @update:model-value="changeDeliveryCountry"
            >
              <option v-for="country in shippingCountries" :key="country.id" :value="String(country.id)">
                {{ country.currLangName }}
              </option>
            </SfSelect>
            <p v-if="hasCheckoutAddress" id="cart-delivery-country-message" class="mt-1 text-sm">
              {{ t('cart.changeDeliveryAddressCountry') }}
            </p>
            <p
              v-else-if="deliveryCountryError"
              id="cart-delivery-country-message"
              role="alert"
              class="mt-1 text-sm text-negative-700"
            >
              {{ t('cart.deliveryCountryError') }}
            </p>
          </div>
          <SfLoaderCircular
            v-if="loading || changingDeliveryCountry"
            class="absolute top-[130px] right-0 left-0 m-auto z-loader"
            size="2xl"
          />
          <OrderSummary :cart="cart" :net-only="netOnly" :inert="changingDeliveryCountry">
            <Coupon v-if="viewport.isGreaterOrEquals('lg')" class="mb-5" />
            <UiButton
              data-testid="checkout-button"
              :tag="NuxtLink"
              :to="goToCheckout()"
              size="lg"
              class="w-full mb-4 @md:mb-0"
            >
              {{ t('common.actions.goToCheckout') }}
            </UiButton>
            <client-only>
              <PayPalExpressButton :disabled="loading" location="cartPage" class="mt-4" type="CartPreview" />
              <PayPalPayLaterBanner
                v-if="!netOnly"
                placement="cart"
                location="cartPage"
                :amount="cartGetters.getTotal(cartGetters.getTotals(cart))"
              />
            </client-only>
          </OrderSummary>
        </div>
      </div>
      <div v-else class="flex items-center justify-center flex-col pt-24 pb-32" data-testid="cart-page-content">
        <h2 class="mt-8 typography-headline-3 font-bold">{{ t('cart.empty') }}</h2>
        <ModuleComponentRendering area="cart.empty" class="mt-6" />
      </div>
    </NuxtLayout>
  </AmikonCartAppearance>
</template>

<script setup lang="ts">
import { SfLoaderCircular, SfSelect } from '@storefront-ui/vue';
import { type Cart, type Data, cartGetters } from '@plentymarkets/shop-api';
import type { Locale } from '#i18n';
import { usesAmikonEuNetCart } from '~/utils/amikonNetCart';

defineI18nRoute({
  locales: process.env.LANGUAGELIST?.split(',') as Locale[],
});

const { setPageMeta } = usePageMeta();

definePageMeta({ pageType: 'static' });

const NuxtLink = resolveComponent('NuxtLink');
const viewport = useViewport();
const localePath = useLocalizedPath();
const { isAuthorized } = useCustomer();
const { data: cart, cartIsEmpty, loading, setCart } = useCart();
const { loading: couponLoading } = useCoupon();
const { fetchSession } = useFetchSession();
const sdk = useSdk().plentysystems as ReturnType<typeof useSdk>['plentysystems'] & {
  setCartShippingCountry: (countryId: number) => Promise<Data<Cart>>;
};
const { default: shippingCountries, fetchAggregatedCountries } = useAggregatedCountries();
if (!shippingCountries.value.length) await fetchAggregatedCountries();

const selectedCountry = computed(() => String(cartGetters.getShippingCountryId(cart.value) || ''));
const countryField = ref(selectedCountry.value);
watch(selectedCountry, (countryId) => (countryField.value = countryId));

const hasCheckoutAddress = computed(() =>
  Boolean(cart.value.customerShippingAddressId || cart.value.customerInvoiceAddressId),
);
const changingDeliveryCountry = ref(false);
const deliveryCountryError = ref(false);

const changeDeliveryCountry = async (value: string) => {
  if (value === selectedCountry.value || changingDeliveryCountry.value) return;

  deliveryCountryError.value = false;
  changingDeliveryCountry.value = true;
  try {
    const { data } = await sdk.setCartShippingCountry(Number(value));
    if (!data) throw new Error('Empty basket response');
    setCart(data);
  } catch {
    await fetchSession();
    deliveryCountryError.value = selectedCountry.value !== value;
  } finally {
    countryField.value = selectedCountry.value;
    changingDeliveryCountry.value = false;
  }
};

const netOnly = computed(() => {
  const countryId = cartGetters.getShippingCountryId(cart.value);
  const country = shippingCountries.value.find(({ id }) => id === countryId);
  return usesAmikonEuNetCart(country?.isoCode2?.toLowerCase() ?? '');
});
const goToCheckout = () => (isAuthorized.value ? localePath(paths.checkout) : localePath(paths.guestLogin));

const icon = 'page';
setPageMeta(t('common.labels.cart'), icon);
</script>
