import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card max-w-md p-8 text-center">
        <div className="text-5xl font-bold text-brand">404</div>
        <p className="mt-2 font-semibold">This page does not exist.</p>
        <Link href="/" className="btn-primary mt-5">Go to the home page</Link>
      </div>
    </div>
  );
}
