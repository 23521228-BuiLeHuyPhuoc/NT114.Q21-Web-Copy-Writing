import type { SpecProduct } from '@/services/contentService';

interface Token {
  value: string;
  /** Dính liền với phần trước, ví dụ "3" trong "Buds3". */
  isAttached: boolean;
}

// Đứng ngay sau tên thì là một sản phẩm khác: "iPhone 17 Pro" không phải "iPhone 17".
const VARIANT_WORDS = new Set(['pro', 'max', 'plus', 'ultra', 'mini', 'lite', 'fe', 'se', 'air', 'edge', 'classic', '+']);
const NETWORK_WORDS = new Set(['5g', '4g']);

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd');
}

// Tách riêng chữ và số để "Buds3 Pro" và "Buds 3 Pro" là một.
function tokenize(value: string): Token[] {
  const tokens: Token[] = [];
  let previousEnd = -1;
  for (const match of normalize(value).matchAll(/\p{L}+|\p{N}+|\+/gu)) {
    tokens.push({ value: match[0], isAttached: match.index === previousEnd });
    previousEnd = match.index + match[0].length;
  }
  return tokens;
}

/** Tên đầy đủ và các cách gọi ngắn: "Galaxy Buds3 Pro" còn được gọi là "Buds3 Pro". */
function namesOf(product: SpecProduct) {
  const words = product.name.trim().split(/\s+/);
  const withoutNetwork = words.filter(word => !NETWORK_WORDS.has(word.toLowerCase()));

  const shortNames = withoutNetwork
    .map((_, index) => withoutNetwork.slice(index))
    .filter(rest => {
      const first = normalize(rest[0]);
      // Bỏ các đuôi quá chung như "Pro 3", "17", "X8".
      return /^\p{L}/u.test(first)
        && !VARIANT_WORDS.has(first)
        && /\d/.test(rest.join(''))
        && (rest.length > 1 || first.length >= 5);
    })
    .map(rest => rest.join(' '));

  return [product.name, ...shortNames].map(tokenize).filter(tokens => tokens.length > 0);
}

function isMentioned(name: Token[], text: Token[], start: number) {
  if (text[start].isAttached || !name.every((token, index) => token.value === text[start + index]?.value)) return false;
  const next = text[start + name.length];
  return !next || !(next.isAttached || VARIANT_WORDS.has(next.value));
}

/** Sản phẩm được nhắc tên trong bài. Nhiều tên cùng khớp thì lấy tên dài nhất, bằng nhau thì lấy tên nhắc trước. */
export function detectProduct(text: string, products: SpecProduct[]): SpecProduct | null {
  const textTokens = tokenize(text);
  let best: { product: SpecProduct; length: number; start: number } | null = null;

  for (const product of products) {
    for (const name of namesOf(product)) {
      const start = textTokens.findIndex((_, index) => isMentioned(name, textTokens, index));
      if (start < 0) continue;
      const length = name.reduce((sum, token) => sum + token.value.length, 0);
      if (!best || length > best.length || (length === best.length && start < best.start)) {
        best = { product, length, start };
      }
    }
  }

  return best?.product ?? null;
}

/** Tìm trong ô chọn sản phẩm: mọi từ gõ vào đều phải có trong tên hoặc hãng, không phân biệt dấu. */
export function matchesProductSearch(search: string, product: SpecProduct) {
  const haystack = normalize(`${product.name} ${product.brand}`);
  return normalize(search).split(/\s+/).every(word => haystack.includes(word));
}
