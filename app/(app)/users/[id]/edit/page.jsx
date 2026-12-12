"use client";
import { use } from "react";
import UserForm from "@/components/UserForm";
import { PageHeader } from "@/components/ui";

export default function EditUserPage({ params }) {
  const { id } = use(params);
  return (<><PageHeader title="Edit staff user" /><UserForm userId={id} /></>);
}
