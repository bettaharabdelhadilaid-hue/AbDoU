import { jsPDF } from 'jspdf';
import { BuiltWorksheet } from './worksheetBuilder';

function renderArabicTextToPng(
  text: string,
  widthPx: number,
  heightPx: number,
  options: { fontSize?: number; bold?: boolean; color?: string; align?: 'right' | 'center' | 'left' } = {}
): string {
  const scale = 3;
  const canvas = document.createElement('canvas');
  canvas.width = widthPx * scale;
  canvas.height = heightPx * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, widthPx, heightPx);
  ctx.direction = 'rtl';
  ctx.fillStyle = options.color || '#111827';
  const weight = options.bold ? '700' : '500';
  const size = options.fontSize || 14;
  ctx.font = `${weight} ${size}px "Cairo", "Tajawal", sans-serif`;
  ctx.textBaseline = 'middle';

  if (options.align === 'center') {
    ctx.textAlign = 'center';
    ctx.fillText(text, widthPx / 2, heightPx / 2);
  } else if (options.align === 'left') {
    ctx.textAlign = 'left';
    ctx.fillText(text, 2, heightPx / 2);
  } else {
    ctx.textAlign = 'right';
    ctx.fillText(text, widthPx - 2, heightPx / 2);
  }

  return canvas.toDataURL('image/png');
}

export function exportWorksheetToPdf(worksheet: BuiltWorksheet): void {
  const isLandscape = worksheet.config.orientation === 'landscape';
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = isLandscape ? 297 : 210;
  const pageHeight = isLandscape ? 210 : 297;
  const margin = 10;
  const usableWidth = pageWidth - margin * 2;

  const drawHeader = (isKeyPage: boolean) => {
    // Top Red Header Bar
    doc.setFillColor(200, 30, 30);
    doc.rect(margin, margin, usableWidth, 10, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(
      isKeyPage ? 'SOROBAN MASTER PRO — ANSWER KEY' : 'SOROBAN MASTER PRO',
      margin + 4,
      margin + 6.6
    );

    const titlePng = renderArabicTextToPng(
      isKeyPage
        ? `${worksheet.config.title || 'ورقة عمل'} (مفتاح الإجابات)`
        : worksheet.config.title || 'ورقة عمل السوروبان',
      520,
      34,
      { fontSize: 16, bold: true, color: '#FFFFFF', align: 'right' }
    );
    if (titlePng) {
      doc.addImage(titlePng, 'PNG', pageWidth - margin - 102, margin + 1, 98, 8);
    }

    // Metadata Row
    const metaY = margin + 12;
    doc.setDrawColor(209, 213, 219);
    doc.setFillColor(249, 250, 251);
    doc.rect(margin, metaY, usableWidth, 12, 'FD');

    const metaText = `الطالب: ${worksheet.config.studentName || '................'}   |   المعلم: ${worksheet.config.teacherName || '................'}   |   المستوى: ${worksheet.config.level}   |   التاريخ: ${worksheet.config.dateStr}`;
    const metaPng = renderArabicTextToPng(metaText, 920, 38, {
      fontSize: 13,
      bold: false,
      color: '#1F2937',
      align: 'center',
    });
    if (metaPng) {
      doc.addImage(metaPng, 'PNG', margin + 2, metaY + 1, usableWidth - 4, 10);
    }
  };

  const drawGrid = (showAnswers: boolean) => {
    const startY = margin + 27;
    const availH = pageHeight - startY - margin - 6;
    const cols = worksheet.columnsCount;
    const rows = worksheet.rowsCount;
    const colW = usableWidth / cols;
    const headerH = 7;
    const rowH = (availH - headerH) / rows;

    // Column Header Labels A, B, C, D...
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    for (let c = 0; c < cols; c++) {
      const x = margin + c * colW;
      doc.setFillColor(243, 244, 246);
      doc.setDrawColor(156, 163, 175);
      doc.rect(x, startY, colW, headerH, 'FD');
      doc.setTextColor(31, 41, 55);
      doc.text(worksheet.columnHeaders[c], x + colW / 2, startY + 4.8, { align: 'center' });
    }

    // Exercise Cells
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const cell = worksheet.cells[idx];
        if (!cell) continue;

        const x = margin + c * colW;
        const y = startY + headerH + r * rowH;

        doc.setDrawColor(209, 213, 219);
        doc.rect(x, y, colW, rowH, 'S');

        // Exercise number tag top-left
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(107, 114, 128);
        doc.text(`${cell.index}`, x + 1.5, y + 3.5);

        const lines = cell.verticalLines;
        const maxChars = Math.max(
          `${cell.exercise.answer}`.length,
          ...lines.map((l) => l.length)
        );
        const answerRowH = Math.min(7, rowH * 0.22);
        const bodyH = rowH - answerRowH - 2;
        const lineStep = Math.min(4.6, bodyH / Math.max(1, lines.length));
        const fontSize =
          cols >= 10
            ? maxChars >= 7
              ? 6.5
              : maxChars >= 5
                ? 7.5
                : 9
            : maxChars >= 7
              ? 9
              : 11;

        doc.setFont('courier', 'bold');
        doc.setFontSize(fontSize);
        doc.setTextColor(17, 24, 39);

        lines.forEach((line, lIdx) => {
          const ly = y + 4.5 + lIdx * lineStep;
          doc.text(line, x + colW - 2.5, ly, { align: 'right' });
        });

        // Blank answer box at bottom of cell
        const ansY = y + rowH - answerRowH;
        doc.setDrawColor(156, 163, 175);
        doc.setFillColor(249, 250, 251);
        doc.rect(x + 1, ansY, colW - 2, answerRowH - 1, 'FD');

        if (showAnswers) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(fontSize);
          doc.setTextColor(200, 30, 30);
          doc.text(`${cell.exercise.answer}`, x + colW / 2, ansY + (answerRowH - 1) * 0.68, {
            align: 'center',
          });
        }
      }
    }

    // Footer
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text('SOROBAN MASTER PRO — A4 Printable Practice Sheet', pageWidth / 2, pageHeight - 4, {
      align: 'center',
    });
  };

  drawHeader(false);
  drawGrid(false);

  if (worksheet.config.includeAnswerKey) {
    doc.addPage('a4', isLandscape ? 'landscape' : 'portrait');
    drawHeader(true);
    drawGrid(true);
  }

  const safeFile = `soroban-worksheet-L${worksheet.config.level}-${worksheet.config.preset}.pdf`;
  doc.save(safeFile);
}
