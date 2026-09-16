import { z } from "zod";
import type { Proposal } from "@/lib/proposal";
import { exportDocx } from "@/lib/server/export";
import { failure, guard, jsonBody, verify } from "@/lib/server/security";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    guard(request, "export", 15);
    const { token } = z
      .object({ token: z.string().max(100000) })
      .parse(await jsonBody(request));
    const proposal = verify<Proposal>(token, "proposal");
    const buffer = await exportDocx(proposal);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "content-type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "content-disposition": `attachment; filename="ZIZ-proposal-${proposal.id.slice(0, 8)}.docx"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
