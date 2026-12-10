<template>
  <div class="relative flex border-neutral-200 border-b min-w-[320px] p-4 last:mb-0" data-testid="cart-product-card">
    <div class="relative overflow-hidden rounded-md w-[100px] @sm:w-[176px]">
      <UiLink :tag="NuxtLink" :to="path" class="flex items-center justify-center" data-testid="cart-product-card-link">
        <NuxtImg
          v-if="cartItem.variation?.images?.all?.length"
          ref="img"
          :src="addModernImageExtension(cartItemImage) || '/_nuxt-plenty/images/placeholder.png'"
          :alt="imageAlt"
          :title="
            productImageGetters.getImageName(productImageGetters.getFirstImage(cartItem.variation ?? ({} as Product)))
              ? productImageGetters.getImageName(
                  productImageGetters.getFirstImage(cartItem.variation ?? ({} as Product)),
                )
              : null
          "
          width="300"
          height="300"
          loading="lazy"
          class="w-full h-auto border rounded-md border-neutral-200"
        />
        <SfLoaderCircular v-if="!imageLoaded" class="absolute" size="sm" />
      </UiLink>
    </div>
    <div class="flex flex-col pl-4 min-w-[180px] flex-1">
      <UiLink
        :tag="NuxtLink"
        :to="path"
        variant="secondary"
        class="w-fit no-underline typography-text-sm @sm:typography-text-lg break-word"
      >
        {{ cartGetters.getItemName(cartItem) }}
      </UiLink>

      <div v-if="!cartItem.variation?.bundleComponents && itemPrice != null" data-testid="cart-item-price">
        {{ format(itemPrice) }}<span v-if="netOnly"> ({{ t('common.labels.netPrice') }})</span>
      </div>

      <UiBadges v-if="cartItem.variation" :product="cartItem.variation" :use-availability="true" />
      <div v-if="!cartItem.variation?.bundleComponents && showBundleComponents">
        <div v-if="cartItem.variation" class="mt-2">
          <BasePrice
            v-if="productGetters.showPricePerUnit(cartItem.variation)"
            :base-price="basePriceSingleValue"
            :unit-content="productGetters.getUnitContent(cartItem.variation)"
            :unit-name="productGetters.getUnitName(cartItem.variation)"
          />
        </div>
        <div class="my-2">
          <ul class="text-xs font-normal leading-5 @sm:typography-text-sm text-neutral-700">
            <li v-for="attribute in cartGetters.getItemAttributes(cartItem)" :key="attribute.name">
              <span class="mr-1">{{ attribute.label }}:</span>
              <span class="font-medium">{{ attribute.value }}</span>
            </li>
          </ul>
          <div
            v-if="cartItem.basketItemOrderParams.length > 0"
            class="text-xs font-normal leading-5 @sm:typography-text-sm text-neutral-700"
          >
            <div class="text-[15px]">{{ t('orderProperties.additionalCostsPerItem') }}:</div>
            <CartOrderProperty
              v-for="property in cartItem.basketItemOrderParams"
              :key="property.propertyId"
              :cart-item="cartItem"
              :basket-item-order-param="property"
              :net-only="netOnly"
            />
          </div>
          <div
            v-if="cartGetters.getVariation(cartItem)"
            class="text-xs font-normal leading-5 @sm:typography-text-sm text-neutral-700 mt-3"
          >
            <VariationProperties :product="cartGetters.getVariation(cartItem)" />
          </div>
        </div>
      </div>
      <div
        v-if="cartItem.variation?.bundleComponents && showBundleComponents"
        data-testid="cart-product-card-bundle-components-list"
      >
        <div v-for="(item, index) in cartItem.variation.bundleComponents" :key="index">
          <UiLink
            v-if="productBundleGetters.isItemBundleSalable(item)"
            :tag="NuxtLink"
            :to="localePath(productBundleGetters.getBundleItemUrl(item))"
            variant="secondary"
            class="no-underline typography-text-sm"
          >
            <p>
              {{ productBundleGetters.getBundleItemQuantity(item) }}x
              <span class="underline px-1 h-">{{ productBundleGetters.getBundleItemName(item) }}</span>
            </p>
          </UiLink>
          <p v-else class="text-sm">
            {{ productBundleGetters.getBundleItemQuantity(item) }}x
            <span class="px-1 h-">{{ productBundleGetters.getBundleItemName(item) }}</span>
          </p>
        </div>
      </div>

      <div class="items-start @sm:items-center @sm:mt-auto flex flex-col @sm:flex-row">
        <Price
          v-if="currentFullPrice"
          :price="currentFullPrice"
          :crossed-price="null"
          :display-vat-hint="false"
          size="sm"
          test-id="product-full-price"
          class="@sm:order-1 @sm:ml-auto"
        />

        <UiQuantitySelector
          ref="quantitySelectorReference"
          :disabled="disabled || quantityUpdating || deleteLoading"
          :value="itemQuantitySelector"
          :min-value="productGetters.getMinimumOrderQuantity(cartItem.variation || ({} as Product))"
          :max-value="maximumOrderQuantity"
          class="mt-6 @sm:mt-2"
          @change-quantity="debounceQuantity"
        />
      </div>
      <GuaranteeBlock v-if="cartItem.variation" :product="cartItem.variation" max-width="20rem" class="mt-4" />
    </div>

    <div v-if="deleteLoading" class="absolute top-2 right-2 bg-white p-1.5">
      <SfLoaderCircular aria-label="loading" />
    </div>

    <UiButton
      v-else-if="!disabled"
      square
      data-testid="remove-item-from-basket"
      :disabled="quantityUpdating"
      :aria-label="t('common.actions.removeItemFromBasket')"
      variant="tertiary"
      size="sm"
      class="top-2 right-2 bg-white items-start h-fit"
      @click="deleteItem"
    >
      <SfIconClose size="sm" />
    </UiButton>
  </div>
