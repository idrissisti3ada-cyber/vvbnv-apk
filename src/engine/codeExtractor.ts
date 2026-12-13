import type { CaseMode, DistributionMode, ExtractedCodeItem } from '../types/hub';

const URL_REGEX = /https?:\/\/\S+/gi;
const TIMESTAMP_REGEX = /\b\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?\b/g;
const DATE_REGEX = /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g;
const TIMESTAMP_ONLY_LINE = /^\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?\s*$/;

const LIST_PREFIX_REGEX = /^\s*(?:Code\s*\d{1,3}\s*[:.\-)]|\d{1,3}\s*[.\-):])\s*/i;
const TWO_PROSE_WORDS_REGEX = /(?:[A-Za-z]{4,}|[\u0600-\u06FF]{4,})\s+(?:[A-Za-z]{4,}|[\u0600-\u06FF]{4,})/;
const UPPER_LABEL_DIGITS_WHOLE = /^(?:[A-Z]{3,}\s+\d{5,}|\d{5,}\s+[A-Z]{3,})$/;
const UPPER_LABEL_DIGITS_INLINE = /\b[A-Z]{3,}\s+\d{5,}\b/g;
const LOWERCASE_PROSE_WORD = /[A-Za-z]*[a-z][A-Za-z]*/g;
const TEAMCODE_REGEX = /(?<!\d)(?:\d[.\-\s]{0,12}){6}\d(?!\d)/g;

function collectDigitsOnly(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    if (ch >= 48 && ch <= 57) out += input[i];
  }
  return out;
}

function collectUpperAlnum(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    if ((ch >= 65 && ch <= 90) || (ch >= 48 && ch <= 57)) {
      out += input[i];
    }
  }
  return out;
}

function isValidGarenaCode(code: string): boolean {
  if (code.length !== 12) return false;
  let hasUpper = false;
  let hasDigit = false;
  for (let i = 0; i < code.length; i++) {
    const ch = code.charCodeAt(i);
    if (ch >= 65 && ch <= 90) hasUpper = true;
    else if (ch >= 48 && ch <= 57) hasDigit = true;
    else return false;
  }
  return hasUpper && hasDigit;
}

export function preStripNoise(input: string): string {
  if (!input.trim()) return '';
  return input
    .replace(URL_REGEX, ' ')
    .replace(TIMESTAMP_REGEX, ' ')
    .replace(DATE_REGEX, ' ');
}

