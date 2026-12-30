import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import type { Table } from "./table";

// The font is in the file, because Khmer letters must be put together the right way, and not every phone has a Khmer font.
// The real backend prints a web page instead (SRS 10.4).
const font = (name: string) => fileURLToPath(new URL(`./fonts/NotoSansKhmer-${name}.ttf`, import.meta.url));
const REGULAR = font("Regular");
const BOLD = font("Bold");

const MARGIN = 40;
const SIZE = 10;
/** Between the text of a cell and its edges. */
const PAD = { x: 6, y: 4 };
const HEADER = "#e9ecef";
const LINE = "#c9ced3";

const khmer = new Intl.Segmenter("km", { granularity: "word" });

export function toPdf({ title, facts, columns, rows, total }: Table): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: MARGIN, bufferPages: true, info: { Title: title } });
  const done = new Promise<Buffer>((resolve, reject) => {
    const parts: Buffer[] = [];
    doc.on("data", (part: Buffer) => parts.push(part));
    doc.on("end", () => resolve(Buffer.concat(parts)));
    doc.on("error", reject);
  });

  const right = doc.page.width - MARGIN;
  // The page number stands below this.
  const bottom = doc.page.height - MARGIN - 20;
  const all = columns.reduce((sum, { width }) => sum + width, 0);
  const widths = columns.map(({ width }) => (width / all) * (right - MARGIN));

  /** Khmer has no spaces between words. A long text gets places where a line may end, which nobody sees. */
  const breakable = (text: string, width: number) =>
    text
      .split(" ")
      .map((word) => (doc.widthOfString(word) > width ? [...khmer.segment(word)].map(({ segment }) => segment).join("\u200b") : word))
      .join(" ");

  let y = MARGIN;
  /** One row can need more lines. They stay together on one page. */
  function writeRow(values: (string | number)[], isBold = false, fill?: string) {
    doc.font(isBold ? BOLD : REGULAR).fontSize(SIZE);
    const cells = values.map((value, index) => {
      const width = widths[index] - 2 * PAD.x;
      const text = typeof value === "number" ? value.toLocaleString("en-US") : breakable(value, width);
      return { text, width, align: columns[index].isNumber ? ("right" as const) : ("left" as const) };
    });
    const height = Math.max(...cells.map(({ text, width }) => doc.heightOfString(text || " ", { width }))) + 2 * PAD.y;
    if (y + height > bottom) {
      doc.addPage();
      y = MARGIN;
      writeTitles();
      doc.font(isBold ? BOLD : REGULAR);
    }
    if (fill) doc.rect(MARGIN, y, right - MARGIN, height).fill(fill).fillColor("black");
    let x = MARGIN;
    cells.forEach(({ text, width, align }, index) => {
      doc.text(text, x + PAD.x, y + PAD.y, { width, align });
      x += widths[index];
    });
    y += height;
    doc.moveTo(MARGIN, y).lineTo(right, y).lineWidth(0.5).stroke(LINE);
  }
  const writeTitles = () => writeRow(columns.map((column) => column.title), true, HEADER);

  doc.font(BOLD).fontSize(18).text(title, MARGIN, y);
  doc.moveDown(0.3).font(REGULAR).fontSize(SIZE);
  for (const fact of facts) doc.text(breakable(fact, right - MARGIN), { lineGap: 2 });
  y = doc.y + 12;
  writeTitles();
  for (const row of rows) writeRow(row);
  writeRow(total, true, HEADER);

  const { count } = doc.bufferedPageRange();
  for (let index = 0; index < count; index++) {
    doc.switchToPage(index);
    // Below the margin a text would start a new page.
    doc.page.margins.bottom = 0;
    doc.font(REGULAR).fontSize(9).text(`ទំព័រ ${index + 1} / ${count}`, MARGIN, bottom + 8, { width: right - MARGIN, align: "center" });
  }
  doc.end();
  return done;
}
