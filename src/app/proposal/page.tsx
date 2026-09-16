import { ProposalChat } from "@/components/proposal-chat";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Получить коммерческое предложение — ZIZ INC.",
};
export default function ProposalPage() {
  return <ProposalChat />;
}
