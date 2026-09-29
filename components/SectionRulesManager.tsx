'use client';

import React, { useState } from 'react';
import { Card, CardContent } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { PageRangeRule, NumberFormatType, NumberingMode } from '@/lib/types';
import {
  Layers,
  Plus,
  Trash2,
  Copy,
  ChevronDown,
  ChevronUp,
  Tag,
  Hash,
} from 'lucide-react';

interface SectionRulesManagerProps {
  rules: PageRangeRule[];
  onChangeRules: (rules: PageRangeRule[]) => void;
  totalPages: number;
  activeRuleId: string | null;
  onSelectRule: (ruleId: string) => void;
}

export const SectionRulesManager: React.FC<SectionRulesManagerProps> = ({
  rules,
  onChangeRules,
  totalPages,
  activeRuleId,
  onSelectRule,
}) => {
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(rules[0]?.id || null);

  const handleAddRule = () => {
    let nextStart = 1;
    if (rules.length > 0) {
      const maxEnd = Math.max(...rules.map((r) => r.endPage));
      nextStart = maxEnd + 1;
    }
    const nextEnd = Math.min(nextStart + 9, Math.max(totalPages, nextStart + 9));

    const newRule: PageRangeRule = {
      id: `rule-${Date.now()}`,
      title: `ช่วงที่ ${rules.length + 1}`,
      enabled: true,
      startPage: nextStart,
      endPage: nextEnd,
      pageNumberingMode: 'continuous',
      customStartNumber: 1,
      numberFormat: 'arabic',
      headerLeft: '',
      headerCenter: '',
      headerRight: '',
      footerLeft: 'เอกสารประกอบการเรียน',
      footerCenter: 'หน้า {page}',
      footerRight: `ส่วนที่ ${rules.length + 1}`,
    };

    const updated = [...rules, newRule];
    onChangeRules(updated);
    setExpandedRuleId(newRule.id);
    onSelectRule(newRule.id);
  };

  const handleDuplicateRule = (rule: PageRangeRule, index: number) => {
    const nextStart = rule.endPage + 1;
    const count = rule.endPage - rule.startPage;
    const duplicated: PageRangeRule = {
      ...rule,
      id: `rule-${Date.now()}`,
      title: `${rule.title} (สำเนา)`,
      startPage: nextStart,
      endPage: nextStart + count,
    };
    const nextRules = [...rules];
    nextRules.splice(index + 1, 0, duplicated);
    onChangeRules(nextRules);
    setExpandedRuleId(duplicated.id);
    onSelectRule(duplicated.id);
  };

  const handleDeleteRule = (id: string) => {
    if (rules.length <= 1) {
      alert('ต้องมีกฎกำหนดหน้าอย่างน้อย 1 รายการ');
      return;
    }
    const updated = rules.filter((r) => r.id !== id);
    onChangeRules(updated);
    if (expandedRuleId === id) {
      setExpandedRuleId(updated[0]?.id || null);
    }
  };

  const updateRuleField = <K extends keyof PageRangeRule>(
    id: string,
    field: K,
    value: PageRangeRule[K]
  ) => {
    onChangeRules(
      rules.map((r) => {
        if (r.id === id) {
          return { ...r, [field]: value };
        }
        return r;
      })
    );
  };

  const insertToken = (ruleId: string, field: keyof PageRangeRule, token: string) => {
    const rule = rules.find((r) => r.id === ruleId);
    if (!rule) return;
    const currentVal = (rule[field] as string) || '';
    const newVal = currentVal ? `${currentVal} ${token}` : token;
    updateRuleField(ruleId, field, newVal as never);
  };

  return (
    <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden">
      <CardContent className="p-4 sm:p-5 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
                กำหนดช่วงหน้า & ข้อความ (Sections)
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                แยกวิชาและข้อความตามช่วง เช่น หน้า 1-10 ภาษาไทย, หน้า 11-20 คณิตศาสตร์
              </p>
            </div>
          </div>

          <HeroButton
            size="sm"
            variant="primary"
            onClick={handleAddRule}
            startContent={<Plus className="w-4 h-4" />}
          >
            <span>เพิ่มช่วงหน้า</span>
          </HeroButton>
        </div>

        {/* Rules Accordion List */}
        <div className="space-y-3">
          {rules.map((rule, index) => {
            const isExpanded = expandedRuleId === rule.id;
            const isActive = activeRuleId === rule.id;

            return (
              <div
                key={rule.id}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  isActive
                    ? 'border-blue-500 bg-blue-50/20 dark:bg-blue-950/30 shadow-sm ring-1 ring-blue-500/20'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/30'
                }`}
              >
                {/* Summary Header */}
                <div
                  className="p-3.5 flex items-center justify-between cursor-pointer select-none"
                  onClick={() => {
                    setExpandedRuleId(isExpanded ? null : rule.id);
                    onSelectRule(rule.id);
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center justify-center w-7 h-7 rounded-xl bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 font-bold text-xs">
                      {index + 1}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 truncate">
                          {rule.title || `ช่วงที่ ${index + 1}`}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                          หน้า {rule.startPage} - {rule.endPage}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                        Footer: [{rule.footerLeft || '-'} | {rule.footerCenter || '-'} | {rule.footerRight || '-'}]
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      title="คัดลอกช่วงนี้"
                      onClick={() => handleDuplicateRule(rule, index)}
                      className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/50 dark:hover:bg-zinc-700"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      title="ลบช่วงนี้"
                      onClick={() => handleDeleteRule(rule.id)}
                      className="p-1.5 rounded-xl text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExpandedRuleId(isExpanded ? null : rule.id);
                        onSelectRule(rule.id);
                      }}
                      className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Collapsible Content */}
                {isExpanded && (
                  <div className="p-4 border-t border-zinc-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4">
                    {/* Range inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                          ชื่อช่วง / หัวข้อ
                        </label>
                        <input
                          type="text"
                          value={rule.title}
                          onChange={(e) => updateRuleField(rule.id, 'title', e.target.value)}
                          className="w-full px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                          เริ่มจากหน้า
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={rule.startPage}
                          onChange={(e) =>
                            updateRuleField(rule.id, 'startPage', Math.max(1, parseInt(e.target.value) || 1))
                          }
                          className="w-full px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                          ถึงหน้า
                        </label>
                        <input
                          type="number"
                          min={rule.startPage}
                          value={rule.endPage}
                          onChange={(e) =>
                            updateRuleField(
                              rule.id,
                              'endPage',
                              Math.max(rule.startPage, parseInt(e.target.value) || rule.startPage)
                            )
                          }
                          className="w-full px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    {/* Numbering logic */}
                    <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        <Hash className="w-3.5 h-3.5 text-blue-500" />
                        <span>การรันหมายเลขหน้า</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">โหมดการนับเลข</label>
                          <select
                            value={rule.pageNumberingMode}
                            onChange={(e) =>
                              updateRuleField(rule.id, 'pageNumberingMode', e.target.value as NumberingMode)
                            }
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                          >
                            <option value="continuous">นับต่อเนื่องต่อจากหน้าก่อนหน้า</option>
                            <option value="restart">เริ่มนับ 1 ใหม่เฉพาะช่วงนี้</option>
                            <option value="custom_start">กำหนดเลขเริ่มต้นเอง</option>
                            <option value="none">ไม่แสดงเลขหน้า (None)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">รูปแบบตัวเลข</label>
                          <select
                            value={rule.numberFormat}
                            onChange={(e) =>
                              updateRuleField(rule.id, 'numberFormat', e.target.value as NumberFormatType)
                            }
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                          >
                            <option value="arabic">เลขอารบิก (1, 2, 3)</option>
                            <option value="thai">เลขไทย (๑, ๒, ๓)</option>
                            <option value="roman_lower">โรมันตัวพิมพ์เล็ก (i, ii, iii)</option>
                            <option value="roman_upper">โรมันตัวพิมพ์ใหญ่ (I, II, III)</option>
                            <option value="letter">ตัวอักษร (A, B, C)</option>
                          </select>
                        </div>
                      </div>

                      {rule.pageNumberingMode === 'custom_start' && (
                        <div>
                          <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">เริ่มนับจากเลข</label>
                          <input
                            type="number"
                            value={rule.customStartNumber}
                            onChange={(e) =>
                              updateRuleField(rule.id, 'customStartNumber', parseInt(e.target.value) || 1)
                            }
                            className="w-32 px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                      )}
                    </div>

                    {/* Quick Token Pills */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                        <Tag className="w-3 h-3 text-indigo-500" /> ตัวแปร:
                      </span>
                      <button
                        type="button"
                        onClick={() => insertToken(rule.id, 'footerCenter', '{page}')}
                        className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-mono text-[11px] font-semibold border border-blue-200 dark:border-blue-800 hover:bg-blue-100 cursor-pointer"
                      >
                        {'{page}'}
                      </button>
                      <button
                        type="button"
                        onClick={() => insertToken(rule.id, 'footerCenter', '{total}')}
                        className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 font-mono text-[11px] font-semibold border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 cursor-pointer"
                      >
                        {'{total}'}
                      </button>
                      <button
                        type="button"
                        onClick={() => insertToken(rule.id, 'footerCenter', '{thai_page}')}
                        className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-mono text-[11px] font-semibold border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        {'{thai_page}'}
                      </button>
                    </div>

                    {/* Header 3 Slots */}
                    <div className="p-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/40 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        <span>ข้อความหัวกระดาษ (Header - บน)</span>
                        <span className="text-[10px] text-zinc-400">ซ้าย | กลาง | ขวา</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="Header ซ้าย"
                          value={rule.headerLeft}
                          onChange={(e) => updateRuleField(rule.id, 'headerLeft', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input
                          type="text"
                          placeholder="Header กึ่งกลาง"
                          value={rule.headerCenter}
                          onChange={(e) => updateRuleField(rule.id, 'headerCenter', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input
                          type="text"
                          placeholder="Header ขวา (เช่น หน้า {page})"
                          value={rule.headerRight}
                          onChange={(e) => updateRuleField(rule.id, 'headerRight', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    {/* Footer 3 Slots */}
                    <div className="p-3.5 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-blue-950 dark:text-blue-300">
                        <span>ข้อความท้ายกระดาษ (Footer - ล่าง)</span>
                        <span className="text-[10px] text-blue-600 dark:text-blue-400 font-normal">
                          เช่น: เอกสารประกอบการเรียน | หน้า 1 | รายวิชาภาษาไทย
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="เอกสารประกอบการเรียน"
                          value={rule.footerLeft}
                          onChange={(e) => updateRuleField(rule.id, 'footerLeft', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input
                          type="text"
                          placeholder="หน้า {page}"
                          value={rule.footerCenter}
                          onChange={(e) => updateRuleField(rule.id, 'footerCenter', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input
                          type="text"
                          placeholder="เช่น รายวิชาภาษาไทย"
                          value={rule.footerRight}
                          onChange={(e) => updateRuleField(rule.id, 'footerRight', e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
