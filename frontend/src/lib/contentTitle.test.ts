import { describe, expect, it } from 'vitest';
import { displayContentTitle, isPlaceholderTitle, titleFromText } from './contentTitle';

describe('contentTitle', () => {
  it('treats "Phiên bản N:" as a placeholder title', () => {
    expect(isPlaceholderTitle('Phiên bản 1:')).toBe(true);
    expect(isPlaceholderTitle('Phiên bản 2')).toBe(true);
    expect(isPlaceholderTitle('')).toBe(true);
    expect(isPlaceholderTitle('Ra mắt Xiaomi Watch S4')).toBe(false);
  });

  it('takes the first real line of the text, without version prefix or field labels', () => {
    const text = 'Phiên bản 1:\nHero headline: Xiaomi Watch S4: Tuyệt Phẩm Đồng Hồ Subheadline: Trải nghiệm vượt trội';
    expect(titleFromText(text)).toBe('Xiaomi Watch S4: Tuyệt Phẩm Đồng Hồ');
  });

  it('handles a version prefix on the same line', () => {
    expect(titleFromText('Phiên bản 2: Mô tả ngắn: Tai nghe Redmi Buds 6 Pro')).toBe('Tai nghe Redmi Buds 6 Pro');
  });

  it('keeps a meaningful stored title and derives one for placeholders', () => {
    expect(displayContentTitle('Tiêu đề thật', 'bất kỳ')).toBe('Tiêu đề thật');
    expect(displayContentTitle('Phiên bản 1:', '<p>Phiên bản 1:</p><p>Hook: Đột phá công nghệ đeo</p>')).toBe('Đột phá công nghệ đeo');
    expect(displayContentTitle('Phiên bản 1:', '')).toBe('Bản nháp chưa đặt tên');
  });
});
