import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { BILINGUAL_GUIDE_ENTRIES, GUIDE_CATEGORIES } from '../data/bilingualGuide';
import type { GuideCategory, GuideLanguage } from '../types/hub';

interface BilingualGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const BilingualGuideModal: React.FC<BilingualGuideModalProps> = ({ open, onClose }) => {
  const [language, setLanguage] = useState<GuideLanguage>('Both');
  const [category, setCategory] = useState<GuideCategory>('All');

  if (!open) return null;

  const filtered =
    category === 'All'
      ? BILINGUAL_GUIDE_ENTRIES
      : BILINGUAL_GUIDE_ENTRIES.filter((item) => item.category === category);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="MyCode Hub Bilingual Guide"
    >
      <div className="w-full max-w-4xl max-h-[88vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Guide · دليل الاستخدام
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['Both', 'English', 'Arabic'] as GuideLanguage[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    language === lang
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {lang === 'Both' ? 'EN + العربية' : lang === 'Arabic' ? 'العربية' : 'English'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          {GUIDE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {filtered.map((entry) => (
            <article
              key={entry.id}
              className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {entry.category}
              </div>

              {(language === 'Both' || language === 'English') && (
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {entry.titleEn}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {entry.bodyEn}
                  </p>
                </div>
              )}

              {(language === 'Both' || language === 'Arabic') && (
                <div
                  dir="rtl"
                  lang="ar"
                  className={`font-arabic space-y-1 ${
                    language === 'Both' ? 'pt-3 border-t border-slate-200 dark:border-slate-800' : ''
                  }`}
                >
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {entry.titleAr}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {entry.bodyAr}
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};
