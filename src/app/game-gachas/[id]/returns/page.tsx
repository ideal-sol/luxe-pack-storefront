import type { Metadata } from "next";
import { GameReturnsPage } from "@/components/catalog/game-pages";
import { PageContainer } from "@/components/layout/page-container";

export const metadata: Metadata = { title: "実績還元率" };

export default async function Page({ params }: { readonly params: Promise<{ readonly id: string }> }) {
  const { id } = await params;
  return <PageContainer className="route-page"><GameReturnsPage id={id} key={id} /></PageContainer>;
}
