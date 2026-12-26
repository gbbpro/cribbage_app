import Online from "@/components/Online";

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <Online code={(await params).code.toUpperCase()} />;
}
