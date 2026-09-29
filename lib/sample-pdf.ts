import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { PRESET_FONTS, getFontArrayBuffer } from './font-manager';

/**
 * Generates a clean 20-page sample PDF document:
 * Pages 1-10: Subject "ภาษาไทย" (Thai language lessons)
 * Pages 11-20: Subject "คณิตศาสตร์" (Mathematics lessons)
 */
export async function generateSamplePdf(): Promise<{ bytes: Uint8Array; name: string; pageCount: number }> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  // Load Thai Sarabun font for sample content
  let thaiFont;
  try {
    const sarabunBuffer = await getFontArrayBuffer(PRESET_FONTS[0]);
    thaiFont = await pdfDoc.embedFont(sarabunBuffer);
  } catch {
    thaiFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  }

  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const primaryBlue = rgb(0.12, 0.38, 0.78);
  const primaryEmerald = rgb(0.05, 0.6, 0.4);
  const textDark = rgb(0.15, 0.2, 0.25);
  const lightGray = rgb(0.94, 0.96, 0.98);
  const cardBorder = rgb(0.85, 0.89, 0.93);

  // 20 Pages
  for (let i = 1; i <= 20; i++) {
    const page = pdfDoc.addPage([595.28, 841.89]); // A4 in points
    const { width, height } = page.getSize();

    const isThaiSubject = i <= 10;
    const subjectTitle = isThaiSubject ? 'วิชาภาษาไทย (Thai Language)' : 'วิชาคณิตศาสตร์ (Mathematics)';
    const chapterNum = isThaiSubject ? `บทที่ ${i}` : `บทที่ ${i - 10}`;
    const lessonTheme = isThaiSubject ? primaryBlue : primaryEmerald;

    // Header demo banner area
    page.drawRectangle({
      x: 40,
      y: height - 120,
      width: width - 80,
      height: 60,
      color: lightGray,
      borderColor: cardBorder,
      borderWidth: 1,
    });

    // Subject tag
    page.drawRectangle({
      x: 50,
      y: height - 95,
      width: 140,
      height: 22,
      color: lessonTheme,
    });

    page.drawText(isThaiSubject ? 'หมวด: ภาษาไทย' : 'หมวด: คณิตศาสตร์', {
      x: 58,
      y: height - 89,
      size: 11,
      font: thaiFont,
      color: rgb(1, 1, 1),
    });

    page.drawText(`${subjectTitle} - ${chapterNum}`, {
      x: 200,
      y: height - 89,
      size: 13,
      font: thaiFont,
      color: textDark,
    });

    // Main content area placeholder
    page.drawRectangle({
      x: 40,
      y: 100,
      width: width - 80,
      height: height - 240,
      color: rgb(0.99, 0.99, 1),
      borderColor: rgb(0.9, 0.92, 0.95),
      borderWidth: 1,
    });

    // Content lines
    page.drawText(`เนื้อหาเอกสารตัวอย่าง - หน้าที่ ${i} จาก 20 หน้า`, {
      x: 60,
      y: height - 160,
      size: 16,
      font: thaiFont,
      color: textDark,
    });

    const contentDescriptions = isThaiSubject
      ? [
          '• การอ่านจับใจความสำคัญและวิเคราะห์วรรณกรรมไทย',
          '• หลักการใช้ภาษาไทย: การสะกดคำ การผันวรรณยุกต์ และคำราชาศัพท์',
          '• ตัวอย่างแบบฝึกหัดท้ายบทเพื่อเตรียมความพร้อมสำหรับการสอบ',
          '• ข้อควรระวังในการเขียนและการสื่อสารในชีวิตประจำวัน',
        ]
      : [
          '• บทเรียนพีชคณิตพื้นฐานและสมการเชิงเส้นตัวแปรเดียว',
          '• สูตรและทฤษฎีบทเรขาคณิต การหาพื้นที่และปริมาตรทรงตัน',
          '• สถิติเบื้องต้น: ค่าเฉลี่ย มัธยฐาน และฐานนิยม',
          '• โจทย์ประยุกต์และแบบฝึกหัดทดสอบความเข้าใจ',
        ];

    let lineY = height - 200;
    for (const line of contentDescriptions) {
      page.drawText(line, {
        x: 60,
        y: lineY,
        size: 12,
        font: thaiFont,
        color: rgb(0.3, 0.35, 0.4),
      });
      lineY -= 28;
    }

    // Watermark illustration
    page.drawText(`SAMPLE PDF • PAGE ${i}`, {
      x: width / 2 - 90,
      y: height / 2 - 30,
      size: 20,
      font: helveticaBold,
      color: rgb(0.9, 0.92, 0.95),
    });
  }

  const pdfBytes = await pdfDoc.save();
  return {
    bytes: pdfBytes,
    name: 'เอกสารตัวอย่าง_20หน้า_ภาษาไทย_คณิตศาสตร์.pdf',
    pageCount: 20,
  };
}
