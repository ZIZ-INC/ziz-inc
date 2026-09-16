import { extractDocument } from "@/lib/server/documents";
import { ApiError, failure, guard, uploadBody } from "@/lib/server/security";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    guard(request, "upload", 10);
    const data = await uploadBody(request);
    const file = data.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "Выберите документ.");
    return Response.json({
      text: await extractDocument(file),
      name: file.name,
    });
  } catch (error) {
    return failure(error);
  }
}
