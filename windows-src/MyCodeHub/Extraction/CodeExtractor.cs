using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using MyCodeHub.Models;

namespace MyCodeHub.Extraction;

/// <summary>
/// Strict per-block / per-line code extractor with noise stripping, multiline merging,
/// anti-hallucination filters, baseline locking, and single-pass priority permutation.
/// </summary>
public sealed partial class CodeExtractor
{
    private static readonly Regex UrlRegex = new(@"https?://\S+", RegexOptions.IgnoreCase | RegexOptions.Compiled);
    private static readonly Regex TimestampRegex = new(@"\b\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?\b", RegexOptions.Compiled);
    private static readonly Regex DateRegex = new(@"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b", RegexOptions.Compiled);
    private static readonly Regex TimestampOnlyLineRegex = new(@"^\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?\s*$", RegexOptions.Compiled);

    private static readonly Regex ListPrefixRegex = new(@"^\s*(?:Code\s*\d{1,3}\s*[:.\-)]|\d{1,3}\s*[.\-):])\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled);
    private static readonly Regex TwoProseWordsRegex = new(@"(?:[A-Za-z]{4,}|\p{IsArabic}{4,})\s+(?:[A-Za-z]{4,}|\p{IsArabic}{4,})", RegexOptions.Compiled);
    private static readonly Regex UpperLabelDigitsWholeRegex = new(@"^(?:[A-Z]{3,}\s+\d{5,}|\d{5,}\s+[A-Z]{3,})$", RegexOptions.Compiled);
    private static readonly Regex UpperLabelDigitsInlineRegex = new(@"\b[A-Z]{3,}\s+\d{5,}\b", RegexOptions.Compiled);
    private static readonly Regex LowercaseProseWordRegex = new(@"[A-Za-z]*[a-z][A-Za-z]*", RegexOptions.Compiled);

    private static readonly Regex TeamCodeRegex = new(@"(?<!\d)(?:\d[\.\-\s]{0,12}){6}\d(?!\d)", RegexOptions.Compiled);

    private readonly HashSet<string> _baselineCodes = new(StringComparer.OrdinalIgnoreCase);
    private readonly HashSet<string> _sessionSeenCodes = new(StringComparer.OrdinalIgnoreCase);
    private readonly HashSet<string> _teamCodeBaseline = new(StringComparer.Ordinal);
    private readonly HashSet<string> _teamCodeSeen = new(StringComparer.Ordinal);

    public static string PreStripNoise(string input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        string cleaned = UrlRegex.Replace(input, " ");
        cleaned = TimestampRegex.Replace(cleaned, " ");
        cleaned = DateRegex.Replace(cleaned, " ");
        return cleaned;
    }

    public static List<ExtractedCodeItem> ExtractFromBlocks(IEnumerable<string> textBlocks, CaseMode mode)
    {
        var results = new List<ExtractedCodeItem>();
        var dedup = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        int order = 0;

        foreach (string rawBlock in textBlocks)
        {
            if (string.IsNullOrWhiteSpace(rawBlock)) continue;

            if (mode is CaseMode.Shop2Game or CaseMode.Both)
            {
                foreach (var item in ExtractShop2GameBlock(rawBlock))
                {
                    if (dedup.Add(item.Code))
                    {
                        results.Add(item with { SourceOrder = ++order });
                    }
                }
            }

            if (mode is CaseMode.GarenaFF or CaseMode.Both)
            {
                foreach (var item in ExtractGarenaBlock(rawBlock))
                {
                    if (dedup.Add(item.Code))
                    {
                        results.Add(item with { SourceOrder = ++order });
                    }
                }
            }
        }

        return results;
    }

    private static List<ExtractedCodeItem> ExtractShop2GameBlock(string rawBlock)
    {
        var output = new List<ExtractedCodeItem>();
        string[] lines = rawBlock.Replace("\r\n", "\n").Split('\n');
        var chunkBuffer = new StringBuilder();

        void FlushBuffer()
        {
            if (chunkBuffer.Length == 0) return;
            string digits = chunkBuffer.ToString();
            chunkBuffer.Clear();
            if (digits.Length is 15 or 16)
            {
                output.Add(new ExtractedCodeItem(digits, CaseMode.Shop2Game, 0, digits));
            }
        }

        foreach (string rawLine in lines)
        {
            if (string.IsNullOrWhiteSpace(rawLine))
            {
                FlushBuffer();
                continue;
            }
            if (TimestampOnlyLineRegex.IsMatch(rawLine)) continue;

            string line = PreStripNoise(rawLine);
            line = ListPrefixRegex.Replace(line, "");
            line = UpperLabelDigitsInlineRegex.Replace(line, " ");

            if (UpperLabelDigitsWholeRegex.IsMatch(line.Trim()))
            {
                FlushBuffer();
                continue;
            }

            // If 2+ prose words appear on one line, scan whitespace/letter-separated tokens independently
            if (TwoProseWordsRegex.IsMatch(line))
            {
                FlushBuffer();
                foreach (Match m in Regex.Matches(line, @"[0-9.\-@#;('\s]{15,32}"))
                {
                    string digits = CollectDigitsOnly(m.Value);
                    if (digits.Length is 15 or 16)
                        output.Add(new ExtractedCodeItem(digits, CaseMode.Shop2Game, 0, rawLine.Trim()));
                }
                continue;
            }

            // Check if multiple distinct 15-16 digit tokens exist on the same line separated by whitespace
            string[] spaceParts = line.Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
            var lineTokenHits = new List<string>();
            foreach (string part in spaceParts)
            {
                string d = CollectDigitsOnly(part);
                if (d.Length is 15 or 16) lineTokenHits.Add(d);
            }

            if (lineTokenHits.Count > 1)
            {
                FlushBuffer();
                foreach (string hit in lineTokenHits)
                    output.Add(new ExtractedCodeItem(hit, CaseMode.Shop2Game, 0, rawLine.Trim()));
                continue;
            }

            string lineDigits = CollectDigitsOnly(line);
            if (lineDigits.Length == 0)
            {
                FlushBuffer();
                continue;
            }

            if (lineDigits.Length is 15 or 16)
            {
                FlushBuffer();
                output.Add(new ExtractedCodeItem(lineDigits, CaseMode.Shop2Game, 0, rawLine.Trim()));
                continue;
            }

            if (lineDigits.Length > 16)
            {
                FlushBuffer();
                continue;
            }

            // Short chunk (e.g., 4-digit line): accumulate across consecutive lines
            if (chunkBuffer.Length + lineDigits.Length > 16)
            {
                FlushBuffer();
            }
            chunkBuffer.Append(lineDigits);
            if (chunkBuffer.Length is 15 or 16)
            {
                FlushBuffer();
            }
        }

        FlushBuffer();
        return output;
    }

    private static List<ExtractedCodeItem> ExtractGarenaBlock(string rawBlock)
    {
        var output = new List<ExtractedCodeItem>();
        string[] lines = rawBlock.Replace("\r\n", "\n").Split('\n');
        var fragBuffer = new StringBuilder();

        void FlushGarena()
        {
            if (fragBuffer.Length == 0) return;
            string cand = fragBuffer.ToString();
            fragBuffer.Clear();
            if (IsValidGarenaCode(cand))
                output.Add(new ExtractedCodeItem(cand, CaseMode.GarenaFF, 0, cand));
        }

        foreach (string rawLine in lines)
        {
            if (string.IsNullOrWhiteSpace(rawLine))
            {
                FlushGarena();
                continue;
            }
            if (TimestampOnlyLineRegex.IsMatch(rawLine)) continue;

            string line = PreStripNoise(rawLine);
            line = ListPrefixRegex.Replace(line, "");
            if (UpperLabelDigitsWholeRegex.IsMatch(line.Trim()))
            {
                FlushGarena();
                continue;
            }
            line = UpperLabelDigitsInlineRegex.Replace(line, " ");
            line = LowercaseProseWordRegex.Replace(line, " ");

            string cleaned = CollectUpperAlnum(line);
            if (cleaned.Length == 0)
            {
                continue;
            }

            if (cleaned.Length == 12)
            {
                FlushGarena();
                if (IsValidGarenaCode(cleaned))
                    output.Add(new ExtractedCodeItem(cleaned, CaseMode.GarenaFF, 0, rawLine.Trim()));
                continue;
            }

            if (cleaned.Length > 12)
            {
                FlushGarena();
                continue;
            }

            if (fragBuffer.Length + cleaned.Length > 12)
            {
                FlushGarena();
            }
            fragBuffer.Append(cleaned);
            if (fragBuffer.Length == 12)
            {
                FlushGarena();
            }
        }

        FlushGarena();
        return output;
    }

    public static List<string> ExtractTeamCodes(IEnumerable<string> textBlocks)
    {
        var codes = new List<string>();
        var seen = new HashSet<string>(StringComparer.Ordinal);

        foreach (string block in textBlocks)
        {
            if (string.IsNullOrWhiteSpace(block)) continue;
            string stripped = PreStripNoise(block);
            foreach (Match match in TeamCodeRegex.Matches(stripped))
            {
                string digits = CollectDigitsOnly(match.Value);
                if (digits.Length == 7 && seen.Add(digits))
                {
                    codes.Add(digits);
                }
            }
        }

        return codes;
    }

    public void CaptureBaseline(IEnumerable<string> blocks, CaseMode mode)
    {
        _baselineCodes.Clear();
        foreach (var item in ExtractFromBlocks(blocks, mode))
        {
            _baselineCodes.Add(item.Code);
        }
    }

    public void CaptureTeamCodeBaseline(IEnumerable<string> blocks)
    {
        _teamCodeBaseline.Clear();
        foreach (string code in ExtractTeamCodes(blocks))
        {
            _teamCodeBaseline.Add(code);
        }
    }

    public List<ExtractedCodeItem> FilterNewUnseenCodes(
        List<ExtractedCodeItem> candidates,
        DistributionMode distMode,
        HashSet<string> noRepeatHistory)
    {
        var fresh = new List<ExtractedCodeItem>();
        foreach (var item in candidates)
        {
            if (_baselineCodes.Contains(item.Code)) continue;
            if (_sessionSeenCodes.Contains(item.Code)) continue;
            if (distMode == DistributionMode.AllPagesNoRepeat && noRepeatHistory.Contains(item.Code)) continue;

            _sessionSeenCodes.Add(item.Code);
            fresh.Add(item);
        }
        return fresh;
    }

    public List<string> FilterNewTeamCodes(List<string> candidates)
    {
        var fresh = new List<string>();
        foreach (string code in candidates)
        {
            if (_teamCodeBaseline.Contains(code)) continue;
            if (_teamCodeSeen.Contains(code)) continue;
            _teamCodeSeen.Add(code);
            fresh.Add(code);
        }
        return fresh;
    }

    public void ClearSessionCache() => _sessionSeenCodes.Clear();

    /// <summary>
    /// Applies custom 1-based priority permutation strictly ONCE (no double-permutation).
    /// </summary>
    public static List<T> ApplyPriorityOrderOnce<T>(IReadOnlyList<T> items, IReadOnlyList<int> oneBasedOrder)
    {
        if (items.Count <= 1 || oneBasedOrder.Count == 0) return items.ToList();

        var ordered = new List<T>(items.Count);
        var usedIndices = new HashSet<int>();

        foreach (int pos in oneBasedOrder)
        {
            int idx = pos - 1;
            if (idx >= 0 && idx < items.Count && usedIndices.Add(idx))
            {
                ordered.Add(items[idx]);
            }
        }

        for (int i = 0; i < items.Count; i++)
        {
            if (usedIndices.Add(i))
            {
                ordered.Add(items[i]);
            }
        }

        return ordered;
    }

    private static bool IsValidGarenaCode(string code)
    {
        if (code.Length != 12) return false;
        bool hasUpper = false, hasDigit = false;
        foreach (char c in code)
        {
            if (c is >= 'A' and <= 'Z') hasUpper = true;
            else if (c is >= '0' and <= '9') hasDigit = true;
            else return false;
        }
        return hasUpper && hasDigit;
    }

    private static string CollectDigitsOnly(string s)
    {
        var sb = new StringBuilder(s.Length);
        foreach (char c in s)
        {
            if (c is >= '0' and <= '9') sb.Append(c);
        }
        return sb.ToString();
    }

    private static string CollectUpperAlnum(string s)
    {
        var sb = new StringBuilder(s.Length);
        foreach (char c in s)
        {
            if (c is >= 'A' and <= 'Z' or >= '0' and <= '9') sb.Append(c);
        }
        return sb.ToString();
    }
}
