import type { AppMode } from "@/lib/types";
import { PageHeader } from "../page/PageHeader";
import styles from "../page/page.module.css";
import { FunctionPageContent } from "./FunctionPageContent";

const tools: {
  mode: AppMode;
  title: string;
  description: string;
  introduction: string;
  benefits: string[];
}[] = [
  {
    mode: "numbering",
    title: "ใส่เลขหน้า PDF",
    description: "เพิ่มเลขหน้า หัวกระดาษ และท้ายกระดาษให้เอกสารของคุณ",
    introduction: "จัดรูปแบบเลขหน้าและข้อความประกอบให้เหมาะกับเอกสารแต่ละชุด",
    benefits: ["เลือกตำแหน่งและรูปแบบเลขหน้า", "กำหนดช่วงหน้าที่ต้องการ", "ปรับหัวกระดาษและท้ายกระดาษ"],
  },
  {
    mode: "merge",
    title: "รวมไฟล์ PDF",
    description: "รวมไฟล์ PDF เป็นเอกสารเดียว พร้อมจัดลำดับตามต้องการ",
    introduction: "วางไฟล์ตามลำดับที่ต้องการ แล้วรวมเป็นเอกสารชุดเดียว",
    benefits: ["รวมไฟล์ได้หลายรายการ", "จัดลำดับเอกสารก่อนรวม", "ตรวจสอบรายการไฟล์ก่อนส่งออก"],
  },
  {
    mode: "split",
    title: "แยกไฟล์ PDF",
    description: "แยกหน้า หรือเลือกช่วงหน้าที่ต้องการออกจากเอกสาร PDF",
    introduction: "เลือกหน้าและช่วงหน้าที่ต้องการ แล้วเตรียมแยกเป็นเอกสารใหม่",
    benefits: ["เลือกหน้าเดี่ยวหรือช่วงหน้า", "แยกเอกสารได้หลายส่วน", "ตรวจสอบหน้าเอกสารก่อนส่งออก"],
  },
  {
    mode: "compress",
    title: "บีบอัด PDF",
    description: "ลดขนาดไฟล์ PDF เพื่อจัดเก็บและแชร์ได้สะดวกขึ้น",
    introduction: "เตรียมเลือกคุณภาพและระดับการบีบอัดที่เหมาะกับเอกสาร",
    benefits: ["เลือกระดับการบีบอัด", "คงเนื้อหาเอกสารให้อ่านง่าย", "ตรวจสอบขนาดไฟล์ก่อนส่งออก"],
  },
  {
    mode: "watermark",
    title: "ใส่ลายน้ำ PDF",
    description: "เพิ่มข้อความลายน้ำลงบนหน้าเอกสาร PDF",
    introduction: "กำหนดข้อความ รูปแบบ และตำแหน่งของลายน้ำก่อนนำไปใช้",
    benefits: ["ปรับข้อความและรูปแบบลายน้ำ", "เลือกหน้าที่ต้องการใส่ลายน้ำ", "ดูตำแหน่งบนตัวอย่างเอกสาร"],
  },
  {
    mode: "pdf2jpg",
    title: "แปลง PDF เป็น JPG",
    description: "แปลงหน้าในเอกสาร PDF เป็นรูปภาพ JPG",
    introduction: "เตรียมเลือกหน้าที่ต้องการแปลงและรูปแบบไฟล์ภาพ",
    benefits: ["แปลงทุกหน้าหรือเลือกบางหน้า", "จัดเก็บภาพแยกตามหน้าเอกสาร", "ตรวจสอบภาพก่อนดาวน์โหลด"],
  },
];

function isAppMode(mode: string | undefined): mode is AppMode {
  return tools.some((tool) => tool.mode === mode);
}

export const metadata = {
  title: "หน้าทำงาน | PDF Studio",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const requestedMode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const selectedMode = isAppMode(requestedMode) ? requestedMode : "numbering";
  const tool = tools.find(({ mode }) => mode === selectedMode)!;
  return (
    <div className={`${styles.site} min-h-screen`}>
      <PageHeader />

      <main className={`${styles.page} ${styles.functionPage}`}>
        <FunctionPageContent
          tool={{
            mode: tool.mode,
            title: tool.title,
            description: tool.description,
            introduction: tool.introduction,
            benefits: tool.benefits,
          }}
          otherTools={tools
            .filter(({ mode }) => mode !== selectedMode)
            .map(({ mode, title }) => ({ mode, title }))}
        />
      </main>
    </div>
  );
}
