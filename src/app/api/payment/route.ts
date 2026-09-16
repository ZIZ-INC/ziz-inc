import { z } from "zod";
import QRCode from "qrcode";
import {
  createPayment,
  paymentStatus,
  type Payment,
} from "@/lib/server/payments";
import type { Proposal } from "@/lib/proposal";
import {
  ApiError,
  failure,
  guard,
  jsonBody,
  sign,
  verify,
} from "@/lib/server/security";
export const runtime = "nodejs";
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), token: z.string().max(100000) }),
  z.object({
    action: z.enum(["status", "simulate"]),
    token: z.string().max(100000),
  }),
]);
export async function POST(request: Request) {
  try {
    guard(request, "payment", 50);
    const body = input.parse(await jsonBody(request));
    if (body.action === "create") {
      const proposal = verify<Proposal>(body.token, "proposal");
      const payment = await createPayment(proposal);
      return Response.json({
        payment,
        token: sign("payment", payment, 86400000),
        qr: await QRCode.toDataURL(payment.qrText, {
          width: 300,
          margin: 2,
          errorCorrectionLevel: "M",
        }),
      });
    }
    const payment = verify<Payment>(body.token, "payment");
    if (body.action === "simulate") {
      if (payment.mode !== "mock" || process.env.PAYMENT_MODE === "gateway")
        throw new ApiError(
          403,
          "Симуляция доступна только для тестовых платежей.",
        );
      if (payment.expires <= Date.now())
        throw new ApiError(410, "Срок действия QR-кода истёк.");
      payment.status = "paid";
      return Response.json({
        status: "paid",
        token: sign("payment", payment, 86400000),
      });
    }
    return Response.json({ status: await paymentStatus(payment) });
  } catch (error) {
    return failure(error);
  }
}
