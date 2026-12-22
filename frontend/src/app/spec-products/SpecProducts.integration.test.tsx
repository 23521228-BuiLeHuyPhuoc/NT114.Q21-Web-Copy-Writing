// @vitest-environment jsdom
import React, { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type AxiosResponse } from 'axios';
import { SpecProducts } from './SpecProducts';
import { contentKeys, useSpecProducts } from '@/hooks/queries/useContents';
import { contentService, type SpecProduct } from '@/services/contentService';
import { plagiarismService } from '@/services/plagiarismService';
import { SPEC_PRODUCT_GROUPS, specProductService, type SpecDocumentPreview, type SpecProductDetail, type SpecProductPayload } from '@/services/specProductService';

const address = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  go(to: string | number) {
    if (typeof to === 'string') window.history.pushState(null, '', to);
    address.visited.push(to);
    address.listeners.forEach(listener => listener());
  },
  visited: [] as (string | number)[],
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(useSyncExternalStore(
    listener => { address.listeners.add(listener); return () => { address.listeners.delete(listener); }; },
    () => window.location.search,
  )),
}));
vi.mock('@/lib/next-router-compat', () => ({
  useNavigate: () => address.go,
  Link: React.forwardRef<HTMLAnchorElement, React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }>(({ children, to, ...props }, ref) => (
    <a ref={ref} href={to} {...props} onClick={event => { event.preventDefault(); address.go(to); }}>{children}</a>
  )),
}));
vi.mock('@/app/components/Layout', () => ({ Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const DOCUMENT = 'Thời gian phát\nĐến 7 giờ khi tắt chống ồn, đến 6 giờ khi bật chống ồn.\n\nKháng nước\nIP57';

function productOf(changes: Partial<SpecProductDetail>): SpecProductDetail {
  return {
    id: 'x', name: 'X', brand: 'Samsung', group: 'tai_nghe', builtIn: false, passageCount: 2, sourceUrl: '', createdAt: null,
    aliases: [], notToConfuse: [], text: DOCUMENT,
    passages: [
      { id: '1', section: 'Thời gian phát', text: 'Thời gian phát\nĐến 7 giờ khi tắt chống ồn', notes: ['Đo trong phòng thử của hãng'] },
      { id: '2', section: 'Kháng nước', text: 'IP57', notes: [] },
    ],
    ...changes,
  };
}

const PREVIEW: SpecDocumentPreview = {
  passages: productOf({}).passages, passageCount: 2, warnings: [],
  detectedSpecs: [{ attribute: 'thoi_luong_pin', label: 'Thời lượng pin', sample: '7 giờ' }],
};

const httpError = (status: number, data: { message?: string; errors?: unknown } = {}) => (
  new AxiosError(data.message ?? 'lỗi', undefined, undefined, undefined, { status, data } as AxiosResponse)
);

describe('Trang Sản phẩm đối chiếu', () => {
  let queryClient: QueryClient;
  let products: SpecProductDetail[];
  let builtInAvailable: boolean;
  let preview: Mock<typeof specProductService.preview>;
  let create: Mock<typeof specProductService.create>;
  let update: Mock<typeof specProductService.update>;
  let remove: Mock<typeof specProductService.remove>;

  beforeEach(() => {
    window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    Element.prototype.scrollIntoView = vi.fn();
    address.visited = [];
    builtInAvailable = true;
    products = [
      productOf({ id: 'buds3pro', name: 'Galaxy Buds3 Pro', builtIn: true, passageCount: 69 }),
      productOf({ id: 'findx8', name: 'OPPO Find X8', brand: 'OPPO', group: 'dien_thoai', builtIn: true }),
      productOf({ id: 'cua-toi', name: 'Tai nghe Đệ Nhất', brand: 'Hãng Nhỏ', aliases: ['Đệ Nhất'] }),
    ];
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    specProductService.list = vi.fn(async () => ({
      items: products.filter(product => builtInAvailable || !product.builtIn), groups: SPEC_PRODUCT_GROUPS, builtInAvailable,
    }));
    specProductService.get = vi.fn(async id => {
      const found = products.find(product => product.id === id);
      if (!found) throw httpError(404);
      return found;
    });
    preview = specProductService.preview = vi.fn(async () => PREVIEW);
    create = specProductService.create = vi.fn(async (payload: SpecProductPayload) => {
      const created = productOf({ ...payload, id: 'moi' });
      products = [...products, created];
      return created;
    });
    update = specProductService.update = vi.fn(async (id: string, changes: Partial<SpecProductPayload>) => {
      products = products.map(product => (product.id === id ? { ...product, ...changes } : product));
      return products.find(product => product.id === id)!;
    });
    remove = specProductService.remove = vi.fn(async (id: string) => { products = products.filter(product => product.id !== id); });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderPage = (search = '') => {
    window.history.replaceState(null, '', `/spec-products${search}`);
    return render(<QueryClientProvider client={queryClient}><SpecProducts /></QueryClientProvider>);
  };
  const section = (name: RegExp) => screen.getByRole('region', { name });
  const fill = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  const textBox = () => screen.getByLabelText('Nội dung trang thông số của hãng') as HTMLTextAreaElement;
  const fillRequired = () => {
    fill('Tên sản phẩm', 'Buds Mới');
    fireEvent.click(screen.getByRole('radio', { name: 'Tai nghe' }));
    fill('Nội dung trang thông số của hãng', DOCUMENT);
  };

  describe('danh sách', () => {
    it('tách sản phẩm của bạn với sản phẩm có sẵn, chỉ của bạn mới sửa và xóa được', async () => {
      renderPage();
      const own = within(await screen.findByRole('region', { name: /Của bạn/ }));
      expect(own.getByText('Hãng Nhỏ · Tai nghe · 2 đoạn tài liệu')).toBeTruthy();
      expect(own.getByRole('link', { name: 'Kiểm chứng quảng cáo Tai nghe Đệ Nhất' }).getAttribute('href')).toBe('/verify?productId=cua-toi');
      expect(own.getByRole('link', { name: /^Sửa/ })).toBeTruthy();
      expect(own.getByRole('button', { name: /^Xóa/ })).toBeTruthy();

      const builtIn = within(section(/Có sẵn/));
      expect(builtIn.getAllByRole('listitem')).toHaveLength(2);
      expect(builtIn.queryByRole('link', { name: /^Sửa/ })).toBeNull();
      expect(builtIn.queryByRole('button', { name: /^Xóa/ })).toBeNull();
    });

    it('lọc theo nhóm và tìm không cần gõ dấu', async () => {
      renderPage();
      await screen.findByText('OPPO Find X8');
      press('Điện thoại');
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(screen.getByText('OPPO Find X8')).toBeTruthy();

      press('Tất cả');
      fill('Tìm sản phẩm', 'de nhat');
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(screen.getByText('Tai nghe Đệ Nhất')).toBeTruthy();

      fill('Tìm sản phẩm', 'không có');
      expect(screen.getByText('Không có sản phẩm nào khớp.')).toBeTruthy();
      press('Xem tất cả');
      expect(screen.getAllByRole('listitem')).toHaveLength(3);
    });

    it('chưa có sản phẩm của mình thì mời thêm', async () => {
      products = products.filter(product => product.builtIn);
      renderPage();
      fireEvent.click(await screen.findByRole('link', { name: 'Thêm sản phẩm đầu tiên' }));
      expect(screen.getByRole('heading', { level: 1, name: 'Thêm sản phẩm' })).toBe(document.activeElement);
    });

    it('dịch vụ kiểm chứng tắt: vẫn thấy sản phẩm của bạn, báo phần có sẵn và tải lại được', async () => {
      builtInAvailable = false;
      renderPage();
      expect(await screen.findByText('Tai nghe Đệ Nhất')).toBeTruthy();
      expect(screen.getByRole('alert').textContent).toContain('tạm ngừng');

      builtInAvailable = true;
      press('Tải lại');
      expect(await screen.findByText('OPPO Find X8')).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('không tải được danh sách thì cho tải lại', async () => {
      (specProductService.list as Mock).mockRejectedValueOnce(httpError(500));
      renderPage();
      expect((await screen.findByRole('alert')).textContent).toContain('Không tải được danh sách');
      press('Tải lại');
      expect(await screen.findByText('OPPO Find X8')).toBeTruthy();
    });
  });

  describe('xem tài liệu', () => {
    it('bấm sản phẩm thì thấy các đoạn kèm chú thích, không lặp tên mục', async () => {
      renderPage();
      fireEvent.click(await screen.findByRole('link', { name: 'Galaxy Buds3 Pro' }));
      expect(await screen.findByText('Chú thích: Đo trong phòng thử của hãng')).toBeTruthy();
      expect(screen.getAllByText('Thời gian phát')).toHaveLength(1);
      expect(screen.getByText('Đến 7 giờ khi tắt chống ồn')).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Sửa' })).toBeNull();
    });

    it('mở link sửa của sản phẩm có sẵn thì chỉ cho xem', async () => {
      renderPage('?edit=buds3pro');
      expect(await screen.findByRole('heading', { level: 1, name: 'Galaxy Buds3 Pro' })).toBeTruthy();
      expect(await screen.findByText('Tài liệu của hãng')).toBeTruthy();
      expect(screen.queryByRole('textbox')).toBeNull();
    });

    it('sản phẩm không còn thì nói rõ và có đường về danh sách', async () => {
      renderPage('?id=da-xoa');
      expect((await screen.findByRole('alert')).textContent).toContain('không còn nữa');
      expect(screen.getByRole('link', { name: 'Về danh sách' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Tải lại' })).toBeNull();
    });
  });

  describe('thêm sản phẩm', () => {
    it('xem trước rồi mới lưu, lưu xong mở sản phẩm vừa thêm', async () => {
      renderPage('?new=1');
      fillRequired();
      fill(/^Hãng/, 'Samsung');
      press('Thêm tùy chọn');
      fill(/^Tên gọi khác/, 'BudsM, Buds M');
      expect(screen.queryByRole('button', { name: 'Lưu sản phẩm' })).toBeNull();

      press('Xem trước');
      expect(await screen.findByText('7 giờ')).toBeTruthy();
      expect(screen.getByText('Đọc được 2 đoạn.')).toBeTruthy();
      expect(preview).toHaveBeenCalledExactlyOnceWith('tai_nghe', DOCUMENT);
      expect(create).not.toHaveBeenCalled();

      press('Lưu sản phẩm');
      await waitFor(() => expect(address.visited).toEqual(['/spec-products?id=moi']));
      expect(create).toHaveBeenCalledExactlyOnceWith({
        name: 'Buds Mới', brand: 'Samsung', group: 'tai_nghe', sourceUrl: '', aliases: ['BudsM', 'Buds M'], notToConfuse: [], text: DOCUMENT,
      });
      expect(await screen.findByRole('heading', { level: 1, name: 'Buds Mới' })).toBeTruthy();
    });

    it('thiếu ô bắt buộc thì báo tại ô đó và đưa con trỏ tới', async () => {
      renderPage('?new=1');
      press('Xem trước');
      expect(await screen.findByText('Hãy chọn nhóm sản phẩm.')).toBeTruthy();
      expect(screen.getByText('Hãy dán nội dung trang thông số của hãng.')).toBeTruthy();
      expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Điện thoại' }));
      expect(preview).not.toHaveBeenCalled();

      fillRequired();
      fill('Tên sản phẩm', ' ');
      press('Xem trước');
      fireEvent.click(await screen.findByRole('button', { name: 'Lưu sản phẩm' }));
      expect(await screen.findByText('Hãy nhập tên sản phẩm.')).toBeTruthy();
      expect(document.activeElement).toBe(screen.getByLabelText('Tên sản phẩm'));
      expect(create).not.toHaveBeenCalled();
    });

    it('sửa nội dung sau khi xem trước thì phải xem trước lại', async () => {
      renderPage('?new=1');
      fillRequired();
      press('Xem trước');
      await screen.findByRole('button', { name: 'Lưu sản phẩm' });
      fill('Nội dung trang thông số của hãng', `${DOCUMENT}\nthêm`);
      expect(screen.getByRole('button', { name: 'Xem trước' })).toBeTruthy();
      expect(screen.getByText(/Bạn đã sửa nội dung sau lần xem trước/)).toBeTruthy();
      expect(screen.queryByText('7 giờ')).toBeNull();
    });

    it('không nhận ra thông số nào thì nói rõ, vẫn lưu được', async () => {
      preview.mockResolvedValue({ ...PREVIEW, detectedSpecs: [], warnings: ['Bạn xem lại đã dán đúng trang thông số chưa.'] });
      renderPage('?new=1');
      fillRequired();
      press('Xem trước');
      expect(await screen.findByText('Chưa nhận ra thông số nào')).toBeTruthy();
      expect(screen.getByText('Bạn xem lại đã dán đúng trang thông số chưa.')).toBeTruthy();
      press('Lưu sản phẩm');
      await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    });

    it('không tách được đoạn nào thì không cho lưu', async () => {
      preview.mockResolvedValue({ passages: [], passageCount: 0, detectedSpecs: [], warnings: ['Không đọc được nội dung nào.'] });
      renderPage('?new=1');
      fillRequired();
      press('Xem trước');
      expect(await screen.findByText('Không đọc được nội dung nào.')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Lưu sản phẩm' })).toBeNull();
    });

    it('dịch vụ tắt (503): báo lỗi, giữ nguyên nội dung, bấm lại được', async () => {
      preview.mockRejectedValueOnce(httpError(503));
      renderPage('?new=1');
      fillRequired();
      press('Xem trước');
      expect((await screen.findByRole('alert')).textContent).toContain('tạm ngừng');
      expect(textBox().value).toBe(DOCUMENT);
      press('Xem trước');
      expect(await screen.findByRole('button', { name: 'Lưu sản phẩm' })).toBeTruthy();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('trùng tên (409): báo tại ô tên', async () => {
      const message = 'Bạn đã có sản phẩm tên "Buds Mới"';
      create.mockRejectedValueOnce(httpError(409, { message, errors: [{ field: 'name', message }] }));
      renderPage('?new=1');
      fillRequired();
      press('Xem trước');
      fireEvent.click(await screen.findByRole('button', { name: 'Lưu sản phẩm' }));
      expect(await screen.findByText(message)).toBeTruthy();
      expect(document.activeElement).toBe(screen.getByLabelText('Tên sản phẩm'));
      expect(address.visited).toEqual([]);
    });

    it('từ trang Kiểm chứng: chờ danh sách bên đó tải lại xong mới quay về với sản phẩm mới', async () => {
      let finishReload = () => {};
      contentService.listSpecProducts = vi.fn()
        .mockResolvedValueOnce(products)
        .mockImplementationOnce(() => new Promise<SpecProduct[]>(resolve => { finishReload = () => resolve(products); }));
      // Trang Kiểm chứng đã mở rồi đóng: danh sách còn trong bộ nhớ nhưng không ai dùng.
      const verifyPage = renderHook(() => useSpecProducts(), {
        wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
      });
      await waitFor(() => expect(verifyPage.result.current.isSuccess).toBe(true));
      verifyPage.unmount();

      renderPage('?new=1&from=verify');
      fillRequired();
      press('Xem trước');
      fireEvent.click(await screen.findByRole('button', { name: 'Lưu sản phẩm' }));
      await waitFor(() => expect(contentService.listSpecProducts).toHaveBeenCalledTimes(2));
      expect(address.visited).toEqual([]);

      await act(async () => finishReload());
      await waitFor(() => expect(address.visited).toEqual(['/verify?productId=moi']));
      expect(queryClient.getQueryData<SpecProduct[]>(contentKeys.specProducts())?.some(product => product.id === 'moi')).toBe(true);
    });

    it('bấm Hủy khi đã nhập thì hỏi lại, chưa nhập gì thì thoát luôn', async () => {
      renderPage('?new=1');
      fill('Tên sản phẩm', 'Buds Mới');
      press('Hủy');
      const dialog = within(await screen.findByRole('alertdialog'));
      fireEvent.click(dialog.getByRole('button', { name: 'Hủy' }));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      expect(address.visited).toEqual([]);

      fill('Tên sản phẩm', '');
      press('Hủy');
      expect(address.visited).toEqual(['/spec-products']);
    });
  });

  describe('lấy nội dung từ tệp', () => {
    const chooseFile = (name: string) => {
      fireEvent.change(screen.getByLabelText(/Lấy từ tệp/), { target: { files: [new File(['x'], name)] } });
    };

    it('thay nội dung đang có và lấy lại được nội dung cũ', async () => {
      plagiarismService.extractText = vi.fn(async (file: File) => ({ fileName: file.name, mimeType: '', size: 1, extension: '.pdf', text: 'Chữ trong tệp', wordCount: 3 }));
      renderPage('?new=1');
      fill('Nội dung trang thông số của hãng', DOCUMENT);
      chooseFile('thong-so.PDF');
      await waitFor(() => expect(textBox().value).toBe('Chữ trong tệp'));
      press('Lấy lại nội dung cũ');
      expect(textBox().value).toBe(DOCUMENT);
    });

    it('tệp không đọc được hoặc sai loại thì báo tiếng Việt, giữ nội dung đang có', async () => {
      plagiarismService.extractText = vi.fn(async () => { throw httpError(400, { message: 'Could not extract enough text from a.pdf' }); });
      renderPage('?new=1');
      fill('Nội dung trang thông số của hãng', DOCUMENT);
      chooseFile('a.pdf');
      expect((await screen.findByRole('alert')).textContent).toContain('Không đọc được chữ trong tệp này');
      expect(textBox().value).toBe(DOCUMENT);

      chooseFile('anh.png');
      expect((await screen.findByRole('alert')).textContent).toContain('Chỉ đọc được tệp');
      expect(plagiarismService.extractText).toHaveBeenCalledTimes(1);
    });
  });

  describe('sửa và xóa', () => {
    it('đổi tên và nhóm thì lưu luôn, chỉ gửi hai trường đó', async () => {
      renderPage('?edit=cua-toi');
      fireEvent.change(await screen.findByLabelText('Tên sản phẩm'), { target: { value: 'Đệ Nhì' } });
      fireEvent.click(screen.getByRole('radio', { name: 'Đồng hồ' }));
      expect(textBox().value).toBe(DOCUMENT);
      press('Lưu thay đổi');
      await waitFor(() => expect(address.visited).toEqual(['/spec-products?id=cua-toi']));
      expect(update).toHaveBeenCalledExactlyOnceWith('cua-toi', { name: 'Đệ Nhì', group: 'dong_ho' });
      expect(preview).not.toHaveBeenCalled();
      expect(await screen.findByRole('heading', { level: 1, name: 'Đệ Nhì' })).toBeTruthy();
    });

    it('đổi tài liệu thì phải xem trước lại rồi mới lưu', async () => {
      renderPage('?edit=cua-toi');
      await screen.findByLabelText('Tên sản phẩm');
      fill('Nội dung trang thông số của hãng', `${DOCUMENT}\n\nSạc 15W`);
      press('Xem trước');
      fireEvent.click(await screen.findByRole('button', { name: 'Lưu thay đổi' }));
      await waitFor(() => expect(update).toHaveBeenCalledExactlyOnceWith('cua-toi', { text: `${DOCUMENT}\n\nSạc 15W` }));
    });

    it('xóa thì hỏi lại, đồng ý mới xóa và danh sách cập nhật', async () => {
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: 'Xóa Tai nghe Đệ Nhất' }));
      fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Hủy' }));
      expect(remove).not.toHaveBeenCalled();

      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      press('Xóa Tai nghe Đệ Nhất');
      fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Xóa' }));
      expect(await screen.findByText('Bạn chưa thêm sản phẩm nào')).toBeTruthy();
      expect(remove).toHaveBeenCalledExactlyOnceWith('cua-toi');
    });

    it('xóa từ trang tài liệu thì về danh sách', async () => {
      renderPage('?id=cua-toi');
      fireEvent.click(await screen.findByRole('button', { name: 'Xóa' }));
      fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Xóa' }));
      await waitFor(() => expect(address.visited).toEqual(['/spec-products']));
      expect(specProductService.get).toHaveBeenCalledTimes(1);
    });
  });
});
