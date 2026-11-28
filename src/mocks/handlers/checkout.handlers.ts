import {
  AddCartItemInputSchema,
  CouponInputSchema,
  CreateOrderInputSchema,
  CreateQuoteInputSchema,
  IDEMPOTENCY_KEY_HEADER,
  IDEMPOTENT_REPLAYED_HEADER,
  MergeCartInputSchema,
  OrderStatusSchema,
  UpdateCartItemInputSchema,
} from '@/contracts';
import {
  addCartItem,
  applyCoupon,
  getOrCreateCart,
  mergeGuestCart,
  removeCartItem,
  removeCoupon,
  toCartResponse,
  updateCartItem,
} from '../db/repositories/carts';
import { createOrder, findOrder, listOrders } from '../db/repositories/orders';
import { createQuote } from '../db/repositories/quotes';
import { runQuoteHooks } from '../scenarios/runtime';
import { MockHttpError } from '../utils/http-error';
import { ok, route } from './route';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const checkoutHandlers = [
  route('get', '/cart', (ctx) => ok(toCartResponse(getOrCreateCart(ctx.cartOwner())))),

  route('post', '/cart/items', async (ctx) => {
    const input = await ctx.body(AddCartItemInputSchema);
    return ok(toCartResponse(addCartItem(ctx.cartOwner(), input)));
  }),

  route('patch', '/cart/items/:itemId', async (ctx) => {
    const { quantity } = await ctx.body(UpdateCartItemInputSchema);
    return ok(toCartResponse(updateCartItem(ctx.cartOwner(), ctx.params.itemId!, quantity)));
  }),

  route('delete', '/cart/items/:itemId', (ctx) =>
    ok(toCartResponse(removeCartItem(ctx.cartOwner(), ctx.params.itemId!))),
  ),

  route('put', '/cart/coupon', async (ctx) => {
    const { code } = await ctx.body(CouponInputSchema);
    return ok(toCartResponse(applyCoupon(ctx.cartOwner(), code)));
  }),

  route('delete', '/cart/coupon', (ctx) => ok(toCartResponse(removeCoupon(ctx.cartOwner())))),

  route('post', '/cart/merge', async (ctx) => {
    const user = ctx.requireUser();
    const { guestCartToken } = await ctx.body(MergeCartInputSchema);
    return ok(toCartResponse(mergeGuestCart(`user:${user.id}`, guestCartToken)));
  }),

  route('post', '/quotes', async (ctx) => {
    const input = await ctx.body(CreateQuoteInputSchema);
    const owner = ctx.cartOwner();
    runQuoteHooks({ owner, purpose: input.purpose ?? 'summary' });
    return ok(createQuote(owner, input.network));
  }),

  route('post', '/orders', async (ctx) => {
    const user = ctx.requireUser();
    const key = ctx.request.headers.get(IDEMPOTENCY_KEY_HEADER);
    if (!key || !UUID.test(key)) {
      throw new MockHttpError('BAD_REQUEST', {
        message: `Envie o header ${IDEMPOTENCY_KEY_HEADER} com um uuid.`,
      });
    }
    const input = await ctx.body(CreateOrderInputSchema);
    const { order, replayed } = createOrder(user, input, key);
    return ok(order, {
      status: replayed ? 200 : 201,
      headers: { [IDEMPOTENT_REPLAYED_HEADER]: String(replayed) },
    });
  }),

  route('get', '/orders', (ctx) => {
    const user = ctx.requireUser();
    const status = ctx.url.searchParams.get('status');
    const parsed = status ? OrderStatusSchema.safeParse(status) : null;
    if (parsed && !parsed.success) {
      throw new MockHttpError('VALIDATION_ERROR', { fieldErrors: { status: ['Status inválido'] } });
    }
    return ok(listOrders(user.id, parsed?.data));
  }),

  route('get', '/orders/:id', (ctx) => {
    const user = ctx.requireUser();
    const record = findOrder(ctx.params.id!);
    if (!record) throw new MockHttpError('ORDER_NOT_FOUND');
    if (record.userId !== user.id) throw new MockHttpError('FORBIDDEN');
    return ok(record.order);
  }),
];
