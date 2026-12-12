// POST /api/orders/{id}/price-proposal {action: "withdraw" | "record", note} — Admin answers the waiting price proposal:
// withdraw it (the old price stays) or record that the client agreed by email/phone (note required).
import { route, idParam, ADMIN } from "@/lib/api";
import { decideProposal } from "@/lib/prices";

export const POST = route(async ({ user, params, body, ip }) => decideProposal({ orderId: idParam(params.id), action: String(body.action || ""), note: body.note, actor: user, ip }), { access: ADMIN });
