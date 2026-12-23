import type { Metadata } from "next";
import { GameHowTo } from "@/components/catalog/game-how-to";

export const metadata: Metadata = { title: "遊び方" };

export default async function Page({ params }: { readonly params: Promise<{ readonly id: string }> }) {
  const { id } = await params;
  return <GameHowTo id={id} key={id} />;
}