function extractShop2GameBlock(rawBlock: string): ExtractedCodeItem[] {
  const output: ExtractedCodeItem[] = [];
  const lines = rawBlock.replace(/\r\n/g, '\n').split('\n');
  let chunkBuffer = '';

  const flushBuffer = () => {
    if (!chunkBuffer) return;
    const digits = chunkBuffer;
    chunkBuffer = '';
    if (digits.length === 15 || digits.length === 16) {
      output.push({
        code: digits,
        targetPlatform: 'Shop2Game',
        sourceOrder: 0,
        rawSnippet: digits,
      });
    }
  };

  for (const rawLine of lines) {
    if (!rawLine.trim()) {
      flushBuffer();
      continue;
    }
    if (TIMESTAMP_ONLY_LINE.test(rawLine)) continue;

    let line = preStripNoise(rawLine);
    line = line.replace(LIST_PREFIX_REGEX, '');
    if (UPPER_LABEL_DIGITS_WHOLE.test(line.trim())) {
      flushBuffer();
      continue;
    }
    line = line.replace(UPPER_LABEL_DIGITS_INLINE, ' ');

    if (TWO_PROSE_WORDS_REGEX.test(line)) {
      flushBuffer();
      const tokenMatches = line.match(/[0-9.\-@#;('\s]{15,32}/g) || [];
      for (const m of tokenMatches) {
        const digits = collectDigitsOnly(m);
        if (digits.length === 15 || digits.length === 16) {
          output.push({
            code: digits,
            targetPlatform: 'Shop2Game',
            sourceOrder: 0,
            rawSnippet: rawLine.trim(),
          });
        }
      }
      continue;
    }

    const spaceParts = line.trim().split(/\s+/);
    const spaceHits: string[] = [];
    for (const part of spaceParts) {
      const d = collectDigitsOnly(part);
      if (d.length === 15 || d.length === 16) {
        spaceHits.push(d);
      }
    }
    if (spaceHits.length > 1) {
      flushBuffer();
      for (const hit of spaceHits) {
        output.push({
          code: hit,
          targetPlatform: 'Shop2Game',
          sourceOrder: 0,
          rawSnippet: rawLine.trim(),
        });
      }
      continue;
    }

    const lineDigits = collectDigitsOnly(line);
    if (lineDigits.length === 0) {
      flushBuffer();
      continue;
    }

    if (lineDigits.length === 15 || lineDigits.length === 16) {
      flushBuffer();
      output.push({
        code: lineDigits,
        targetPlatform: 'Shop2Game',
        sourceOrder: 0,
        rawSnippet: rawLine.trim(),
      });
      continue;
    }

    if (lineDigits.length > 16) {
      flushBuffer();
      continue;
    }

    if (chunkBuffer.length + lineDigits.length > 16) {
      flushBuffer();
    }
    chunkBuffer += lineDigits;
    if (chunkBuffer.length === 15 || chunkBuffer.length === 16) {
      flushBuffer();
    }
  }

  flushBuffer();
  return output;
}

function extractGarenaBlock(rawBlock: string): ExtractedCodeItem[] {
  const output: ExtractedCodeItem[] = [];
  const lines = rawBlock.replace(/\r\n/g, '\n').split('\n');
  let fragBuffer = '';

  const flushGarena = () => {
    if (!fragBuffer) return;
    const cand = fragBuffer;
    fragBuffer = '';
    if (isValidGarenaCode(cand)) {
      output.push({
        code: cand,
        targetPlatform: 'GarenaFF',
        sourceOrder: 0,
        rawSnippet: cand,
      });
    }
  };

  for (const rawLine of lines) {
    if (!rawLine.trim()) {
      flushGarena();
      continue;
    }
    if (TIMESTAMP_ONLY_LINE.test(rawLine)) continue;

    let line = preStripNoise(rawLine);
    line = line.replace(LIST_PREFIX_REGEX, '');
    if (UPPER_LABEL_DIGITS_WHOLE.test(line.trim())) {
      flushGarena();
      continue;
    }
    line = line.replace(UPPER_LABEL_DIGITS_INLINE, ' ');
    line = line.replace(LOWERCASE_PROSE_WORD, ' ');

    const cleaned = collectUpperAlnum(line);
    if (!cleaned) continue;

    if (cleaned.length === 12) {
      flushGarena();
      if (isValidGarenaCode(cleaned)) {
        output.push({
          code: cleaned,
          targetPlatform: 'GarenaFF',
          sourceOrder: 0,
          rawSnippet: rawLine.trim(),
        });
      }
      continue;
    }

    if (cleaned.length > 12) {
      flushGarena();
      continue;
    }

    if (fragBuffer.length + cleaned.length > 12) {
      flushGarena();
    }
    fragBuffer += cleaned;
    if (fragBuffer.length === 12) {
      flushGarena();
    }
  }

  flushGarena();
  return output;
}

export function extractCodesFromBlocks(blocks: string[], mode: CaseMode): ExtractedCodeItem[] {
  const results: ExtractedCodeItem[] = [];
  const dedup = new Set<string>();
  let order = 0;

  for (const block of blocks) {
    if (!block.trim()) continue;

    if (mode === 'Shop2Game' || mode === 'Both') {
      for (const item of extractShop2GameBlock(block)) {
        if (!dedup.has(item.code)) {
          dedup.add(item.code);
          results.push({ ...item, sourceOrder: ++order });
        }
      }
    }

    if (mode === 'GarenaFF' || mode === 'Both') {
      for (const item of extractGarenaBlock(block)) {
        if (!dedup.has(item.code)) {
          dedup.add(item.code);
          results.push({ ...item, sourceOrder: ++order });
        }
      }
    }
  }

  return results;
}

export function extractTeamCodesFromBlocks(blocks: string[]): string[] {
  const results: string[] = [];
  const seen = new Set<string>();

  for (const block of blocks) {
    if (!block.trim()) continue;
    const stripped = preStripNoise(block);
    const matches = stripped.match(TEAMCODE_REGEX) || [];
    for (const m of matches) {
      const digits = collectDigitsOnly(m);
      if (digits.length === 7 && !seen.has(digits)) {
        seen.add(digits);
        results.push(digits);
      }
    }
  }
  return results;
}

export function applyPriorityOrderOnce<T>(items: T[], oneBasedOrder: number[]): T[] {
  if (items.length <= 1 || oneBasedOrder.length === 0) return [...items];

  const ordered: T[] = [];
  const used = new Set<number>();

  for (const pos of oneBasedOrder) {
    const idx = pos - 1;
    if (idx >= 0 && idx < items.length && !used.has(idx)) {
      used.add(idx);
      ordered.push(items[idx]);
    }
  }

  for (let i = 0; i < items.length; i++) {
    if (!used.has(i)) {
      used.add(i);
      ordered.push(items[i]);
    }
  }

  return ordered;
}

export function filterNewUnseenCodes(
  candidates: ExtractedCodeItem[],
  baselineSet: Set<string>,
  sessionSeenSet: Set<string>,
  distMode: DistributionMode,
  noRepeatHistory: Set<string>
): ExtractedCodeItem[] {
  const fresh: ExtractedCodeItem[] = [];
  for (const item of candidates) {
    if (baselineSet.has(item.code)) continue;
    if (sessionSeenSet.has(item.code)) continue;
    if (distMode === 'AllPagesNoRepeat' && noRepeatHistory.has(item.code)) continue;
    sessionSeenSet.add(item.code);
    fresh.push(item);
  }
  return fresh;
}
