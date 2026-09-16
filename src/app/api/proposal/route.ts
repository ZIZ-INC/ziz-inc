import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createContent, aiMode } from "@/lib/server/ai";
import { totals } from "@/lib/proposal";
import { failure, guard, jsonBody, sign } from "@/lib/server/security";
export const runtime = "nodejs";
export const maxDuration = 120;
const schema = z.object({
  messages: z.array(z.string().trim().min(10).max(45000)).min(1).max(10),
});
export async function POST(request: Request) {
  try {
    guard(request, "proposal", 8);
    const { messages } = schema.parse(await jsonBody(request));
    const brief = messages
      .map((message, i) => `Сообщение ${i + 1}:\n${message}`)
      .join("\n\n");
    if (brief.length > 60000)
      return Response.json(
        { error: "История слишком длинная. Начните новый диалог." },
        { status: 413 },
      );
    const content = await createContent(brief);
    const proposal = {
      ...content,
      ...totals(content),
      id: randomUUID(),
      date: new Date().toISOString(),
      mode: aiMode(),
    };
    return Response.json({ proposal, token: sign("proposal", proposal) });
  } catch (error) {
    return failure(error);
  }
}
