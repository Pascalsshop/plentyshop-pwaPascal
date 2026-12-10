import { mount } from '@vue/test-utils';
import { OrderSummary, UiCartProductCard } from '#components';
import type { Cart, Product } from '@plentymarkets/shop-api';
import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { usesAmikonEuNetCart } from '~/utils/amikonNetCart';
import { ProductMock } from '../../../../__tests__/__mocks__/product.mock';

const { cartState } = vi.hoisted(() => ({ cartState: vi.fn() }));
mockNuxtImport('useCart', () => cartState);

const cart: Cart = {
  id: 1,
  sessionId: '1',
  orderId: null,
  customerId: null,
  customerShippingAddressId: null,
  currency: '1',
  referrerId: 1,
  shippingCountryId: 12,
  methodOfPaymentId: 6000,
  shippingProviderId: 101,
  shippingProfileId: 6,
  itemSum: 1,
  itemSumNet: 1,
  basketAmount: 1,
  basketAmountNet: 1,
  shippingAmount: 1,
  shippingAmountNet: 1,
  paymentAmount: 0,
  couponCode: '',
  couponDiscount: 0,
  shippingDeleteByCoupon: false,
  basketRebate: 0,
  maxFsk: 0,
  orderTimestamp: null,
  createdAt: '1',
  updatedAt: '1',
  basketRebateType: '0',
  customerInvoiceAddressId: null,
  itemQuantity: 1,
  totalVats: [
    {
      vatAmount: 1,
      vatValue: 19,
    },
  ],
  subAmount: 1,
  isExportDelivery: true,
  shopCountryId: 1,
  itemWishListIds: {},
  items: [
    {
      id: 1,
      quantity: 1,
      price: 180,
      itemId: 157,
      variation: null,
      variationId: 1100,
      basketItemOrderParams: [],
      inputLength: 0,
      inputWidth: 0,
      setComponents: [],
      itemType: 1,
    },
  ],
  maxDeliveryDays: [],
};

