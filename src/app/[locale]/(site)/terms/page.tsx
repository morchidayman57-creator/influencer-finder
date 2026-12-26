import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/terms">): Promise<Metadata> {
  return pageMetadata((await params).locale, "terms", "/terms");
}

export default function Page() {
  return <LegalPage doc="terms" />;
}
