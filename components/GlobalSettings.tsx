'use client';

import React from 'react';
import { Card, CardContent } from '@heroui/react';
import { PositionSettings, GlobalStyleSettings } from '@/lib/types';
import { Sliders, Move, PaintBucket } from 'lucide-react';

interface GlobalSettingsProps {
  positions: PositionSettings;
  onChangePositions: (positions: PositionSettings) => void;
  styles: GlobalStyleSettings;
  onChangeStyles: (styles: GlobalStyleSettings) => void;
}

const PRESET_TEXT_COLORS = [
  '#0f172a',
  '#334155',
  '#475569',
  '#ffffff',
  '#1e3a8a',
  '#1e40af',
  '#047857',
  '#b91c1c',
  '#6b21a8',
];

const PRESET_BG_COLORS = [
  '#f8fafc', // Slate 50
  '#f1f5f9', // Slate 100
  '#e2e8f0', // Slate 200
  '#dbeafe', // Blue 100
  '#1e40af', // Blue 800
  '#e0e7ff', // Indigo 100
  '#3730a3', // Indigo 800
  '#dcfce7', // Emerald 100
  '#065f46', // Emerald 800
  '#fee2e2', // Red 100
  '#0f172a', // Slate 900
];

export const GlobalSettings: React.FC<GlobalSettingsProps> = ({
  positions,
  onChangePositions,
  styles,
  onChangeStyles,
}) => {
  const updatePosition = <K extends keyof PositionSettings>(
    field: K,
    value: PositionSettings[K]
  ) => {
    onChangePositions({
      ...positions,
      [field]: value,
    });
  };

  const updateStyle = <K extends keyof GlobalStyleSettings>(
    field: K,
    value: GlobalStyleSettings[K]
  ) => {
    onChangeStyles({
      ...styles,
      [field]: value,
    });
  };

  return (
    <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden">
      <CardContent className="p-4 sm:p-5 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
              ตำแหน่ง & ขนาด & สีพื้นหลัง (Formatting)
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              ปรับระยะขอบ ขนาดฟอนต์ สีตัวอักษร และสีพื้นหลัง Header / Footer
            </p>
          </div>
        </div>

        {/* Font Size & Color */}
        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                ขนาดฟอนต์ (Font Size)
              </span>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{styles.fontSize} pt</span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={8}
                max={36}
                step={1}
                value={styles.fontSize}
                onChange={(e) => updateStyle('fontSize', parseInt(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <input
                type="number"
                min={6}
                max={48}
                value={styles.fontSize}
                onChange={(e) => updateStyle('fontSize', parseInt(e.target.value) || 12)}
                className="w-16 px-2 py-1 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-center font-semibold text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-700">
            <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
              สีตัวอักษร (Text Color)
            </span>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={styles.textColor}
                onChange={(e) => updateStyle('textColor', e.target.value)}
                className="w-8 h-8 rounded-xl border border-zinc-200 dark:border-zinc-700 cursor-pointer bg-transparent"
              />
              <div className="flex flex-wrap gap-1.5 items-center">
                {PRESET_TEXT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateStyle('textColor', c)}
                    className={`w-5 h-5 rounded-full border border-black/20 transition-transform cursor-pointer ${
                      styles.textColor === c ? 'scale-125 ring-2 ring-blue-500' : 'hover:scale-110'
                    }`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Header Background Color Settings */}
        <div className="p-4 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-900/60 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PaintBucket className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                สีพื้นหลังหัวกระดาษ (Header Background)
              </span>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={positions.headerBgEnabled}
                onChange={(e) => updatePosition('headerBgEnabled', e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
              />
              <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300">เปิดใช้งาน</span>
            </label>
          </div>

          {positions.headerBgEnabled && (
            <div className="pt-2 space-y-3 border-t border-indigo-100 dark:border-indigo-900/50">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={positions.headerBgColor}
                  onChange={(e) => updatePosition('headerBgColor', e.target.value)}
                  className="w-8 h-8 rounded-xl border border-zinc-200 dark:border-zinc-700 cursor-pointer bg-transparent"
                />
                <div className="flex flex-wrap gap-1.5 items-center">
                  {PRESET_BG_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => updatePosition('headerBgColor', c)}
                      className={`w-5 h-5 rounded-full border border-black/20 transition-transform cursor-pointer ${
                        positions.headerBgColor === c ? 'scale-125 ring-2 ring-indigo-500' : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                    ความสูงแถบสี (Height): {positions.headerBgHeight} pt
                  </label>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={positions.headerBgHeight}
                    onChange={(e) => updatePosition('headerBgHeight', parseInt(e.target.value) || 45)}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer self-center mt-2">
                  <input
                    type="checkbox"
                    checked={positions.headerBgFullWidth}
                    onChange={(e) => updatePosition('headerBgFullWidth', e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                  />
                  <span className="text-xs text-zinc-700 dark:text-zinc-300">เต็มความกว้างหน้ากระดาษ (Full Width)</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer Background Color Settings */}
        <div className="p-4 rounded-2xl bg-blue-50/40 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/60 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PaintBucket className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                สีพื้นหลังท้ายกระดาษ (Footer Background)
              </span>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={positions.footerBgEnabled}
                onChange={(e) => updatePosition('footerBgEnabled', e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
              />
              <span className="text-xs font-medium text-blue-700 dark:text-blue-300">เปิดใช้งาน</span>
            </label>
          </div>

          {positions.footerBgEnabled && (
            <div className="pt-2 space-y-3 border-t border-blue-100 dark:border-blue-900/50">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={positions.footerBgColor}
                  onChange={(e) => updatePosition('footerBgColor', e.target.value)}
                  className="w-8 h-8 rounded-xl border border-zinc-200 dark:border-zinc-700 cursor-pointer bg-transparent"
                />
                <div className="flex flex-wrap gap-1.5 items-center">
                  {PRESET_BG_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => updatePosition('footerBgColor', c)}
                      className={`w-5 h-5 rounded-full border border-black/20 transition-transform cursor-pointer ${
                        positions.footerBgColor === c ? 'scale-125 ring-2 ring-blue-500' : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                    ความสูงแถบสี (Height): {positions.footerBgHeight} pt
                  </label>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={positions.footerBgHeight}
                    onChange={(e) => updatePosition('footerBgHeight', parseInt(e.target.value) || 45)}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer self-center mt-2">
                  <input
                    type="checkbox"
                    checked={positions.footerBgFullWidth}
                    onChange={(e) => updatePosition('footerBgFullWidth', e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                  />
                  <span className="text-xs text-zinc-700 dark:text-zinc-300">เต็มความกว้างหน้ากระดาษ (Full Width)</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Margins */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            <Move className="w-3.5 h-3.5 text-blue-500" />
            <span>ระยะขอบ (Margins in Points)</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">ขอบบน (Top)</label>
              <div className="relative">
                <input
                  type="number"
                  min={10}
                  max={150}
                  value={positions.topMargin}
                  onChange={(e) => updatePosition('topMargin', parseInt(e.target.value) || 30)}
                  className="w-full px-2.5 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100"
                />
                <span className="absolute right-2 top-1.5 text-[10px] text-zinc-400">pt</span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">ขอบล่าง (Bottom)</label>
              <div className="relative">
                <input
                  type="number"
                  min={10}
                  max={150}
                  value={positions.bottomMargin}
                  onChange={(e) => updatePosition('bottomMargin', parseInt(e.target.value) || 30)}
                  className="w-full px-2.5 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100"
                />
                <span className="absolute right-2 top-1.5 text-[10px] text-zinc-400">pt</span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">ขอบซ้าย (Left)</label>
              <div className="relative">
                <input
                  type="number"
                  min={10}
                  max={150}
                  value={positions.leftMargin}
                  onChange={(e) => updatePosition('leftMargin', parseInt(e.target.value) || 40)}
                  className="w-full px-2.5 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100"
                />
                <span className="absolute right-2 top-1.5 text-[10px] text-zinc-400">pt</span>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">ขอบขวา (Right)</label>
              <div className="relative">
                <input
                  type="number"
                  min={10}
                  max={150}
                  value={positions.rightMargin}
                  onChange={(e) => updatePosition('rightMargin', parseInt(e.target.value) || 40)}
                  className="w-full px-2.5 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100"
                />
                <span className="absolute right-2 top-1.5 text-[10px] text-zinc-400">pt</span>
              </div>
            </div>
          </div>
        </div>

        {/* Switches */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <label className="flex items-center justify-between p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/30 cursor-pointer">
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">เส้นคั่นหัว/ท้ายกระดาษ</span>
              <span className="text-[10px] text-zinc-400">แสดง Divider Line แนวนอน</span>
            </div>
            <input
              type="checkbox"
              checked={positions.showDividers}
              onChange={(e) => updatePosition('showDividers', e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/30 cursor-pointer">
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">ข้ามหน้าแรก (หน้าปก)</span>
              <span className="text-[10px] text-zinc-400">ไม่ใส่ข้อความที่หน้า 1</span>
            </div>
            <input
              type="checkbox"
              checked={styles.skipFirstPage}
              onChange={(e) => updateStyle('skipFirstPage', e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
            />
          </label>
        </div>

        {/* Excluded Pages */}
        <div>
          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            ยกเว้นหน้าที่ไม่ต้องการใส่ (Excluded Pages)
          </label>
          <input
            type="text"
            placeholder="เช่น 1, 2, 5-8"
            value={styles.excludedPages}
            onChange={(e) => updateStyle('excludedPages', e.target.value)}
            className="w-full px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </CardContent>
    </Card>
  );
};
