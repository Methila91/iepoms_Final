// POST /api/portal/orders/{id}/price-proposal {action: "accept" | "decline", note} — the client answers a new price.
// Until the client accepts, the old price stays. Another company's order answers 404.
import { route, idParam, CLIENT } from "@/lib/api";
import { decideProposal } from "@/lib/prices";

export const POST = route(async ({ user, params, body, ip }) => decideProposal({ orderId: idParam(params.id), action: String(body.action || ""), note: body.note, actor: user, ip }), { access: CLIENT });
