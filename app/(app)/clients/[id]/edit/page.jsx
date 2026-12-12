"use client";
import { use } from "react";
import ClientForm from "@/components/ClientForm";
import { PageHeader } from "@/components/ui";

export default function EditClientPage({ params }) {
  const { id } = use(params);
  return (<><PageHeader title="Edit client" /><ClientForm clientId={id} /></>);
}
