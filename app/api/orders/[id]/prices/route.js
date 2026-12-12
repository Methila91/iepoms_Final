// POST /api/orders/{id}/prices {prices: [{id, unitPrice}], reason} — Admin changes the price per image of an order's lines.
// Fair price rule (lib/prices.js): a lower total applies and the client is notified; a higher total on a
// confirmed order is sent to the client as a proposal; delivered/cancelled orders are locked.
import { route, idParam, ADMIN } from "@/lib/api";
import { changePrices } from "@/lib/orders";

const usd = (c) => `$${(c / 100).toFixed(2)}`;

export const POST = route(async ({ user, params, body, ip }) => {
  const r = await changePrices({ orderId: idParam(params.id), prices: body.prices, reason: body.reason, actor: user, ip });
  const message = {
    none: "No price was changed.",
    applied: `Prices saved: ${usd(r.from)} → ${usd(r.to)}. The client was notified.`,
    pending: r.clientCanAnswer
      ? `The total would rise from ${usd(r.from)} to ${usd(r.to)}, so it was sent to the client as a proposal. The price stays ${usd(r.from)} until the client accepts.`
      : `The total would rise from ${usd(r.from)} to ${usd(r.to)}. This client has no portal login: ask them by email or phone, then click "Record client's agreement".`,
  }[r.mode];
  return { mode: r.mode, message };
}, { access: ADMIN });
