import type { Table } from "./table";

// A PDF with the fonts that every reader has. They have no Khmer, and Khmer would also need its letters shaped,
// so this file is in English. The real backend prints a web page instead (SRS 10.4).

// A4, in points.
const PAGE = { width: 595, height: 842 };
const MARGIN = 40;
const SIZE = 9;
const LINE = 13;
/** Every letter of Courier has this width, so columns are made with spaces. */
const LETTER = SIZE * 0.6;
const BOTTOM = MARGIN + 2 * LINE;

/** True when these fonts have every letter of the text. */
export const canPrint = (text: string) => /^[\x20-\x7e\xa0-\xff]*$/.test(text);

const quote = (text: string) =>
  `(${[...text].map((letter) => (canPrint(letter) ? letter : "?")).join("").replace(/[\\()]/g, "\\$&")})`;

/** Breaks a text at its spaces, and a word that is too long anywhere. */
function wrap(text: string, width: number): string[] {
  const lines = [""];
  for (const word of text.split(" ").flatMap((one) => one.match(new RegExp(`.{1,${width}}`, "gu")) ?? [])) {
    const last = lines[lines.length - 1];
    if (last === "") lines[lines.length - 1] = word;
    else if (last.length + 1 + word.length <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

export function toPdf({ title, facts, columns, rows, total }: Table): Buffer {
  const pages: string[][] = [];
  let y = 0;
  const write = (text: string, font: "F1" | "F2", size = SIZE) => {
    y -= size === SIZE ? LINE : 2 * LINE;
    pages[pages.length - 1].push(`BT /${font} ${size} Tf ${MARGIN} ${y} Td ${quote(text)} Tj ET`);
  };
  const line = () => pages[pages.length - 1].push(`0.5 w ${MARGIN} ${y - 4} m ${PAGE.width - MARGIN} ${y - 4} l S`);
  const newPage = () => {
    pages.push([]);
    y = PAGE.height - MARGIN;
  };

  /** One row can need more lines. They stay together on one page. */
  const writeRow = (values: (string | number)[], font: "F1" | "F2") => {
    const cells = columns.map(({ width }, index) => {
      const value = values[index];
      return wrap(typeof value === "number" ? value.toLocaleString("en-US") : value, width);
    });
    const height = Math.max(...cells.map(({ length }) => length));
    if (y - height * LINE < BOTTOM) {
      newPage();
      writeTitles();
    }
    for (let index = 0; index < height; index++) {
      const texts = columns.map(({ width, isNumber }, column) => {
        const text = cells[column][index] ?? "";
        return isNumber ? text.padStart(width) : text.padEnd(width);
      });
      write(texts.join(" ").trimEnd(), font);
    }
  };
  const writeTitles = () => {
    writeRow(columns.map((column) => column.title), "F2");
    line();
    y -= 4;
  };

  newPage();
  write(title, "F2", 16);
  for (const fact of facts) for (const text of wrap(fact, Math.floor((PAGE.width - 2 * MARGIN) / LETTER))) write(text, "F1");
  y -= LINE;
  writeTitles();
  for (const row of rows) writeRow(row, "F1");
  line();
  y -= 4;
  writeRow(total, "F2");

  pages.forEach((page, index) =>
    page.push(`BT /F1 ${SIZE} Tf ${MARGIN} ${MARGIN} Td ${quote(`Page ${index + 1} of ${pages.length}`)} Tj ET`),
  );
  return build(title, pages.map((page) => page.join("\n")));
}

/** Objects 1 to 5 are the same in every file. Then each page has two: the page, and what is on it. */
function build(title: string, pages: string[]): Buffer {
  const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${6 + 2 * index} 0 R`).join(" ")}] >>`,
    font("Courier"),
    font("Courier-Bold"),
    `<< /Title ${quote(title)} >>`,
    ...pages.flatMap((content, index) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + 2 * index} 0 R >>`,
      // Each letter is one byte, so the length is the number of letters.
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ]),
  ];

  // The second line has letters above 127, so programs that copy the file see that it is not plain text.
  let file = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`);
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries.join("")}`;
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(file, "latin1");
}
