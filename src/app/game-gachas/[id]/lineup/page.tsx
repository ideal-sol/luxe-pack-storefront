import type { Metadata } from "next";
import { GameLineupPage } from "@/components/catalog/game-pages";
import { PageContainer } from "@/components/layout/page-container";

export const metadata: Metadata = { title: "排出カードリスト" };

export default async function Page({ params }: { readonly params: Promise<{ readonly id: string }> }) {
  const { id } = await params;
  return <PageContainer className="route-page"><GameLineupPage id={id} key={id} /></PageContainer>;
}
