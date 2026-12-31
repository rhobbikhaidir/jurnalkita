function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += " " + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Generate a clean, standards-compliant 1-page academic sample PDF buffer. */
export function buildSamplePdf(opts: {
  journalName: string;
  issueLabel: string;
  title: string;
  authors: string;
  keywords: string;
  abstract: string;
  bodyParagraphs: string[];
}): Buffer {
  const commands: string[] = [];
  let y = 770;

  const pushLine = (text: string, font: "F1" | "F2", size: number, leading: number, x = 56) => {
    if (y < 60) return;
    commands.push(`BT /${font} ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
    y -= leading;
  };

  pushLine(`${opts.journalName}  |  ${opts.issueLabel}`, "F1", 9, 18);
  commands.push("0.75 w 56 758 m 539 758 l S");
  y -= 10;

  for (const line of wrapText(opts.title, 62)) {
    pushLine(line, "F2", 15, 20);
  }
  y -= 6;
  for (const line of wrapText(opts.authors, 82)) {
    pushLine(line, "F1", 10, 14);
  }
  y -= 10;

  pushLine("ABSTRAK", "F2", 11, 15);
  for (const line of wrapText(opts.abstract, 84)) {
    pushLine(line, "F1", 10, 14);
  }
  y -= 4;
  for (const line of wrapText(`Kata Kunci: ${opts.keywords}`, 84)) {
    pushLine(line, "F2", 9.5, 14);
  }
  y -= 12;

  pushLine("1. PENDAHULUAN & RINGKASAN PENELITIAN", "F2", 11, 16);
  for (const para of opts.bodyParagraphs) {
    for (const line of wrapText(para, 84)) {
      pushLine(line, "F1", 10, 14);
    }
    y -= 8;
  }

  commands.push("0.5 w 56 48 m 539 48 l S");
  commands.push(
    `BT /F1 8 Tf 56 36 Td (${escapePdfText(
      "Dokumen sampel otomatis - Jurnal Ilmiah Kelas (dapat dihapus atau diganti lewat Dashboard Admin)"
    )}) Tj ET`
  );

  const streamContent = commands.join("\n");
  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamContent, "utf8")} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}
