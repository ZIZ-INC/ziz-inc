import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  TextRun,
  AlignmentType,
  WidthType,
  HeadingLevel,
} from "docx";
import { company, money, type Proposal } from "../proposal";

export async function exportDocx(proposal: Proposal) {
  const paragraph = (text: string, bold = false) =>
    new Paragraph({
      children: [new TextRun({ text, bold, size: 22, font: "Arial" })],
      spacing: { after: 160 },
    });
  const row = (cells: string[], bold = false) =>
    new TableRow({
      children: cells.map(
        (text) => new TableCell({ children: [paragraph(text, bold)] }),
      ),
    });
  const doc = new Document({
    creator: "ZIZ INC.",
    title: `Коммерческое предложение — ${proposal.title}`,
    sections: [
      {
        children: [
          paragraph(company.name, true),
          paragraph(company.details),
          paragraph(company.contact),
          paragraph(`Исх. № ${proposal.id.slice(0, 8).toUpperCase()}`),
          paragraph(
            `Дата ${new Date(proposal.date).toLocaleDateString("ru-RU")} г.`,
          ),
          new Paragraph({
            text: "Коммерческое предложение",
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
          }),
          paragraph(company.introduction),
          paragraph(`Проект: ${proposal.title}`, true),
          paragraph("Список оказываемых услуг:", true),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              row(["№", "Наименование"], true),
              row([
                "1",
                `Общие требования\n1.1 Платформа\n${proposal.platform}`,
              ]),
              row([
                "2",
                `Функциональные требования\n${proposal.requirements.map((r, i) => `2.${i + 1}. ${r}`).join("\n")}`,
              ]),
            ],
          }),
          paragraph("2. План-график работ и стоимость:", true),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              row(
                [
                  "№",
                  "Этап",
                  "Содержание работ",
                  "Срок (р. д.)",
                  "Стоимость, тг",
                ],
                true,
              ),
              ...proposal.stages.map((s, i) =>
                row([
                  String(i + 1),
                  s.name,
                  s.description,
                  String(s.days),
                  money(s.cost),
                ]),
              ),
              row(
                ["", "Итого", "", String(proposal.days), money(proposal.total)],
                true,
              ),
            ],
          }),
          paragraph(company.terms),
          paragraph(company.note),
          ...proposal.assumptions.map((a) => paragraph(a)),
          ...(proposal.mode === "demo"
            ? [
                paragraph(
                  "ДЕМОНСТРАЦИОННЫЙ ДОКУМЕНТ. Не является офертой.",
                  true,
                ),
              ]
            : [
                paragraph(
                  "Предварительная оценка. Требует согласования с ZIZ INC.",
                ),
              ]),
          paragraph(company.director),
          paragraph(
            "Подпись __________________                               м.п.",
          ),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
