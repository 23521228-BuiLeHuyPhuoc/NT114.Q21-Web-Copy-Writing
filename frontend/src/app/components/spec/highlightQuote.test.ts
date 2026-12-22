import { describe, it, expect } from 'vitest';
import { splitByQuote } from './highlightQuote';

const quoted = (text: string, quote: string) => splitByQuote(text, quote).filter(piece => piece.isQuote).map(piece => piece.text);

describe('splitByQuote', () => {
  it('tô đúng phần trùng câu trích và giữ nguyên toàn bộ đoạn', () => {
    const text = 'Tắt ANC\nĐến 7 / 30 giờ\nBật ANC';
    const pieces = splitByQuote(text, 'Đến 7 / 30 giờ');
    expect(pieces.map(piece => piece.text).join('')).toBe(text);
    expect(quoted(text, 'Đến 7 / 30 giờ')).toEqual(['Đến 7 / 30 giờ']);
  });

  it('bỏ qua khác biệt hoa thường, xuống dòng, ký tự đặc biệt', () => {
    expect(quoted('Pin (điển hình)\n5.630mAh', 'pin (điển hình) 5.630MAH')).toEqual(['Pin (điển hình)\n5.630mAh']);
  });

  it('câu trích ghép từ nhiều chỗ thì tô từng chỗ', () => {
    expect(quoted('SuperVOOC 80W hoặc AirVOOC 50W', '80W … 50W')).toEqual(['80W', '50W']);
  });

  it('không trùng hoặc không có câu trích thì không tô', () => {
    expect(quoted('Pin 7 giờ', '9 giờ')).toEqual([]);
    expect(quoted('Pin 7 giờ', '')).toEqual([]);
  });
});
