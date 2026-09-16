import { aiMode } from "@/lib/server/ai";
export async function GET() {
  return Response.json({
    ai: aiMode(),
    payment: process.env.PAYMENT_MODE === "gateway" ? "gateway" : "mock",
  });
}
