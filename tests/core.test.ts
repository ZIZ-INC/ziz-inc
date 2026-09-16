import test from "node:test";
import assert from "node:assert/strict";
import {
  contentSchema,
  demoProposal,
  totals,
  company,
} from "../src/lib/proposal";
import { sign, verify, guard, boundedBody } from "../src/lib/server/security";
import {
  createPayment,
  mapStatus,
  paymentStatus,
  type Payment,
} from "../src/lib/server/payments";
import { extractDocument } from "../src/lib/server/documents";
import { exportDocx } from "../src/lib/server/export";
import { createContent } from "../src/lib/server/ai";

process.env.APP_SECRET = "test-only-secret-with-more-than-32-characters";
process.env.PAYMENT_MODE = "mock";
const content = demoProposal(
  "Разработать интернет-магазин с каталогом, корзиной и онлайн-оплатой.",
);
const proposal = {
  ...content,
  ...totals(content),
  id: "test-proposal-id",
  date: "2026-09-16T00:00:00Z",
  mode: "demo" as const,
};

test("proposal validates five stages and computes totals on server", () => {
  assert.equal(content.stages.length, 5);
  assert.equal(proposal.total, 870000);
  assert.equal(proposal.days, 29);
  assert.equal(
    demoProposal("Интернет-магазин с адаптацией под мобильные устройства")
      .title,
    "Веб-платформа",
  );
  assert.throws(() =>
    contentSchema.parse({ ...content, stages: content.stages.slice(1) }),
  );
  assert.throws(() =>
    contentSchema.parse({
      ...content,
      stages: content.stages.map((s) => ({ ...s, cost: -1 })),
    }),
  );
});
test("signed proposal rejects amount tampering, wrong kind and expiry", () => {
  const token = sign("proposal", proposal);
  assert.equal(verify<typeof proposal>(token, "proposal").total, 870000);
  const [body, signature] = token.split(".");
  const changed = JSON.parse(Buffer.from(body, "base64url").toString());
  changed.data.total = 1;
  assert.throws(() =>
    verify(
      Buffer.from(JSON.stringify(changed)).toString("base64url") +
        "." +
        signature,
      "proposal",
    ),
  );
  assert.throws(() => verify(token, "payment"));
  assert.throws(() => verify(sign("proposal", proposal, -1), "proposal"));
});
test("mock payment uses signed proposal total and does not pretend to be a bank URL", async () => {
  const payment = await createPayment(proposal);
  assert.equal(payment.amount, 435000);
  assert.equal(payment.mode, "mock");
  assert.match(payment.qrText, /NOT-A-PAYMENT/);
  assert.equal(await paymentStatus(payment), "pending");
  assert.equal(await paymentStatus({ ...payment, expires: 0 }), "expired");
  assert.equal(
    await paymentStatus({ ...payment, status: "paid", expires: 0 }),
    "paid",
  );
});
test("provider statuses are normalized without assuming unknown means paid", () => {
  assert.equal(mapStatus("Processed"), "paid");
  assert.equal(mapStatus("Rejected"), "failed");
  assert.equal(mapStatus("QrTokenDiscarded"), "expired");
  assert.equal(mapStatus("NewUnexpectedState"), "unknown");
});
test("cross-origin requests and excessive traffic are rejected", () => {
  assert.doesNotThrow(() =>
    guard(
      new Request("http://0.0.0.0:3000/api/upload", {
        headers: { host: "localhost:3000", origin: "http://localhost:3000" },
      }),
      "bind-address",
    ),
  );
  assert.throws(() =>
    guard(
      new Request("http://localhost/api/proposal", {
        headers: { origin: "https://evil.example" },
      }),
    ),
  );
  const request = new Request("http://localhost/api/proposal");
  guard(request, "test-rate", 1);
  assert.throws(() => guard(request, "test-rate", 1));
});
test("body limits apply even when content-length is missing", async () => {
  const request = new Request("http://localhost/", {
    method: "POST",
    body: "x".repeat(100),
  });
  await assert.rejects(boundedBody(request, 10));
});
test("TXT extraction accepts UTF-8 and rejects spoofed/empty/binary inputs", async () => {
  assert.match(
    await extractDocument(
      new File(["Нужен сайт для доставки продуктов."], "brief.txt"),
    ),
    /доставки/,
  );
  await assert.rejects(
    extractDocument(new File(["not a real pdf"], "brief.pdf")),
  );
  await assert.rejects(extractDocument(new File(["hello"], "brief.exe")));
  await assert.rejects(extractDocument(new File([], "brief.txt")));
  await assert.rejects(
    extractDocument(new File([new Uint8Array([0, 1, 2])], "brief.txt")),
  );
});
test("DOCX export roundtrip preserves company, terms and five-stage proposal", async () => {
  const buffer = await exportDocx(proposal);
  const text = await extractDocument(
    new File([new Uint8Array(buffer)], "proposal.docx"),
  );
  assert.ok(text.includes(company.name));
  assert.ok(text.includes(company.terms));
  assert.ok(text.includes(company.director));
  assert.ok(text.includes("870"));
  for (const stage of content.stages) assert.ok(text.includes(stage.name));
});
test("PDF extraction reads a real text-layer PDF", async () => {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 500 700] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const stream =
    "BT /F1 12 Tf 40 600 Td (Build an online store with a catalog and payment.) Tj ET";
  objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const start = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
    .join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  const text = await extractDocument(new File([pdf], "brief.pdf"));
  assert.match(text, /online store/);
});
test("gateway contract uses server credentials, amount and documented routes", async () => {
  const original = globalThis.fetch;
  process.env.PAYMENT_MODE = "gateway";
  process.env.KASPI_GATEWAY_URL = "https://gateway.example";
  process.env.KASPI_TOKEN_SN = "server-token";
  process.env.KASPI_VTOKEN_SECRET = "server-secret";
  const calls: string[] = [];
  globalThis.fetch = (async (url, init) => {
    calls.push(String(url));
    assert.equal(
      (init?.headers as Record<string, string>)["X-Token-SN"],
      "server-token",
    );
    if (String(url).includes("/create")) {
      assert.deepEqual(JSON.parse(init?.body as string), { amount: 435000 });
      return Response.json({
        StatusCode: 0,
        Data: {
          QrOperationId: 123,
          QrToken: "https://pay.kaspi.kz/pay/test",
          ExpireDate: "2099-01-01T00:00:00Z",
        },
      });
    }
    return Response.json({ StatusCode: 0, Data: { Status: "Processed" } });
  }) as typeof fetch;
  try {
    await assert.rejects(createPayment(proposal));
    const p = await createPayment({ ...proposal, mode: "gemini" });
    assert.equal(p.id, "123");
    assert.equal(await paymentStatus(p), "paid");
    assert.equal(
      calls[1],
      "https://gateway.example/api/qr/status?qrOperationId=123",
    );
  } finally {
    globalThis.fetch = original;
    process.env.PAYMENT_MODE = "mock";
  }
});
test("AI structured output is validated and provider failures never fall back to demo", async () => {
  const original = globalThis.fetch;
  process.env.AI_MODE = "gemini";
  process.env.GEMINI_API_KEY = "test-key";
  globalThis.fetch = (async (_url, init) => {
    const request = JSON.parse(init?.body as string);
    assert.ok(request.systemInstruction);
    assert.ok(request.generationConfig.responseJsonSchema);
    return Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(content) }] } }],
    });
  }) as typeof fetch;
  try {
    assert.equal(
      (await createContent("Нужен интернет-магазин.")).stages.length,
      5,
    );
    globalThis.fetch = (async () =>
      Response.json({ error: "quota" }, { status: 429 })) as typeof fetch;
    await assert.rejects(createContent("Нужен сайт"), /Лимит/);
    globalThis.fetch = (async () =>
      Response.json({
        candidates: [{ content: { parts: [{ text: '{"invalid":true}' }] } }],
      })) as typeof fetch;
    await assert.rejects(createContent("Нужен сайт"), /формата/);
  } finally {
    globalThis.fetch = original;
    process.env.AI_MODE = "demo";
    delete process.env.GEMINI_API_KEY;
  }
});
