"use client";
import { deadline, type WorkspaceOrder } from "@/lib/order-workspace";
export default function OrderDeadline({ order }: { order: WorkspaceOrder }) {
 const d = deadline(order);
 return <div className={`text-xs leading-relaxed ${d.urgent ? "text-amber-800" : "text-gray-500"}`}><span className="font-semibold">{d.label}</span>{d.value && <time dateTime={d.value} className="block mt-1">{new Date(d.value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZoneName: undefined })}</time>}</div>;
}
