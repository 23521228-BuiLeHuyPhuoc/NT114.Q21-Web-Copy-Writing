// @vitest-environment jsdom
import React, { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type AxiosResponse } from 'axios';
import { SpecVerify } from './SpecVerify';
import { contentService, type SpecVerification, type UiContent } from '@/services/contentService';
import { specVerificationService } from '@/services/specVerificationService';

// Next cập nhật useSearchParams khi trang gọi history.replaceState; ở đây giả lập đúng hành vi đó.
const address = vi.hoisted(() => ({ listeners: new Set<() => void>() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => {
    const search = useSyncExternalStore(
      listener => { address.listeners.add(listener); return () => { address.listeners.delete(listener); }; },
      () => window.location.search,
    );
    return new URLSearchParams(search);
  },
}));
vi.mock('@/lib/next-router-compat', () => ({
  Link: ({ children, to, onClick, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string }) => (
    <a href={to} {...props} onClick={event => { event.preventDefault(); onClick?.(event); }}>{children}</a>
  ),
}));
vi.mock('@/app/components/Layout', () => ({ Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/app/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

const PRODUCTS = [
  { id: 'buds3', name: 'Galaxy Buds3', group: 'tai_nghe', brand: 'Samsung' },
  { id: 'buds3pro', name: 'Galaxy Buds3 Pro', group: 'tai_nghe', brand: 'Samsung' },
  { id: 'findx8', name: 'OPPO Find X8', group: 'dien_thoai', brand: 'OPPO' },
];

function article(id: string, title: string, content: string, specVerification: SpecVerification | null = null) {
  return { id, title, content, createdAt: '10/12/2026', specVerification } as UiContent;
}

function verificationOf(claim: string, productId = 'buds3pro'): SpecVerification {
  return {
    productId, verifiedAt: '2026-12-10T08:00:00.000Z', verifierVersion: 'v-test',
    results: [{ claim, attribute: 'thoi_luong_pin', label: 'SAI', sources: [], quote: '', reason: '', explanation: null }],
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => { resolve = onResolve; reject = onReject; });
  return { promise, resolve, reject };
}

const serviceDown = () => new AxiosError('Dịch vụ lỗi', undefined, undefined, undefined, { status: 503 } as AxiosResponse);

describe('Trang Kiểm chứng quảng cáo', () => {
  let queryClient: QueryClient;
  let articles: Record<string, UiContent>;
  let verifySpecs: Mock<typeof contentService.verifySpecs>;
  let verifyText: Mock<typeof specVerificationService.verifyText>;
  let list: Mock<typeof contentService.list>;
  const originalReplaceState = window.history.replaceState;

  beforeEach(() => {
    window.sessionStorage.clear();
    originalReplaceState.call(window.history, null, '', '/verify');
    window.history.replaceState = (...args) => {
      originalReplaceState.apply(window.history, args);
      act(() => address.listeners.forEach(listener => listener()));
    };
    // jsdom chưa có hai hàm này, ô chọn sản phẩm cần tới.
    window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    Element.prototype.scrollIntoView = vi.fn();

    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    articles = {
      a: article('a', 'Bài Buds', '<p>Galaxy Buds3 Pro nghe nhạc 9 giờ</p>'),
      b: article('b', 'Bài OPPO', 'OPPO Find X8 pin 5630mAh'),
    };
    list = contentService.list = vi.fn(async () => Object.values(articles));
    contentService.get = vi.fn(async (id: string) => {
      if (!articles[id]) throw new Error('Content not found');
      return articles[id];
    });
    contentService.listSpecProducts = vi.fn(async () => PRODUCTS);
    verifySpecs = contentService.verifySpecs = vi.fn();
    verifyText = specVerificationService.verifyText = vi.fn();
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    window.history.replaceState = originalReplaceState;
  });

  const renderPage = (search = '') => {
    originalReplaceState.call(window.history, null, '', `/verify${search}`);
    return render(<QueryClientProvider client={queryClient}><SpecVerify /></QueryClientProvider>);
  };
  const chosenProduct = () => screen.getByRole('combobox', { name: /sản phẩm để so/i }).textContent;
  const verifyButton = () => screen.getByRole('button', { name: /^(Kiểm chứng|Kiểm chứng lại|Đang kiểm chứng\.\.\.)$/ }) as HTMLButtonElement;
  // Radix Tabs đổi thẻ ở mousedown.
  const openLibrary = () => fireEvent.mouseDown(screen.getByRole('tab', { name: 'Bài đã tạo' }));
  const typeText = (text: string) => {
    fireEvent.change(screen.getByLabelText('Nội dung quảng cáo'), { target: { value: text } });
  };

  it('mở trang thì vào sẵn "Tự nhập", đứng trước "Bài đã tạo"', () => {
    renderPage();
    expect(screen.getAllByRole('tab').map(tab => [tab.textContent, tab.getAttribute('aria-selected')]))
      .toEqual([['Tự nhập', 'true'], ['Bài đã tạo', 'false']]);
  });

  it('chọn bài trong thư viện: hiện nội dung, tự chọn sản phẩm theo tên dài nhất, kiểm rồi hiện kết quả', async () => {
    verifySpecs.mockImplementation(async id => {
      articles[id] = { ...articles[id], specVerification: verificationOf('câu sai') };
      return articles[id].specVerification as SpecVerification;
    });
    renderPage();
    openLibrary();
    fireEvent.click(await screen.findByRole('button', { name: /Bài Buds/ }));
    expect(await screen.findByText('Galaxy Buds3 Pro nghe nhạc 9 giờ')).toBeTruthy();
    await waitFor(() => expect(chosenProduct()).toBe('Galaxy Buds3 Pro'));
    expect(screen.getByRole('link', { name: /Mở bài để sửa/ }).getAttribute('href')).toBe('/contents/a');

    fireEvent.click(verifyButton());
    expect(await screen.findByText('câu sai')).toBeTruthy();
    expect(verifySpecs).toHaveBeenCalledExactlyOnceWith('a', 'buds3pro');
  });

  it('mở từ đường dẫn có contentId và productId thì chọn sẵn cả hai, không tự chạy', async () => {
    renderPage('?contentId=a&productId=findx8');
    expect(await screen.findByText('Bài Buds')).toBeTruthy();
    await waitFor(() => expect(chosenProduct()).toBe('OPPO Find X8'));
    expect(screen.getByRole('button', { name: 'Đổi sang Galaxy Buds3 Pro' })).toBeTruthy();
    expect(verifySpecs).not.toHaveBeenCalled();
  });

  it('chỉ có contentId và bài không nhắc sản phẩm nào: bài chọn sẵn, chờ người dùng chọn sản phẩm', async () => {
    articles.c = article('c', 'Bài chung', 'Pin dùng 9 giờ');
    renderPage('?contentId=c');
    expect(await screen.findByText('Bài chung')).toBeTruthy();
    expect(await screen.findByText('Chọn sản phẩm để so.')).toBeTruthy();
    expect(verifyButton().disabled).toBe(true);

    fireEvent.click(screen.getByRole('combobox', { name: 'Chọn sản phẩm để so' }));
    fireEvent.change(await screen.findByPlaceholderText('Tìm theo tên hoặc hãng'), { target: { value: 'oppo' } });
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(1);
    fireEvent.click(options[0]);
    await waitFor(() => expect(chosenProduct()).toBe('OPPO Find X8'));
    expect(verifyButton().disabled).toBe(false);
  });

  it('bài đã có kết quả lưu sẵn thì hiện luôn kèm ngày kiểm và chọn lại đúng sản phẩm đã so', async () => {
    articles.a.specVerification = verificationOf('câu đã lưu', 'buds3');
    renderPage('?contentId=a');
    expect(await screen.findByText('câu đã lưu')).toBeTruthy();
    expect(await screen.findByText(/So với trang của hãng về Galaxy Buds3 · Kiểm lúc .*10\/12\/2026/)).toBeTruthy();
    expect(chosenProduct()).toBe('Galaxy Buds3');
  });

  it('kết quả về muộn chỉ thuộc về bài đã gửi, không ghi đè lên bài đang xem', async () => {
    const late = deferred<SpecVerification>();
    verifySpecs.mockReturnValue(late.promise);
    renderPage('?contentId=a');
    await waitFor(() => expect(verifyButton().disabled).toBe(false));
    fireEvent.click(verifyButton());
    expect(await screen.findByText('Đang so với trang của hãng về Galaxy Buds3 Pro')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Chọn bài khác' }));
    fireEvent.click(await screen.findByRole('button', { name: /Bài OPPO/ }));
    expect(await screen.findByText('OPPO Find X8 pin 5630mAh')).toBeTruthy();
    expect(verifyButton().textContent).toBe('Kiểm chứng');

    articles.a = { ...articles.a, specVerification: verificationOf('câu của bài Buds') };
    await act(async () => late.resolve(verificationOf('câu của bài Buds')));
    expect(screen.queryByText('câu của bài Buds')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Chọn bài khác' }));
    fireEvent.click(await screen.findByRole('button', { name: /Bài Buds/ }));
    expect(await screen.findByText('câu của bài Buds')).toBeTruthy();
  });

  it('rời trang khi đang chạy rồi quay lại: vẫn thấy đang chạy, không gửi lần hai', async () => {
    const pending = deferred<SpecVerification>();
    verifySpecs.mockReturnValue(pending.promise);
    const view = renderPage('?contentId=a');
    await waitFor(() => expect(verifyButton().disabled).toBe(false));
    fireEvent.click(verifyButton());
    fireEvent.click(verifyButton());
    view.unmount();

    renderPage('?contentId=a');
    expect(await screen.findByText(/Đang so với trang của hãng/)).toBeTruthy();
    expect(verifyButton().disabled).toBe(true);
    expect(verifySpecs).toHaveBeenCalledTimes(1);

    articles.a = { ...articles.a, specVerification: verificationOf('câu về sau') };
    await act(async () => pending.resolve(verificationOf('câu về sau')));
    expect(await screen.findByText('câu về sau')).toBeTruthy();
  });

  it('bài tự nhập: lỗi 503 thì giữ nội dung và cho thử lại', async () => {
    verifyText.mockRejectedValueOnce(serviceDown()).mockResolvedValueOnce(verificationOf('nghe nhạc 9 giờ'));
    renderPage();
    typeText('Buds3 Pro nghe nhạc 9 giờ');
    await waitFor(() => expect(chosenProduct()).toBe('Galaxy Buds3 Pro'));
    fireEvent.click(verifyButton());

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Dịch vụ kiểm chứng đang tạm ngừng.');
    expect((screen.getByLabelText('Nội dung quảng cáo') as HTMLTextAreaElement).value).toBe('Buds3 Pro nghe nhạc 9 giờ');

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('nghe nhạc 9 giờ')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(verifyText).toHaveBeenLastCalledWith('Buds3 Pro nghe nhạc 9 giờ', 'buds3pro');
  });

  it('bài tự nhập: sửa sau khi có kết quả thì báo kết quả là của bản trước', async () => {
    verifyText.mockResolvedValue(verificationOf('nghe nhạc 9 giờ'));
    renderPage();
    typeText('Buds3 Pro nghe nhạc 9 giờ');
    await waitFor(() => expect(verifyButton().disabled).toBe(false));
    fireEvent.click(verifyButton());
    await screen.findByText('nghe nhạc 9 giờ');
    expect(screen.queryByText(/Bạn đã sửa bài/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Nội dung quảng cáo'), { target: { value: 'Buds3 Pro nghe nhạc 7 giờ' } });
    expect(screen.getByText(/Bạn đã sửa bài sau lần kiểm này/)).toBeTruthy();
    expect(verifyButton().textContent).toBe('Kiểm chứng lại');
  });

  it('sang trang thêm sản phẩm rồi quay lại: quảng cáo đang nhập còn nguyên, sản phẩm mới được chọn sẵn', async () => {
    const view = renderPage();
    typeText('Buds3 Pro nghe nhạc 9 giờ');
    const addLink = screen.getByRole('link', { name: 'Thêm từ tài liệu của hãng' });
    expect(addLink.getAttribute('href')).toBe('/spec-products?new=1&from=verify');
    fireEvent.click(addLink);
    view.unmount();

    renderPage('?productId=findx8');
    expect((screen.getByLabelText('Nội dung quảng cáo') as HTMLTextAreaElement).value).toBe('Buds3 Pro nghe nhạc 9 giờ');
    await waitFor(() => expect(chosenProduct()).toBe('OPPO Find X8'));
  });

  it('đang xem bài đã tạo mà sang thêm sản phẩm thì quay lại đúng bài đó với sản phẩm mới', async () => {
    const view = renderPage('?contentId=a');
    await screen.findByText('Bài Buds');
    fireEvent.click(screen.getByRole('link', { name: 'Thêm từ tài liệu của hãng' }));
    view.unmount();

    renderPage('?productId=findx8');
    expect(await screen.findByText('Bài Buds')).toBeTruthy();
    await waitFor(() => expect(chosenProduct()).toBe('OPPO Find X8'));
    expect(window.location.search).toBe('?contentId=a&productId=findx8');
  });

  it('bài tự nhập quá 20.000 ký tự thì không cắt chữ, nói rõ thừa bao nhiêu và khóa nút', async () => {
    renderPage();
    typeText('a'.repeat(20015));
    expect(screen.getByText('20.015/20.000 ký tự')).toBeTruthy();
    expect(screen.getByText('Bài đang dài hơn mức cho phép 15 ký tự.')).toBeTruthy();
    expect(verifyButton().disabled).toBe(true);
  });

  it('thư viện: tìm ở máy chủ, tải từng trang 20 bài', async () => {
    list.mockImplementation(async params => (params?.search
      ? [articles.b]
      : Array.from({ length: params?.page === 1 ? 20 : 3 }, (_, index) => article(`${params?.page}-${index}`, `Trang ${params?.page} bài ${index}`, 'nội dung'))));
    renderPage();
    openLibrary();
    fireEvent.click(await screen.findByRole('button', { name: 'Xem thêm bài' }));
    expect(await screen.findByText('Trang 2 bài 2')).toBeTruthy();
    expect(screen.getByText('Trang 1 bài 0')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Xem thêm bài' })).toBeNull();

    fireEvent.change(screen.getByLabelText('Tìm bài đã tạo'), { target: { value: 'oppo' } });
    expect(await screen.findByRole('button', { name: /Bài OPPO/ })).toBeTruthy();
    expect(list).toHaveBeenLastCalledWith({ page: 1, limit: 20, search: 'oppo' });
    expect(screen.queryByText('Trang 1 bài 0')).toBeNull();
  });

  it('không mở được bài trên đường dẫn thì báo và cho chọn bài khác', async () => {
    renderPage('?contentId=khong-co');
    expect(await screen.findByText('Không mở được bài này')).toBeTruthy();
    expect(verifyButton().disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Chọn bài khác' }));
    expect(await screen.findByRole('button', { name: /Bài OPPO/ })).toBeTruthy();
  });
});
