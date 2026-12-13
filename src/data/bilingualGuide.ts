import type { GuideCategory } from '../types/hub';

export interface GuideEntry {
  id: string;
  category: Exclude<GuideCategory, 'All'>;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
}

export const GUIDE_CATEGORIES: GuideCategory[] = [
  'All',
  'Setup & Keys',
  'Cases & Speed',
  'Watchers & OCR',
  'Main Bubble',
  'Order & Fill All',
  'teamcode',
  'Browsers',
  'Settings & Admin',
];

export const BILINGUAL_GUIDE_ENTRIES: GuideEntry[] = [
  {
    id: 'keys-vault',
    category: 'Setup & Keys',
    titleEn: 'Single Encrypted Vault & Access Keys (No Email/Login)',
    titleAr: 'الخزنة المشفرة الموحدة ومفاتيح الوصول (بدون بريد إلكتروني)',
    bodyEn:
      'MyCode Hub locks behind an Access Key screen on launch. All settings, issued keys, revoked IDs, TeamCode coordinates, and watch regions are stored in ONE compressed binary vault protected by Windows DPAPI + AES-256-GCM + HMAC-SHA256 bound to your MachineGuid.',
    bodyAr:
      'يعمل التطبيق خلف شاشة مفتاح الوصول عند التشغيل. تُحفظ جميع الإعدادات والمفاتيح الصادرة والملغاة وإحداثيات TeamCode ومناطق المراقبة في ملف خزنة ثنائي مضغوط واحد محمي بتشفير DPAPI و AES-256-GCM وختم HMAC-SHA256 مرتبط ببصمة الجهاز.',
  },
  {
    id: 'single-use-expiry',
    category: 'Setup & Keys',
    titleEn: 'Single-Use Timed & Unlimited Keys',
    titleAr: 'المفاتيح أحادية الاستخدام المؤقتة وغير المحدودة',
    bodyEn:
      'Keys follow the MCH-XXXX-... Base32 format signed with HMAC-SHA256. Each key activates once; when a timed key expires while running, watchers stop, floating browsers close, and the app returns to the key gate.',
    bodyAr:
      'تتبع المفاتيح صيغة MCH-XXXX-... الموقعة بـ HMAC-SHA256. يُفعّل كل مفتاح مرة واحدة فقط؛ وعند انتهاء صلاحية المفتاح المؤقت تتوقف المراقبة وتُغلق المتصفحات العائمة ويعود التطبيق لشاشة القفل تلقائياً.',
  },
  {
    id: 'case-modes',
    category: 'Cases & Speed',
    titleEn: '3 Core Case Modes: Shop2Game, Garena FF & Both',
    titleAr: 'الأوضاع الثلاثة الأساسية: Shop2Game و Garena FF و كلاهما',
    bodyEn:
      'Shop2Game extracts 15–16 digit numeric codes and strips emojis, dots, dashes, and numbering prefixes. Garena FF extracts 12-character uppercase A–Z & 0–9 codes (splitting across 3x4 input boxes on reward.ff.garena.com). Both Mode routes each code automatically to its matching window.',
    bodyAr:
      'يستخرج وضع Shop2Game الأكواد الرقمية من 15–16 رقماً مع إزالة الرموز والنقاط والشرطات والترقيم. يستخرج وضع Garena FF أكواد الـ 12 حرفاً ورقماً (ويوزعها على 3 خانات في reward.ff.garena.com). الوضع المزدوج يوجه كل كود تلقائياً للمتصفح المناسب.',
  },
  {
    id: 'speed-tiers',
    category: 'Cases & Speed',
    titleEn: '4 Speed Presets & Ultra Fast 20ms',
    titleAr: 'مستويات السرعة الأربعة والوضع السريع 20ms',
    bodyEn:
      'Normal (80ms/650ms), Fast (40ms/250ms), Ultra Fast (20ms confirm, 20ms OCR, 20ms wave), and Extreme Ultra Fast: elevates watcher threads, pre-injects window.__fastRedeem(code) via MutationObserver (<1ms DOM fill + React _valueTracker reset + 4/10/25ms confirm retries), and uses DXGI pixel-diff hashing to skip unchanged frames in <0.5ms.',
    bodyAr:
      'عادي (80ms)، سريع (40ms)، فائق السرعة Ultra Fast (20ms للتأكيد والـ OCR والتوزيع)، وفائق السرعة القصوى Extreme: يرفع أولوية المعالجة ويحقن window.__fastRedeem مسبقاً للتعبئة في أقل من 1ms مع إعادة محاولة التأكيد خلال 4/10/25ms وفحص تغير البكسلات DXGI في أقل من 0.5ms.',
  },
  {
    id: 'ocr-anti-spam',
    category: 'Watchers & OCR',
    titleEn: 'Per-Block OCR, Anti-Hallucination & Baseline Lock',
    titleAr: 'دقة OCR ومنع التكرار وقفل خط الأساس',
    bodyEn:
      'Text is scanned strictly per OCR line/block—never merging unrelated screen blocks. URLs, timestamps, dates, and false label+digit joins (e.g., CODE 12345678) are stripped. Own floating bubbles and browsers are masked out. Activating a watcher locks existing screen text as baseline so only newly arriving codes fire.',
    bodyAr:
      'يتم فحص كل سطر وكتلة OCR بشكل مستقل دون دمج النصوص المتباعدة. يتم استبعاد الروابط والأوقات والتواريخ والعناوين الوهمية وإخفاء نوافذ التطبيق العائمة قبل المسح. عند تفعيل المراقبة يتم حفظ النص الحالي كخط أساس لتجنب التكرار.',
  },
  {
    id: 'main-bubble-gestures',
    category: 'Main Bubble',
    titleEn: 'Main Floating Bubble Gestures',
    titleAr: 'إيماءات الفقاعة العائمة الرئيسية',
    bodyEn:
      '1-Tap: Pause / Resume waiting (flashes checkmark on copy). 2-Tap: Instant Screen OCR scan right now. 3-Tap: Toggle Continuous OCR Watcher ON/OFF. Right-Click or Long-Press: Drag transparent Screen Area (ROI) box and pick OCR & Text, OCR Only, Text Only, or Reset Full Screen.',
    bodyAr:
      'نقرة واحدة: إيقاف مؤقت / استئناف (تومض علامة صح عند النسخ). نقرتان: مسح OCR فوري للشاشة. 3 نقرات: تشغيل/إيقاف مراقب OCR المستمر. نقر يمين أو ضغط مطول: تحديد منطقة المراقبة ROI على الشاشة.',
  },
  {
    id: 'priority-distribution',
    category: 'Order & Fill All',
    titleEn: 'Distribution Modes & Single-Pass Priority Order',
    titleAr: 'أوضاع التوزيع وترتيب الأولوية',
    bodyEn:
      '1 Code / Page processes at most 1 code per open tab per batch (or rotates round-robin for single codes). All Pages • No Repeat dispatches all unique unprocessed codes across all matching tabs in staggered parallel waves while skipping history. Custom priority (e.g., 3, 1, 2) applies strictly once so Page 1 gets Priority #1.',
    bodyAr:
      'وضع كود لكل صفحة يعالج كوداً واحداً لكل تبويب مفتوح. وضع جميع الصفحات • بدون تكرار يوزع كافة الأكواد الجديدة على جميع المتصفحات المطابقة على دفعات متوازية مع تخطي الأكواد المعالجة مسبقاً. يتم تطبيق ترتيب الأولوية مرة واحدة بدقة.',
  },
  {
    id: 'teamcode-system',
    category: 'teamcode',
    titleEn: 'Independent teamcode System & TC Bubble',
    titleAr: 'نظام teamcode المستقل وفقاعة TC',
    bodyEn:
      'Dedicated strictly to 7-digit team codes (strips up to 12 middle dots like 123........4567 -> 1234567; rejects 6/8-digit numbers). Writes clipboard via native Win32 OpenClipboard and fires atomic SendInput clicks at saved X1,Y1 and X2,Y2 with 0ms packed execution or spin-wait timeBeginPeriod(1) precision. TC Bubble: 1-Tap Wait Text, 2-Tap Pick Click #1/#2, 3-Tap TC ROI, Long-Press/Right-Click TC OCR.',
    bodyAr:
      'مخصص حصرياً لأكواد الفريق من 7 أرقام (يزيل النقاط الوسطية مثل 123........4567 -> 1234567 ويرفض 6 أو 8 أرقام). ينفذ النسخ والنقر الذري Win32 SendInput على الإحداثيات المحفوظة بدقة 0ms. فقاعة TC: نقرة لتشغيل الانتظار، نقرتان لالتقاط نقطة النقر 1 و 2، 3 نقرات لمنطقة TC، وضغط مطول لـ OCR.',
  },
  {
    id: 'multi-profile-browsers',
    category: 'Browsers',
    titleEn: 'Isolated Multi-Profile Floating WebView2 Browsers',
    titleAr: 'المتصفحات العائمة المعزولة متعددة الحسابات',
    bodyEn:
      'Launch up to 8 isolated browser profiles (Account 1..8) with separate cookies/sessions via dedicated userDataFolder environments. Each floating window supports drag, resize, minimize-to-edge-bubble (P1•1 / P1✅), quick s2g / ff buttons, manual Fill, and automatic green confirmation badges.',
    bodyAr:
      'شغّل حتى 8 ملفات متصفح معزولة (Account 1..8) بملفات تعريف ارتباط منفصلة لكل حساب. تدعم كل نافذة عائمة السحب وتغيير الحجم والتصغير إلى فقاعة حافة (P1•1 / P1✅) وأزرار s2g و ff السريعة والتعبئة اليدوية.',
  },
  {
    id: 'settings-admin',
    category: 'Settings & Admin',
    titleEn: 'Settings, Startup & Admin Control Center',
    titleAr: 'الإعدادات والتشغيل التلقائي ولوحة تحكم المشرف',
    bodyEn:
      'Configure copy sound/toast feedback, Launch on Windows Startup, system permissions, or Lock App. When unlocked with the Admin key, the Admin tab generates timed/unlimited MCH- keys, tracks READY/USED/DESTROYED status, revokes live sessions immediately via Destroy Key, or wipes the entire encrypted vault.',
    bodyAr:
      'اضبط تنبيهات الصوت والإشعارات والتشغيل عند بدء ويندوز وقفل التطبيق. عند الفتح بمفتاح المشرف، يتيح تبويب Admin توليد مفاتيح مؤقتة أو غير محدودة، ومراقبة حالتها، وإلغاء الجلسات النشطة فوراً عبر Destroy Key، أو مسح الخزنة المشفرة بالكامل.',
  },
];
