import { transcribe } from "@/lib/server/ai";
import { ApiError, failure, guard, uploadBody } from "@/lib/server/security";
export const runtime = "nodejs";
export const maxDuration = 120;
export async function POST(request: Request) {
  try {
    guard(request, "audio", 8);
    const data = await uploadBody(request);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size)
      throw new ApiError(400, "Аудиозапись пуста.");
    const text = (await transcribe(file)).trim();
    if (!text)
      throw new ApiError(422, "Речь не распознана. Попробуйте ещё раз.");
    return Response.json({ text });
  } catch (error) {
    return failure(error);
  }
}
