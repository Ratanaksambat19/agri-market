import { crc32 } from "node:zlib";
import type { Table } from "./table";

// An .xlsx file is a zip of small XML files. The texts are in sharedStrings.xml and not in the cells,
// because older versions of Numbers on the iPhone do not read texts inside the cells well.

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELATIONS = "http://schemas.openxmlformats.org/package/2006/relationships";
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TYPES = "application/vnd.openxmlformats-officedocument.spreadsheetml";
const PACKAGE = "application/vnd.openxmlformats-package";

// Every Windows has it, with Khmer and Latin letters. Other systems use their own Khmer font.
const FONT = "Leelawadee UI";

/** The places in <cellXfs> below. */
const STYLE = { text: 0, bold: 1, title: 2, number: 3, boldNumber: 4 };

const FIXED = {
  "[Content_Types].xml": `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="${PACKAGE}.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPES}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPES}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPES}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${TYPES}.sharedStrings+xml"/></Types>`,
  "_rels/.rels": `<Relationships xmlns="${RELATIONS}"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${RELATIONS}"><Relationship Id="rId1" Type="${OFFICE}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OFFICE}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${OFFICE}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
  // Number format 3 is #,##0.
  "xl/styles.xml": `<styleSheet xmlns="${MAIN}"><fonts count="3"><font><sz val="11"/><name val="${FONT}"/></font><font><b/><sz val="11"/><name val="${FONT}"/></font><font><b/><sz val="16"/><name val="${FONT}"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
};

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

/** XML cannot hold control characters at all, so they become a space. */
const escape = (value: string) => value.replace(/\p{Cc}/gu, " ").replace(/[&<>"]/g, (character) => ENTITIES[character]);

export function toXlsx({ title, facts, columns, rows, total }: Table, sheetName: string): Buffer {
  const texts: string[] = [];
  const places = new Map<string, number>();
  let count = 0;

  const cell = (value: string | number, column: number, row: number, isBold: boolean, style?: number) => {
    const place = `r="${String.fromCharCode(65 + column)}${row}"`;
    if (typeof value === "number") return `<c ${place} s="${isBold ? STYLE.boldNumber : STYLE.number}"><v>${value}</v></c>`;
    if (value === "") return "";
    count++;
    if (!places.has(value)) places.set(value, texts.push(value) - 1);
    return `<c ${place} s="${style ?? (isBold ? STYLE.bold : STYLE.text)}" t="s"><v>${places.get(value)}</v></c>`;
  };
  const all: { values: (string | number)[]; isBold?: boolean; style?: number }[] = [
    { values: [title], style: STYLE.title },
    ...facts.map((fact) => ({ values: [fact] })),
    { values: [] },
    { values: columns.map((column) => column.title), isBold: true },
    ...rows.map((values) => ({ values })),
    { values: total, isBold: true },
  ];
  const data = all.map(
    ({ values, isBold = false, style }, index) =>
      `<row r="${index + 1}">${values.map((value, column) => cell(value, column, index + 1, isBold, style)).join("")}</row>`,
  );
  const widths = columns.map((column, index) => {
    const longest = Math.max(...[column.title, ...rows.map((row) => row[index]), total[index]].map((value) => String(value).length));
    return `<col min="${index + 1}" max="${index + 1}" width="${Math.min(longest + 4, 90)}" customWidth="1"/>`;
  });

  const files = {
    ...FIXED,
    "xl/workbook.xml": `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets><sheet name="${escape(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/worksheets/sheet1.xml": `<worksheet xmlns="${MAIN}"><cols>${widths.join("")}</cols><sheetData>${data.join("")}</sheetData></worksheet>`,
    "xl/sharedStrings.xml": `<sst xmlns="${MAIN}" count="${count}" uniqueCount="${texts.length}">${texts.map((value) => `<si><t xml:space="preserve">${escape(value)}</t></si>`).join("")}</sst>`,
  };
  return zip(Object.entries(files).map(([name, xml]) => [name, Buffer.from(HEAD + xml)]));
}

/** A zip without compression. */
function zip(files: [name: string, body: Buffer][]): Buffer {
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [name, body] of files) {
    const path = Buffer.from(name);
    // What the file header and the directory have in common, from "version needed" to "extra field length".
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    // 1 January 1980, the first date a zip can hold. The method, 0, means that nothing is compressed.
    common.writeUInt16LE(0x21, 8);
    common.writeUInt32LE(crc32(body), 10);
    common.writeUInt32LE(body.length, 14);
    common.writeUInt32LE(body.length, 18);
    common.writeUInt16LE(path.length, 22);

    const local = [Buffer.from("PK\x03\x04"), common, path, body];
    const end = Buffer.alloc(14);
    end.writeUInt32LE(offset, 10);
    directory.push(Buffer.from("PK\x01\x02\x14\x00"), common, end, path);
    parts.push(...local);
    offset += Buffer.concat(local).length;
  }
  const list = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, list, end]);
}
