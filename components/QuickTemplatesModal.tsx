'use client';

import React from 'react';
import { Card, CardContent } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { PageRangeRule, PositionSettings, GlobalStyleSettings } from '@/lib/types';
import { BookOpen, FileCheck2, Sparkles, GraduationCap, Building2, X } from 'lucide-react';

interface QuickTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalPages: number;
  onApplyTemplate: (rules: PageRangeRule[], positions?: Partial<PositionSettings>, styles?: Partial<GlobalStyleSettings>) => void;
}

export const QuickTemplatesModal: React.FC<QuickTemplatesModalProps> = ({
  isOpen,
  onClose,
  totalPages,
  onApplyTemplate,
}) => {
  if (!isOpen) return null;

  const total = Math.max(totalPages, 20);

  const templates = [
    {
      id: 'thai-math-curriculum',
      title: 'เอกสารประกอบการเรียน (ภาษาไทย 1-10, คณิตศาสตร์ 11-20)',
      description: 'ตรงตามตัวอย่าง: Footer ซ้าย "เอกสารประกอบการเรียน" | กลาง "หน้า {page}" | ขวา "รายวิชาภาษาไทย" / "รายวิชาคณิตศาสตร์"',
      icon: GraduationCap,
      badge: 'แนะนำตามโจทย์',
      badgeClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      rules: [
        {
          id: 'rule-thai-1',
          title: 'วิชาภาษาไทย (หน้า 1-10)',
          enabled: true,
          startPage: 1,
          endPage: 10,
          pageNumberingMode: 'continuous' as const,
          customStartNumber: 1,
          numberFormat: 'arabic' as const,
          headerLeft: 'กลุ่มสาระการเรียนรู้ภาษาไทย',
          headerCenter: '',
          headerRight: 'เอกสารชุดที่ ๑',
          footerLeft: 'เอกสารประกอบการเรียน',
          footerCenter: 'หน้า {page}',
          footerRight: 'รายวิชาภาษาไทย',
        },
        {
          id: 'rule-math-2',
          title: 'วิชาคณิตศาสตร์ (หน้า 11-20)',
          enabled: true,
          startPage: 11,
          endPage: total,
          pageNumberingMode: 'continuous' as const,
          customStartNumber: 1,
          numberFormat: 'arabic' as const,
          headerLeft: 'กลุ่มสาระการเรียนรู้คณิตศาสตร์',
          headerCenter: '',
          headerRight: 'เอกสารชุดที่ ๒',
          footerLeft: 'เอกสารประกอบการเรียน',
          footerCenter: 'หน้า {page}',
          footerRight: 'รายวิชาคณิตศาสตร์',
        },
      ],
      styles: {
        fontSize: 12,
        skipFirstPage: false,
      },
    },
    {
      id: 'thesis-report',
      title: 'วิทยานิพนธ์ / รายงานวิชาการ (บทนำ ก,ข,ค และ เนื้อหา 1,2,3)',
      description: 'ส่วนต้นใช้ตัวอักษรไทย (ก, ข, ค) และส่วนเนื้อหาเริ่มนับ 1 ใหม่อัตโนมัติ',
      icon: BookOpen,
      badge: 'วิทยานิพนธ์',
      badgeClass: 'bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border-purple-200 dark:border-purple-800',
      rules: [
        {
          id: 'rule-thesis-intro',
          title: 'บทนำ / สารบัญ (หน้า 1-3)',
          enabled: true,
          startPage: 1,
          endPage: 3,
          pageNumberingMode: 'restart' as const,
          customStartNumber: 1,
          numberFormat: 'letter' as const,
          headerLeft: '',
          headerCenter: '',
          headerRight: '{page}',
          footerLeft: 'รายงานการศึกษาค้นคว้าอิสระ',
          footerCenter: '',
          footerRight: '',
        },
        {
          id: 'rule-thesis-body',
          title: 'เนื้อหาหลัก (เริ่มนับหน้า 1)',
          enabled: true,
          startPage: 4,
          endPage: total,
          pageNumberingMode: 'restart' as const,
          customStartNumber: 1,
          numberFormat: 'arabic' as const,
          headerLeft: '',
          headerCenter: '',
          headerRight: '{page}',
          footerLeft: 'ภาควิชา / คณะ',
          footerCenter: '',
          footerRight: '{title}',
        },
      ],
      styles: {
        fontSize: 12,
        skipFirstPage: false,
      },
    },
    {
      id: 'official-thai-doc',
      title: 'เอกสารราชการไทย (เลขไทย ๑, ๒, ๓ พร้อมข้ามหน้าปก)',
      description: 'ใช้รูปแบบเลขไทย ๑, ๒, ๓ มุมบนขวา หรือกึ่งกลาง พร้อมข้ามหน้าแรก',
      icon: Building2,
      badge: 'ราชการไทย',
      badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      rules: [
        {
          id: 'rule-official-1',
          title: 'เนื้อหาเอกสารราชการ',
          enabled: true,
          startPage: 1,
          endPage: total,
          pageNumberingMode: 'continuous' as const,
          customStartNumber: 1,
          numberFormat: 'thai' as const,
          headerLeft: '',
          headerCenter: '',
          headerRight: '- {page} -',
          footerLeft: 'เอกสารลับราชการ',
          footerCenter: '',
          footerRight: '',
        },
      ],
      styles: {
        fontSize: 14,
        skipFirstPage: true,
      },
    },
    {
      id: 'standard-3-slots',
      title: 'หัว/ท้ายกระดาษ 3 คอลัมน์มาตรฐาน',
      description: 'หัวกระดาษ: ชื่อเอกสาร | วันที่ | หน้า {page}/{total} • ท้ายกระดาษ: ผู้จัดทำ | ลิขสิทธิ์',
      icon: FileCheck2,
      badge: 'สากล',
      badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      rules: [
        {
          id: 'rule-std-1',
          title: 'เอกสารทั้งหมด',
          enabled: true,
          startPage: 1,
          endPage: total,
          pageNumberingMode: 'continuous' as const,
          customStartNumber: 1,
          numberFormat: 'arabic' as const,
          headerLeft: 'โครงการพัฒนาการเรียนการสอน',
          headerCenter: '',
          headerRight: 'หน้า {page} จาก {total}',
          footerLeft: 'สงวนลิขสิทธิ์ © 2026',
          footerCenter: '- {page} -',
          footerRight: 'ฉบับสมบูรณ์',
        },
      ],
      styles: {
        fontSize: 11,
        skipFirstPage: false,
      },
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600" />
            <span className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
              เลือกเทมเพลตสำเร็จรูป (Quick Templates)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {templates.map((tmpl) => {
            const IconComp = tmpl.icon;
            return (
              <div
                key={tmpl.id}
                onClick={() => {
                  onApplyTemplate(tmpl.rules, {}, tmpl.styles);
                  onClose();
                }}
                className="border border-zinc-200 dark:border-zinc-800 hover:border-blue-500/60 bg-zinc-50/50 dark:bg-zinc-800/40 hover:bg-blue-50/20 dark:hover:bg-blue-950/20 transition-all text-left rounded-2xl cursor-pointer p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 mt-0.5 border border-blue-200/50 dark:border-blue-800/50">
                    <IconComp className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-zinc-100">
                        {tmpl.title}
                      </h4>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${tmpl.badgeClass}`}>
                        {tmpl.badge}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                      {tmpl.description}
                    </p>
                  </div>
                </div>

                <HeroButton
                  size="sm"
                  variant="flat"
                  className="text-xs font-semibold rounded-xl self-end sm:self-auto flex-shrink-0"
                >
                  ใช้เทมเพลตนี้
                </HeroButton>
              </div>
            );
          })}
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-right">
          <HeroButton size="sm" variant="outline" onClick={onClose} className="rounded-xl text-xs">
            ปิด
          </HeroButton>
        </div>
      </div>
    </div>
  );
};