</template>

<script setup lang="ts">
import { productGetters, productBundleGetters, cartGetters, productImageGetters } from '@plentymarkets/shop-api';
import { SfLoaderCircular, SfIconClose } from '@storefront-ui/vue';
import type { CartProductCardProps } from '~/components/ui/CartProductCard/types';
import type { Product } from '@plentymarkets/shop-api';
import { debounce } from '../../../utils/debounce';
import { getAmikonNetBasePrice } from '~/utils/amikonNetCart';

const { cartItem, disabled = false, netOnly = false } = defineProps<CartProductCardProps>();
const emit = defineEmits(['load']);

const { addModernImageExtension, getImageForViewport } = useModernImage();
const { quantityLimits, setCartItemQuantity, deleteCartItem, showNetPrices } = useCart();
const { send } = useNotification();
const { format } = usePriceFormatter();
const localePath = useLocalizedPath();

const imageLoaded = ref(false);
const img = ref();
const deleteLoading = ref(false);
const quantityUpdating = ref(false);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const quantitySelectorReference = ref(null as any);
const itemQuantitySelector = ref(cartGetters.getItemQty(cartItem));
const itemQuantity = computed(() => cartGetters.getItemQty(cartItem));
const maximumOrderQuantity = ref();
const { getSetting } = useSiteSettings('dontSplitItemBundle');
const showBundleComponents = computed(() => {
  return getSetting() !== '1';
});

onMounted(() => {
  const imgElement = (img.value?.$el as HTMLImageElement) || null;

  if (imgElement) {
    if (!imageLoaded.value) {
      if (imgElement.complete) imageLoaded.value = true;
      imgElement.addEventListener('load', () => (imageLoaded.value = true));
    }

    nextTick(() => {
      if (!imgElement.complete) emit('load');
    });
  } else {
    imageLoaded.value = true;
  }
});

