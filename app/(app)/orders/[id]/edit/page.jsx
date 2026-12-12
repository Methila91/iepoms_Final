"use client";
import { use } from "react";
import OrderForm from "@/components/OrderForm";
import { PageHeader } from "@/components/ui";

export default function EditOrderPage({ params }) {
  const { id } = use(params);
  return (<><PageHeader title="Edit order" sub="Only orders that are still New can be edited." /><OrderForm orderId={id} /></>);
}
