import { createHash } from "node:crypto";
import { ApiError } from "./security";
import type { Proposal } from "../proposal";

export type PaymentStatus =
  "pending" | "paid" | "failed" | "expired" | "unknown";
export type Payment = {
  id: string;
  proposalId: string;
  amount: number;
  mode: "mock" | "gateway";
  status: PaymentStatus;
  qrText: string;
  expires: number;
};
export function mapStatus(status: string): PaymentStatus {
  if (status === "Processed") return "paid";
  if (["CancelledByUser", "Rejected", "Error", "Cancelled"].includes(status))
    return "failed";
  if (["QrTokenDiscarded", "Expired"].includes(status)) return "expired";
  if (
    [
      "Created",
      "QrTokenCreated",
      "Wait",
      "Waiting",
      "Pending",
      "Processing",
      "WaitPayment",
    ].includes(status)
  )
    return "pending";
  return "unknown";
}
async function gateway(path: string, body?: object) {
  const base = process.env.KASPI_GATEWAY_URL;
  if (!base || !process.env.KASPI_TOKEN_SN || !process.env.KASPI_VTOKEN_SECRET)
    throw new ApiError(503, "Платёжный шлюз не настроен.");
  const response = await fetch(new URL(path, base), {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      "X-Token-SN": process.env.KASPI_TOKEN_SN,
      "X-Vtoken-Secret": process.env.KASPI_VTOKEN_SECRET,
      "X-Profile-Id": process.env.KASPI_PROFILE_ID || "",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  }).catch(() => {
    throw new ApiError(
      502,
      "Платёжный шлюз не отвечает. Проверьте статус перед повторной оплатой.",
    );
  });
  if (!response.ok)
    throw new ApiError(502, "Ошибка платёжного шлюза. Обратитесь к менеджеру.");
  const result = await response.json();
  if (result.StatusCode !== 0 || !result.Data)
    throw new ApiError(502, "Шлюз не подтвердил операцию.");
  return result.Data;
}
export async function createPayment(proposal: Proposal): Promise<Payment> {
  const amount = Math.ceil(proposal.total / 2);
  const expires = Date.now() + 5 * 60000;
  const id = createHash("sha256")
    .update(proposal.id)
    .digest("hex")
    .slice(0, 24);
  if (process.env.PAYMENT_MODE !== "gateway")
    return {
      id,
      proposalId: proposal.id,
      amount,
      mode: "mock",
      status: "pending",
      expires,
      qrText: `ZIZ-DEMO:NOT-A-PAYMENT:${id}:${amount}`,
    };
  if (proposal.mode === "demo")
    throw new ApiError(400, "Реальная оплата демонстрационного КП недоступна.");
  const data = await gateway("/api/qr/create", { amount });
  if (
    !data.QrOperationId ||
    typeof data.QrToken !== "string" ||
    !data.QrToken.startsWith("https://")
  )
    throw new ApiError(502, "Шлюз вернул некорректный QR-код.");
  const expiry = Date.parse(data.ExpireDate);
  return {
    id: String(data.QrOperationId),
    proposalId: proposal.id,
    amount,
    mode: "gateway",
    status: "pending",
    expires: Number.isFinite(expiry) ? expiry : expires,
    qrText: data.QrToken,
  };
}
export async function paymentStatus(payment: Payment): Promise<PaymentStatus> {
  if (payment.mode === "mock")
    return payment.status === "paid"
      ? "paid"
      : payment.expires <= Date.now()
        ? "expired"
        : payment.status;
  // Query the provider even after local expiry: a payment may have completed just before it.
  const data = await gateway(
    `/api/qr/status?qrOperationId=${encodeURIComponent(payment.id)}`,
  );
  return mapStatus(data.Status);
}