describe('<OrderSummary />', () => {
  beforeEach(() => {
    cartState.mockReturnValue({ showNetPrices: ref(false) });
  });

  it('should render component', () => {
    const wrapper = mount(OrderSummary, {
      props: {
        cart,
      },
    });

    expect(wrapper.getByTestId('order-summary'));
  });

  it.each([false, true])('should pair each label with its own non-wrapping amount (net=%s)', (net) => {
    cartState.mockReturnValue({ showNetPrices: ref(net) });
    const wrapper = mount(OrderSummary, {
      props: { cart: { ...cart, couponDiscount: 5, totalVats: [{ vatAmount: 7, vatValue: 19 }] } },
    });

    for (const [label, amount] of [
      ['subtotal-label', 'subtotal'],
      ['shipping-label', 'shipping'],
      ['coupon-label', 'coupon-value'],
      ['vat-label', 'vat'],
      ['total-label', 'total'],
      ...(net ? [['total-net-label', 'total-net']] : []),
    ]) {
      const value = wrapper.get(`[data-testid="${amount}"]`);
      expect(value.element.parentElement).toBe(wrapper.get(`[data-testid="${label}"]`).element.parentElement);
      expect(value.classes()).toContain('whitespace-nowrap');
      expect(value.classes()).toContain('shrink-0');
    }
    wrapper.unmount();
  });

  it('should retain the backend net, shipping, VAT and total amounts without recalculating them', () => {
    cartState.mockReturnValue({ showNetPrices: ref(true) });
    const { format } = usePriceFormatter();
    const wrapper = mount(OrderSummary, {
      props: {
        cart: {
          ...cart,
          itemSumNet: 5000,
          shippingAmountNet: 378.15,
          basketAmountNet: 5378.15,
          basketAmount: 6400,
          totalVats: [{ vatAmount: 1021.85, vatValue: 19 }],
        },
      },
    });

    for (const [testId, value] of [
      ['subtotal', 5000],
      ['shipping', 378.15],
      ['vat', 1021.85],
      ['total-net', 5378.15],
      ['total', 6400],
    ] as const) {
      expect(wrapper.get(`[data-testid="${testId}"]`).text()).toBe(format(value));
    }
    wrapper.unmount();
  });

  it('only shows confirmed net amounts in the cart, and the payable total and VAT at checkout', async () => {
    const { format } = usePriceFormatter();
    const wrapper = mount(OrderSummary, {
      props: {
        netOnly: true,
        cart: {
          ...cart,
          itemSum: 2975,
          itemSumNet: 2458.68,
          shippingAmount: 121,
          shippingAmountNet: 100,
          basketAmount: 3096,
          basketAmountNet: 2558.68,
          totalVats: [{ vatAmount: 537.32, vatValue: 21 }],
          couponDiscount: 50,
        },
      },
    });

    expect(wrapper.get('[data-testid="subtotal"]').text()).toBe(format(2458.68));
    expect(wrapper.get('[data-testid="shipping"]').text()).toBe(format(100));
    expect(wrapper.get('[data-testid="total-net"]').text()).toBe(format(2558.68));
    expect(wrapper.get('[data-testid="cart-net-price-note"]').text()).toBe(t('cart.taxShownAtCheckout'));
    for (const testId of ['vat', 'total', 'coupon-value']) {
      expect(wrapper.find(`[data-testid="${testId}"]`).exists()).toBe(false);
    }

    await wrapper.setProps({ netOnly: false });
    expect(wrapper.get('[data-testid="total-label"]').text()).toBe(t('common.labels.total'));
    expect(wrapper.get('[data-testid="total"]').text()).toBe(format(3096));
    expect(wrapper.get('[data-testid="vat"]').text()).toBe(format(537.32));
    wrapper.unmount();
  });

  it('shows pending shipping in the EU net cart when the address is missing', () => {
    const wrapper = mount(OrderSummary, {
      props: { cart: { ...cart, shippingAmount: 0, shippingAmountNet: 0 }, netOnly: true },
    });

    expect(wrapper.get('[data-testid="shipping"]').text()).toBe(t('shipping.method.pendingCost'));
    wrapper.unmount();
  });

  it('should retain the free-shipping label and omit absent discounts', () => {
    const wrapper = mount(OrderSummary, { props: { cart: { ...cart, shippingAmount: 0 } } });
    expect(wrapper.get('[data-testid="shipping"]').text()).toBe(t('shipping.method.free'));
    expect(wrapper.find('[data-testid="coupon-value"]').exists()).toBe(false);
    wrapper.unmount();
  });
});

describe('<UiCartProductCard /> net-only pricing', () => {
  it('uses the matching net unit price and omits the amount if the net price is unavailable', async () => {
    cartState.mockReturnValue({ showNetPrices: ref(false), quantityLimits: ref({}) });
    const item = { ...cart.items![0]!, variation: ProductMock as unknown as Product };
    const { format } = usePriceFormatter();
    const wrapper = mount(UiCartProductCard, { props: { cartItem: item, netOnly: true, disabled: true } });

    expect(wrapper.get('[data-testid="cart-item-price"]').text()).toContain(format(151.26050420168));
    expect(wrapper.get('[data-testid="product-full-price"]').text()).toBe(format(151.26050420168));

    await wrapper.setProps({ cartItem: { ...item, price: 179 } });
    expect(wrapper.find('[data-testid="cart-item-price"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="product-full-price"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('keeps an existing cart net price without converting it again', () => {
    cartState.mockReturnValue({ showNetPrices: ref(true), quantityLimits: ref({}) });
    const item = { ...cart.items![0]!, price: 2458.68 };
    const { format } = usePriceFormatter();
    const wrapper = mount(UiCartProductCard, { props: { cartItem: item, netOnly: true, disabled: true } });

    expect(wrapper.get('[data-testid="cart-item-price"]').text()).toContain(format(item.price));
    expect(wrapper.get('[data-testid="product-full-price"]').text()).toBe(format(item.price));
    wrapper.unmount();
  });
});

describe('EU net cart delivery country', () => {
  it.each([
    ['fr', true],
    ['nl', true],
    ['de', false],
    ['ch', false],
    ['gb', false],
    ['', false],
  ])('uses the correct display for %j', (iso, netOnly) => {
    expect(usesAmikonEuNetCart(iso)).toBe(netOnly);
  });
});