const handleMaximumQuantityCheck = async (quantityCast: number) => {
  const availableStock = quantityLimits.value[cartItem.id];
  const minimum = productGetters.getMinimumOrderQuantity(cartItem.variation || ({} as Product));
  if (
    availableStock === undefined ||
    availableStock < minimum ||
    availableStock <= 0 ||
    quantityCast <= availableStock
  ) {
    maximumOrderQuantity.value = undefined;
    return;
  }

  maximumOrderQuantity.value = availableStock;

  await setCartItemQuantity({
    quantity: maximumOrderQuantity.value,
    cartItemId: cartItem.id,
    productId: cartItem.variationId,
  });
};

const changeQuantity = async (quantity: string) => {
  const quantityCast = Number(quantity);
  if (
    quantityUpdating.value ||
    deleteLoading.value ||
    !Number.isFinite(quantityCast) ||
    quantityCast === itemQuantity.value
  )
    return;

  quantityUpdating.value = true;
  try {
    await setCartItemQuantity({
      quantity: quantityCast,
      cartItemId: cartItem.id,
      productId: cartItem.variationId,
    });
    await handleMaximumQuantityCheck(quantityCast);
  } finally {
    quantityUpdating.value = false;
    // Always display the server-confirmed quantity, including after a rejected change.
    // Do not retain a stale cap if the corrective request also failed.
    if (maximumOrderQuantity.value !== undefined && itemQuantity.value > maximumOrderQuantity.value)
      maximumOrderQuantity.value = undefined;
    quantitySelectorReference.value?.handleOnChange({
      target: { value: String(itemQuantity.value) },
    } as unknown as Event);
  }
};

const deleteItem = async () => {
  debounceQuantity.cancel();
  deleteLoading.value = true;
  try {
    const updatedCart = await deleteCartItem(cartItem);
    if (updatedCart?.items && !updatedCart.items.some((item) => item.id === cartItem.id)) {
      send({ message: t('cart.itemRemoved'), type: 'positive' });
    }
  } finally {
    deleteLoading.value = false;
  }
};

const confirmedPrice = computed(() => cartGetters.getCartItemPrice(cartItem));
const matchingNetTier = computed(() => {
  const { variation } = cartItem;
  if (!variation?.prices) return undefined;

  return [
    productGetters.getGraduatedPriceByQuantity(variation, cartItem.quantity),
    variation.prices.specialOffer,
    variation.prices.default,
  ].find((candidate) => {
    const data = candidate?.data;
    return (
      data &&
      Number.isFinite(data.unitPriceNet) &&
      Math.round(data.unitPrice * 100) === Math.round(confirmedPrice.value * 100)
    );
  });
});

const itemPrice = computed(() =>
  netOnly && !showNetPrices.value ? matchingNetTier.value?.data.unitPriceNet : confirmedPrice.value,
);

const currentFullPrice = computed(() => (itemPrice.value ?? 0) * itemQuantity.value);

const cartItemImage = computed(() => {
  if (cartItem && cartItem.variation) {
    return getImageForViewport(cartItem.variation, 'CartProductCard');
  }
  return '';
});

const debounceQuantity = debounce(changeQuantity, 500);
onBeforeUnmount(() => debounceQuantity.cancel());

const NuxtLink = resolveComponent('NuxtLink');

const basePriceSingleValue = computed(() => {
  const { variation } = cartItem;
  if (!variation) return undefined;
  const tier = productGetters.getGraduatedPriceByQuantity(variation, cartItem.quantity);
  const basePrice = tier?.basePrice != null ? tier : variation.prices?.default;
  if (!netOnly) return basePrice?.basePrice;
  return getAmikonNetBasePrice(showNetPrices.value ? basePrice : matchingNetTier.value, format);
});

const path = computed(() => {
  return localePath('/' + cartGetters.getProductPath(cartItem, useCallisto().isEnabled));
});

const imageAlt = computed(() => {
  const image = cartItem?.variation?.images?.all[0];
  return image ? productImageGetters.getImageAlternate(image) : '';
});

watch(itemQuantity, async (newValue) => {
  if (quantitySelectorReference.value) {
    const event = new Event('input');
    Object.defineProperty(event, 'target', {
      value: { value: newValue },
      writable: true,
    });
    quantitySelectorReference.value.handleOnChange(event);
  }
});
</script>
