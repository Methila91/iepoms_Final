"use client";
import OrderForm from "@/components/OrderForm";
import { PageHeader } from "@/components/ui";

export default function NewOrderPage() {
  return (<><PageHeader title="New order" sub="Add the source file links on the order page after saving." /><OrderForm /></>);
}
