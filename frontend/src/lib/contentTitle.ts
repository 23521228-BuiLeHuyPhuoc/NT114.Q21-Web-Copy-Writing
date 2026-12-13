import { htmlToPlainText } from '@/lib/richText';

const VERSION_PREFIX = /^\s*(?:phiên bản|phien ban|version)\s*\d+\s*[:.\-–—]?\s*/i;
const FIELD_LABEL = /^\s*(?:hero headline|headline|tiêu đề|title|seo title|hook|subject(?: line)?|mô tả ngắn|caption)\s*:\s*/i;

function cleanLine(line: string) {
  return line
    .replace(/^#+\s*/, '')
    .replace(/\*\*/g, '')
    .replace(VERSION_PREFIX, '')
    .replace(FIELD_LABEL, '')
    .trim();
}

function truncateTitle(value: string, max = 120) {
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 60 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** First meaningful line of a generated text, without "Phiên bản N:" or field labels. */
export function titleFromText(text: string, max = 120) {
  const line = text
    .split('\n')
    .map(cleanLine)
    .find(Boolean);
  if (!line) return '';
  // A line can still hold several fields ("Hero headline: X Subheadline: Y"); keep the first.
  const firstField = line.split(/\s+(?:subheadline|lợi ích chính|caption|cta)\s*:/i)[0].trim();
  return truncateTitle(firstField || line, max);
}

/** True when a stored title carries no information, e.g. "Phiên bản 1:". */
export function isPlaceholderTitle(title?: string) {
  const value = String(title || '').trim();
  return !value || value === 'Untitled content' || VERSION_PREFIX.test(value) && !value.replace(VERSION_PREFIX, '').trim();
}

/** Display title for a saved content: the stored title, or one taken from its text. */
export function displayContentTitle(title: string | undefined, content: string) {
  if (!isPlaceholderTitle(title)) return String(title).trim();
  const derived = titleFromText(htmlToPlainText(content || ''));
  return derived || 'Bản nháp chưa đặt tên';
}

/** Plain-text preview of a saved content, without the leading "Phiên bản N:". */
export function contentExcerpt(content: string, max = 320) {
  const text = htmlToPlainText(content || '')
    .replace(VERSION_PREFIX, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max).trim()}…` : text;
}
