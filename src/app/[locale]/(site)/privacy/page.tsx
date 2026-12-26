import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  return pageMetadata((await params).locale, "privacy", "/privacy");
}

export default function Page() {
  return <LegalPage doc="privacy" />;
}
