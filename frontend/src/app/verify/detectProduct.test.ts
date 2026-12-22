import { describe, it, expect } from 'vitest';
import { detectProduct, matchesProductSearch } from './detectProduct';
import type { SpecProduct } from '@/services/contentService';

const product = (name: string, brand = ''): SpecProduct => ({ id: name, name, brand, group: 'dien_thoai' });

const PRODUCTS = [
  'Galaxy Buds3', 'Galaxy Buds3 Pro', 'iPhone 17', 'Xiaomi 15T', 'OPPO Find X8', 'Galaxy S25 Ultra',
  'Redmi Note 14 Pro+ 5G', 'AirPods 4', 'AirPods Pro 3', 'Redmi Buds 6 Pro', 'Galaxy Watch8', 'Xiaomi Watch S4', 'Apple Watch SE 3',
].map(name => product(name));

describe('detectProduct', () => {
  it.each([
    ['Galaxy Buds3 Pro nghe nhạc 7 giờ', 'Galaxy Buds3 Pro'],
    ['Buds3 Pro giảm giá hôm nay', 'Galaxy Buds3 Pro'],
    ['tai nghe buds 3 pro chính hãng', 'Galaxy Buds3 Pro'],
    ['Galaxy Buds3, nhỏ gọn', 'Galaxy Buds3'],
    ['Từ Buds3 lên Galaxy Buds3 Pro có đáng không?', 'Galaxy Buds3 Pro'],
    ['OPPO Find X8 – pin 5630mAh', 'OPPO Find X8'],
    ['redmi note 14 pro+ sạc 120W', 'Redmi Note 14 Pro+ 5G'],
    ['AirPods Pro 3 chống ồn', 'AirPods Pro 3'],
  ])('"%s" thì chọn %s', (text, expected) => {
    expect(detectProduct(text, PRODUCTS)?.name).toBe(expected);
  });

  it.each([
    'iPhone 17 Pro Max mới về',
    'iPhone 17e giá tốt',
    'Galaxy Watch8 Classic viền xoay',
    'Zoom X8, pin 17 giờ, Pro 3 lớp',
    'Ưu đãi cho khách hàng mới',
    '',
  ])('"%s" không nhắc sản phẩm nào trong danh sách thì không chọn', text => {
    expect(detectProduct(text, PRODUCTS)).toBeNull();
  });

  it('danh sách chỉ có Buds3 mà bài nói Buds3 Pro thì không chọn nhầm Buds3', () => {
    expect(detectProduct('Galaxy Buds3 Pro', [product('Galaxy Buds3')])).toBeNull();
  });
});

describe('matchesProductSearch', () => {
  it('tìm theo tên hoặc hãng, không phân biệt dấu và hoa thường', () => {
    const watch = product('Đồng hồ Watch8', 'Samsung');
    expect(matchesProductSearch('', watch)).toBe(true);
    expect(matchesProductSearch('dong ho samsung', watch)).toBe(true);
    expect(matchesProductSearch('apple', watch)).toBe(false);
  });
});
