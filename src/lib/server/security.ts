import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const globalState = globalThis as unknown as {
  zizSecret?: string;
  zizRates?: Map<string, { count: number; until: number }>;
};
function secret() {
  if (process.env.APP_SECRET && process.env.APP_SECRET.length >= 32)
    return process.env.APP_SECRET;
  if (process.env.NODE_ENV === "production")
    throw new ApiError(
      503,
      "Сервис не настроен: требуется APP_SECRET длиной от 32 символов.",
    );
  return (globalState.zizSecret ??= randomBytes(32).toString("hex"));
}
export function sign<T>(kind: string, data: T, lifetime = 86400000) {
  const body = Buffer.from(
    JSON.stringify({ kind, data, expires: Date.now() + lifetime }),
  ).toString("base64url");
  return (
    body + "." + createHmac("sha256", secret()).update(body).digest("base64url")
  );
}
export function verify<T>(token: string, kind: string): T {
  if (typeof token !== "string" || token.length > 100000)
    throw new ApiError(400, "Некорректный идентификатор.");
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra)
    throw new ApiError(400, "Некорректная подпись.");
  const expected = createHmac("sha256", secret()).update(body).digest();
  const received = Buffer.from(signature, "base64url");
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  )
    throw new ApiError(403, "Документ изменён или подпись недействительна.");
  const decoded = JSON.parse(Buffer.from(body, "base64url").toString());
  if (decoded.kind !== kind || decoded.expires < Date.now())
    throw new ApiError(
      410,
      "Срок действия истёк. Создайте новое предложение или платёж.",
    );
  return decoded.data;
}
export function guard(request: Request, bucket = "general", limit = 30) {
  const origin = request.headers.get("origin");
  // Next can expose 0.0.0.0 in request.url; compare the public host instead.
  const expectedOrigin = new URL(request.url);
  expectedOrigin.host = request.headers.get("host") || expectedOrigin.host;
  const forwardedProtocol = request.headers.get("x-forwarded-proto");
  if (forwardedProtocol === "https" || forwardedProtocol === "http")
    expectedOrigin.protocol = forwardedProtocol + ":";
  if (origin && origin !== expectedOrigin.origin)
    throw new ApiError(403, "Запрос с другого сайта запрещён.");
  const rates = (globalState.zizRates ??= new Map());
  const now = Date.now();
  for (const [key, entry] of rates) if (entry.until < now) rates.delete(key);
  const key =
    bucket +
    ":" +
    (request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local");
  const entry = rates.get(key) || { count: 0, until: now + 60000 };
  if (++entry.count > limit)
    throw new ApiError(429, "Слишком много запросов. Попробуйте через минуту.");
  rates.set(key, entry);
}
export async function boundedBody(
  request: Request,
  max = 150000,
): Promise<Uint8Array> {
  if (Number(request.headers.get("content-length")) > max)
    throw new ApiError(413, "Файл или сообщение слишком большие.");
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "Пустой запрос.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > max) {
      await reader.cancel();
      throw new ApiError(413, "Файл или сообщение слишком большие.");
    }
    chunks.push(value);
  }
  return new Uint8Array(Buffer.concat(chunks));
}
export async function jsonBody(request: Request) {
  try {
    return JSON.parse(new TextDecoder().decode(await boundedBody(request)));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "Некорректный JSON.");
  }
}
export async function uploadBody(request: Request) {
  const body = await boundedBody(request, 10 * 1024 * 1024 + 16384);
  try {
    return await new Response(body as BodyInit, {
      headers: { "content-type": request.headers.get("content-type") || "" },
    }).formData();
  } catch {
    throw new ApiError(400, "Не удалось прочитать загрузку.");
  }
}
export function failure(error: unknown) {
  if (error instanceof ApiError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof z.ZodError)
    return Response.json(
      { error: "Проверьте формат и длину сообщения." },
      { status: 400 },
    );
  // Never log prompts, uploaded documents, credentials or upstream bodies.
  console.error(
    "API failure:",
    error instanceof Error ? error.name : "Unknown",
  );
  return Response.json(
    { error: "Не удалось выполнить запрос. Попробуйте ещё раз." },
    { status: 500 },
  );
}
