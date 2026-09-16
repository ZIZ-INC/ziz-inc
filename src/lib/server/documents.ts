import mammoth from "mammoth";
import { ApiError } from "./security";

export async function extractDocument(file: File): Promise<string> {
  if (!file.size || file.size > 10 * 1024 * 1024)
    throw new ApiError(413, "Документ должен быть непустым и не больше 10 МБ.");
  const extension = file.name.split(".").pop()?.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  let text = "";
  try {
    if (extension === "txt") {
      if (buffer.includes(0))
        throw new ApiError(415, "TXT должен содержать текст в UTF-8.");
      text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } else if (extension === "docx") {
      if (buffer.subarray(0, 2).toString() !== "PK")
        throw new ApiError(415, "Файл не является DOCX.");
      // Bound decompressed ZIP size before parsing to reject zip bombs.
      let expanded = 0;
      for (let i = 0; i + 46 <= buffer.length; i++) {
        if (buffer.readUInt32LE(i) === 0x02014b50) {
          expanded += buffer.readUInt32LE(i + 24);
          if (expanded > 30 * 1024 * 1024)
            throw new ApiError(
              413,
              "Документ слишком большой после распаковки.",
            );
        }
      }
      text = (await mammoth.extractRawText({ buffer })).value;
    } else if (extension === "pdf") {
      if (buffer.subarray(0, 5).toString() !== "%PDF-")
        throw new ApiError(415, "Файл не является PDF.");
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try {
        const info = await parser.getInfo();
        if (info.total > 100)
          throw new ApiError(413, "Максимум 100 страниц в PDF.");
        text = (await parser.getText()).text;
      } finally {
        await parser.destroy();
      }
    } else throw new ApiError(415, "Поддерживаются только PDF, DOCX и TXT.");
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      422,
      "Документ повреждён, зашифрован или имеет неподдерживаемую кодировку.",
    );
  }
  text = text.replace(/\u0000/g, "").trim();
  if (text.length < 10)
    throw new ApiError(
      422,
      "В документе не найден текст. Для сканированного PDF нужен текстовый слой или OCR.",
    );
  if (text.length > 40000)
    throw new ApiError(
      413,
      "В документе больше 40 000 символов. Загрузите только техническое задание.",
    );
  return text;
}
