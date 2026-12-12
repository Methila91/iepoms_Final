"use client";
// Service lines of an order with a live total. Prices shown here are only a preview:
// the backend recalculates every price from the Services table when the order is saved.
import { Plus, Trash2 } from "lucide-react";
import { money } from "@/lib/client/format";

export const emptyLine = () => ({ serviceId: "", quantity: "1", instructions: "" });

export default function ItemsEditor({ items, setItems, services, maxItems = 20, maxQuantity = 10000, error }) {
  const byId = Object.fromEntries(services.map((s) => [String(s.id), s]));
  const update = (i, k, v) => setItems(items.map((it, n) => (n === i ? { ...it, [k]: v } : it)));
  const total = items.reduce((sum, it) => {
    const s = byId[String(it.serviceId)];
    const q = Number(it.quantity);
    return s && Number.isInteger(q) && q > 0 ? sum + s.unitPrice * q : sum;
  }, 0);
  const hours = Math.max(0, ...items.map((it) => (byId[String(it.serviceId)] ? byId[String(it.serviceId)].turnaroundHours : 0)));
  const groups = services.reduce((g, s) => { (g[s.category] = g[s.category] || []).push(s); return g; }, {});

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="table">
          <thead><tr><th className="min-w-56">Service</th><th className="w-28">Images</th><th className="min-w-48">Notes for this line</th><th className="w-28 text-right">Line total</th><th className="w-10"></th></tr></thead>
          <tbody>
            {items.map((it, i) => {
              const s = byId[String(it.serviceId)];
              const q = Number(it.quantity);
              return (
                <tr key={i}>
                  <td>
                    <select className="input" value={it.serviceId} onChange={(e) => update(i, "serviceId", e.target.value)} aria-label={`Service, line ${i + 1}`}>
                      <option value="">Choose a service…</option>
                      {Object.entries(groups).map(([cat, list]) => <optgroup key={cat} label={cat}>{list.map((x) => <option key={x.id} value={x.id}>{x.name} — {money(x.unitPrice)}</option>)}</optgroup>)}
                    </select>
                    {s && <div className="mt-1 text-xs muted">{money(s.unitPrice)} per image · about {s.turnaroundHours} h</div>}
                  </td>
                  <td><input type="number" min="1" max={maxQuantity} step="1" className="input" value={it.quantity} onChange={(e) => update(i, "quantity", e.target.value)} aria-label={`Images, line ${i + 1}`} /></td>
                  <td><input className="input" maxLength={1000} value={it.instructions} onChange={(e) => update(i, "instructions", e.target.value)} aria-label={`Notes, line ${i + 1}`} /></td>
                  <td className="text-right font-semibold">{s && Number.isInteger(q) && q > 0 ? money(s.unitPrice * q) : "—"}</td>
                  <td>{items.length > 1 && <button type="button" className="text-red-600" onClick={() => setItems(items.filter((_, n) => n !== i))} aria-label={`Remove line ${i + 1}`}><Trash2 size={16} /></button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {error && <div className="field-error px-1">{error}</div>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="btn-outline" disabled={items.length >= maxItems} onClick={() => setItems([...items, emptyLine()])}><Plus size={16} /> Add a line</button>
        <div className="text-right text-sm">
          <div>Estimated total <b className="text-lg">{money(total)}</b></div>
          {hours > 0 && <div className="muted">Due about {hours} h after the order is received</div>}
        </div>
      </div>
    </div>
  );
}
