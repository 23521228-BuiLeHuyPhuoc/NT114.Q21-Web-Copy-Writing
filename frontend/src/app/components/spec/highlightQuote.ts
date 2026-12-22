export interface TextPiece {
  text: string;
  isQuote: boolean;
}

function toPattern(fragment: string) {
  return fragment
    .trim()
    .split(/\s+/)
    .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s+');
}

/** Tách đoạn của hãng thành các mảnh, đánh dấu phần trùng câu trích (bỏ qua khác biệt hoa thường và khoảng trắng). */
export function splitByQuote(text: string, quote: string): TextPiece[] {
  // Câu trích có thể ghép từ nhiều chỗ, nối bằng dấu ba chấm.
  const patterns = quote
    .split(/…|\.{3}/)
    .filter(fragment => fragment.trim())
    .map(toPattern)
    .sort((left, right) => right.length - left.length);
  if (patterns.length === 0) return [{ text, isQuote: false }];

  // split() với một nhóm bắt: phần tử lẻ là phần khớp.
  return text
    .split(new RegExp(`(${patterns.join('|')})`, 'giu'))
    .map((piece, index) => ({ text: piece, isQuote: index % 2 === 1 }))
    .filter(piece => piece.text);
}
