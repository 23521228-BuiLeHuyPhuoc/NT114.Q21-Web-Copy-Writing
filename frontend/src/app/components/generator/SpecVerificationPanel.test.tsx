// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SpecVerificationPanel } from './SpecVerificationPanel';
import { contentService, type SpecLabel, type SpecVerification, type SpecVerificationResult } from '@/services/contentService';

function result(label: SpecLabel, claim: string, changes: Partial<SpecVerificationResult> = {}): SpecVerificationResult {
  return { claim, label, attribute: 'thoi_luong_pin', sources: [], quote: '', reason: `Lý do dài của ${claim}`, explanation: null, ...changes };
}

const verificationOf = (...results: SpecVerificationResult[]): SpecVerification => ({
  productId: 'tn-samsung-buds3pro', results, verifiedAt: '2026-12-10T08:00:00.000Z', verifierVersion: 'v-test',
});

describe('SpecVerificationPanel', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    contentService.listSpecProducts = vi.fn().mockResolvedValue([
      { id: 'tn-samsung-buds3pro', name: 'Galaxy Buds3 Pro', group: 'tai_nghe', brand: 'Samsung' },
    ]);
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderPanel = (verification: SpecVerification) => render(
    <QueryClientProvider client={queryClient}><SpecVerificationPanel verification={verification} /></QueryClientProvider>,
  );
  const claims = () => screen.getAllByRole('listitem').map(item => item.textContent?.match(/câu [A-E]/)?.[0]);

  it('xếp Sai, Lệch điều kiện, Chưa đủ thông tin, Đúng và tổng kết bằng lời', () => {
    renderPanel(verificationOf(result('DUNG', 'câu A'), result('CHUA_DU', 'câu B'), result('LECH', 'câu C'), result('SAI', 'câu D'), result('SAI', 'câu E')));
    expect(claims()).toEqual(['câu D', 'câu E', 'câu C', 'câu B', 'câu A']);
    expect(screen.getByText('5 câu có thông số:')).toBeTruthy();
    expect(screen.getAllByTitle(/^Chỉ xem câu/).map(chip => chip.textContent))
      .toEqual(['2 sai', '1 lệch điều kiện', '1 chưa đủ thông tin', '1 đúng']);
  });

  it('bấm nhãn để lọc, bấm lần nữa để xem lại tất cả', () => {
    renderPanel(verificationOf(result('DUNG', 'câu A'), result('LECH', 'câu C')));
    const filter = screen.getByRole('button', { name: '1 lệch điều kiện' });
    fireEvent.click(filter);
    expect(filter.getAttribute('aria-pressed')).toBe('true');
    expect(claims()).toEqual(['câu C']);
    fireEvent.click(filter);
    expect(claims()).toEqual(['câu C', 'câu A']);
  });

  it('hiện lý do ngắn, so sánh hai vế và cách sửa; đoạn của hãng và lý do dài gập sẵn', () => {
    renderPanel(verificationOf(result('LECH', 'nghe nhạc 7 giờ', {
      sources: [{ id: 'tn-samsung-buds3pro#038', text: 'Tắt ANC\nĐến 7 / 30 giờ' }],
      quote: 'Đến 7 / 30 giờ',
      explanation: {
        code: 'lech_dieu_kien', summary: '7 giờ chỉ đúng khi tắt chống ồn.', suggestion: 'Thêm “khi tắt chống ồn”.',
        ad: { value: '7 giờ', condition: 'không nói tắt chống ồn' }, source: { value: '7 giờ', condition: 'khi tắt chống ồn' },
      },
    })));
    const card = screen.getByRole('listitem');
    expect(within(card).getByText('Lệch điều kiện')).toBeTruthy();
    expect(within(card).getByText('7 giờ chỉ đúng khi tắt chống ồn.')).toBeTruthy();
    expect(within(card).getByText('Quảng cáo nói').parentElement?.textContent).toContain('không nói tắt chống ồn');
    expect(within(card).getByText('Hãng ghi').parentElement?.textContent).toContain('khi tắt chống ồn');
    expect(card.textContent).toContain('Cách sửa: Thêm “khi tắt chống ồn”.');
    expect(screen.queryByText(/Lý do dài/)).toBeNull();

    fireEvent.click(within(card).getByRole('button', { name: 'Xem đoạn của hãng' }));
    expect(within(card).getByText('Đến 7 / 30 giờ').tagName).toBe('MARK');
    expect(within(card).getByText(/Lý do dài/)).toBeTruthy();
  });

  it('vế nào không có dữ liệu thì bỏ vế đó', () => {
    renderPanel(verificationOf(result('CHUA_DU', 'sạc 15W', {
      explanation: { code: 'khong_co_thong_so', summary: 'Trang của hãng không nhắc tới công suất sạc.', suggestion: '', ad: { value: '15 W', condition: '' }, source: null },
    })));
    expect(screen.getByText('Quảng cáo nói')).toBeTruthy();
    expect(screen.queryByText('Hãng ghi')).toBeNull();
    expect(screen.queryByText(/Cách sửa/)).toBeNull();
  });

  it.each<[SpecLabel, string]>([
    ['LECH', 'Số này chỉ đúng trong điều kiện khác với quảng cáo.'],
    ['SAI', 'Hãng ghi số khác với quảng cáo.'],
    ['CHUA_DU', 'Chưa đủ căn cứ để kết luận câu này đúng hay sai.'],
  ])('bài kiểm từ trước không có lý do ngắn: nhãn %s dùng câu thay thế, lý do dài vẫn gập', (label, summary) => {
    renderPanel(verificationOf(result(label, 'câu cũ')));
    expect(screen.getByText(summary)).toBeTruthy();
    expect(screen.queryByText('Lý do dài của câu cũ')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
    expect(screen.getByText('Lý do dài của câu cũ')).toBeTruthy();
  });

  it('không hiện mã đoạn, mã thuộc tính, mã sản phẩm; hiện tên sản phẩm', async () => {
    const { container } = renderPanel(verificationOf(result('SAI', 'câu D', { sources: [{ id: 'tn-samsung-buds3pro#038', text: 'Đến 7 giờ' }] })));
    fireEvent.click(screen.getByRole('button', { name: 'Xem đoạn của hãng' }));
    expect(await screen.findByText(/Galaxy Buds3 Pro/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/tn-samsung|#038|thoi_luong_pin/);
  });

  it('không có câu nào thì nói rõ và gợi ý loại kiểm được', () => {
    renderPanel(verificationOf());
    expect(screen.getByText('Bài này không có thông số nào hệ thống kiểm được')).toBeTruthy();
    expect(screen.getByText(/pin, sạc, độ sáng, tần số quét, zoom, kháng nước/)).toBeTruthy();
  });

  it('có kết quả mới thì bỏ bộ lọc cũ', () => {
    const view = renderPanel(verificationOf(result('DUNG', 'câu A'), result('LECH', 'câu C')));
    fireEvent.click(screen.getByRole('button', { name: '1 lệch điều kiện' }));
    view.rerender(
      <QueryClientProvider client={queryClient}>
        <SpecVerificationPanel verification={{ ...verificationOf(result('DUNG', 'câu A')), verifiedAt: '2026-12-11T08:00:00.000Z' }} />
      </QueryClientProvider>,
    );
    expect(claims()).toEqual(['câu A']);
  });
});
