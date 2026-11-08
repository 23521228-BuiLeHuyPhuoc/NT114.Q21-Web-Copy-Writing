// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CustomerGenerator } from './Generator';
import {
  contentService,
  type UiContent,
  type CreateContentPayload,
  type UpdateContentPayload,
  type GenerateContentPayload,
  type GenerateContentResult,
  type SpecVerification,
} from '@/services/contentService';

// 1. Mock TinyMCE bằng textarea đơn giản giữ nguyên contract value / onEditorChange / disabled
vi.mock('@tinymce/tinymce-react', () => ({
  Editor: ({
    value,
    onEditorChange,
    disabled,
  }: {
    value: string;
    onEditorChange?: (val: string) => void;
    disabled?: boolean;
  }) => (
    <textarea
      data-testid="mock-tinymce-editor"
      value={value}
      disabled={disabled}
      onChange={(e) => onEditorChange?.(e.target.value)}
    />
  ),
}));

// 2. Mock next-router-compat (spy navigation, không unmount để giữ nguyên React mount session)
const mockNavigate = vi.fn<(to: string) => void>();
vi.mock('@/lib/next-router-compat', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: '/generate', search: '', hash: '' }),
  useParams: () => ({}),
  Link: ({ children, href, to, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string }) => (
    <a href={href || to} {...props}>
      {children}
    </a>
  ),
}));

// 3. Mock react-hot-toast với type chuẩn
const mockToastSuccess = vi.fn<(msg: string) => void>();
const mockToastError = vi.fn<(msg: string) => void>();
vi.mock('react-hot-toast', () => ({
  default: {
    success: (msg: string) => mockToastSuccess(msg),
    error: (msg: string) => mockToastError(msg),
  },
  toast: {
    success: (msg: string) => mockToastSuccess(msg),
    error: (msg: string) => mockToastError(msg),
  },
}));

// 4. Mock layout để không kéo theo sidebar/header ngoài phạm vi
vi.mock('@/app/components/Layout', () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div data-testid="mock-layout">{children}</div>,
}));

// 5. Mock các query phụ trợ và export queryKeys tương ứng để React Query invalidation hoạt động
vi.mock('@/hooks/queries/useTemplates', () => ({
  useTemplates: () => ({ data: [], isLoading: false }),
  templateKeys: { all: ['templates'] as const },
}));
vi.mock('@/hooks/queries/useProjects', () => ({
  useProjects: () => ({ data: [], isLoading: false }),
  projectKeys: { all: ['projects'] as const },
}));
vi.mock('@/hooks/queries/useGenerateOptions', () => ({
  useGenerateOptions: () => ({ data: null, isLoading: false }),
  generateOptionKeys: { all: ['generateOptions'] as const },
}));
vi.mock('@/hooks/queries/useFineTuning', () => ({
  useFineTuningModels: () => ({ data: [], isLoading: false }),
  fineTuningKeys: { all: ['fineTuning'] as const },
}));
vi.mock('@/hooks/queries/useBilling', () => ({
  useMyBilling: () => ({ data: { plan: { allowedModels: [] } }, isLoading: false }),
  billingKeys: { all: ['billing'] as const },
}));
vi.mock('@/hooks/queries/useNotifications', () => ({
  useNotifications: () => ({ data: [], isLoading: false }),
  notificationKeys: { all: ['notifications'] as const },
}));

// 6. Mock service tại ranh giới API để useCreateContent, useUpdateContent và useGenerateContent là REAL hooks
vi.mock('@/services/contentService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/contentService')>();
  return {
    ...actual,
    contentService: {
      ...actual.contentService,
      generate: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      listSpecProducts: vi.fn(),
      verifySpecs: vi.fn(),
    },
  };
});

function createDummyUiContent(id: string, outputText: string, title = 'Bài viết'): UiContent {
  return {
    id,
    title,
    content: outputText,
    prompt: 'Prompt bài viết',
    type: 'headline',
    industry: 'ecommerce',
    model: 'Gemini Flash',
    quality: 90,
    words: 50,
    plagiarismScore: 0,
    originalityScore: 100,
    plagiarismRiskLevel: 'safe',
    plagiarismCheckStatus: 'completed',
    plagiarismReportId: null,
    plagiarismCheckedAt: null,
    tokens: 150,
    latency: '1.0s',
    tone: 'urgent',
    createdAt: '2026-10-05',
    updatedAt: '2026-10-05',
    createdAtRaw: '2026-10-05T00:00:00.000Z',
    updatedAtRaw: '2026-10-05T00:00:00.000Z',
    status: 'published',
    project: null,
    tags: ['ecommerce'],
    isFavorite: false,
    isProjectCompleted: false,
    isDeleted: false,
    deletedAt: null,
    versions: [{ id: 1, label: 'Phiên bản 1', quality: 90, selected: true }],
  };
}

function createGenerateResult(bundleId: string, variationsTexts: string[]): GenerateContentResult {
  const formattedVariations = variationsTexts
    .map((text, i) => `Phiên bản ${i + 1}: ${text}`)
    .join('\n\n');

  return {
    content: {
      ...createDummyUiContent(bundleId, formattedVariations, 'Bản gộp gốc AI'),
      tokens: 300,
    },
    usage: { totalTokens: 300 },
    fallback: false,
    plagiarism: null,
  };
}

const SPEC_RESULT: SpecVerification = {
  productId: 'tn-samsung-buds3pro',
  results: [
    {
      claim: 'pin 6 giờ',
      attribute: 'thoi_luong_pin',
      label: 'DUNG',
      sources: [{ id: 'd1', text: 'pin nghe nhạc 6 giờ' }],
      quote: '6 giờ',
      reason: 'Khớp với nguồn chính hãng',
    },
    { claim: 'chống nước ip99', attribute: 'chong_nuoc', label: 'SAI', sources: [], quote: '', reason: 'Nguồn ghi IP57' },
    { claim: 'sạc 30 phút', attribute: 'sac', label: 'LECH', sources: [], quote: '', reason: 'Khác điều kiện đo' },
    { claim: 'giá rẻ nhất', attribute: 'gia', label: 'CHUA_DU', sources: [], quote: '', reason: 'Không có nguồn' },
  ],
  verifiedAt: '2026-12-10T08:00:00.000Z',
  verifierVersion: 'v-test',
};

describe('Nút Kiểm chứng thông số trong CustomerGenerator (Bước 40)', () => {
  let queryClient: QueryClient;
  const mockGenerate = contentService.generate as unknown as Mock<(payload: GenerateContentPayload) => Promise<GenerateContentResult>>;
  const mockCreate = contentService.create as unknown as Mock<(payload: CreateContentPayload) => Promise<UiContent>>;
  const mockUpdate = contentService.update as unknown as Mock<(id: string, payload: UpdateContentPayload) => Promise<UiContent>>;
  const mockVerify = contentService.verifySpecs as unknown as Mock<(id: string, productId: string) => Promise<SpecVerification>>;
  const mockListProducts = contentService.listSpecProducts as unknown as Mock<() => Promise<unknown[]>>;

  beforeEach(() => {
    vi.resetAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    mockGenerate.mockResolvedValue(
      createGenerateResult('bundle-ai-origin-001', ['<p>Bản một</p>', '<p>Bản hai</p>', '<p>Bản ba</p>']),
    );
    mockCreate.mockImplementation(async (payload: CreateContentPayload) => (
      createDummyUiContent('article-created-1', payload.outputText, payload.title)
    ));
    mockUpdate.mockImplementation(async (id: string, payload: UpdateContentPayload) => (
      createDummyUiContent(id, payload.outputText || '', 'Bài viết')
    ));
    mockListProducts.mockResolvedValue([
      { id: 'tn-samsung-buds3pro', name: 'Samsung Galaxy Buds3 Pro', group: 'tai nghe', brand: 'Samsung' },
    ]);
    mockVerify.mockResolvedValue(SPEC_RESULT);
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderAndGenerate = async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <CustomerGenerator />
      </QueryClientProvider>,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Tạo 3 phiên bản/i }));
    });
    await waitFor(() => screen.getByRole('button', { name: /Kiểm chứng thông số/i }));
  };

  const pickProduct = async () => {
    const select = screen.getByLabelText('Mẫu sản phẩm để kiểm chứng') as HTMLSelectElement;
    await waitFor(() => expect(select.options.length).toBeGreaterThan(1));
    await act(async () => {
      fireEvent.change(select, { target: { value: 'tn-samsung-buds3pro' } });
    });
  };

  it('V01: nút bị khóa khi chưa chọn mẫu sản phẩm', async () => {
    await renderAndGenerate();
    const button = screen.getByRole('button', { name: /Kiểm chứng thông số/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await pickProduct();
    expect(button.disabled).toBe(false);
  });

  it('V02: chưa lưu thì lưu phiên bản đang chọn thành bài riêng trước rồi kiểm theo mã bài đó, không kiểm bản gộp', async () => {
    await renderAndGenerate();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Phiên bản 2/i }));
    });
    await pickProduct();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Kiểm chứng thông số/i }));
    });

    await waitFor(() => expect(mockVerify).toHaveBeenCalledTimes(1));
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate.mock.calls[0][0].outputText).toContain('Bản hai');
    expect(mockVerify).toHaveBeenCalledWith('article-created-1', 'tn-samsung-buds3pro');
    expect(mockVerify).not.toHaveBeenCalledWith('bundle-ai-origin-001', expect.anything());
    expect(mockNavigate).not.toHaveBeenCalled();

    // Bảng kết quả: luôn có chữ tên nhãn
    await waitFor(() => screen.getByText('pin 6 giờ'));
    expect(screen.getAllByText('Đúng').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sai').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Lệch điều kiện').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Chưa đủ thông tin').length).toBeGreaterThan(0);

    // Xem nguồn và lý do
    expect(screen.queryByText(/Khớp với nguồn chính hãng/)).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /Xem nguồn và lý do/i })[0]);
    expect(screen.getByText(/Khớp với nguồn chính hãng/)).toBeTruthy();
    expect(screen.getByText(/pin nghe nhạc 6 giờ/)).toBeTruthy();
  });

  it('V03: đã lưu thành bài riêng thì cập nhật bài đó (không tạo mới) rồi kiểm', async () => {
    await renderAndGenerate();
    await pickProduct();
    const verifyButton = () => screen.getByRole('button', { name: /Kiểm chứng thông số/i });
    await act(async () => {
      fireEvent.click(verifyButton());
    });
    await waitFor(() => expect(mockVerify).toHaveBeenCalledTimes(1));
    await act(async () => {
      fireEvent.click(verifyButton());
    });
    await waitFor(() => expect(mockVerify).toHaveBeenCalledTimes(2));
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(mockUpdate.mock.calls[0][0]).toBe('article-created-1');
  });

  it('V04: dịch vụ lỗi thì báo toast, không có bảng kết quả, nút dùng lại được', async () => {
    mockVerify.mockRejectedValue(new Error('Dịch vụ kiểm chứng thông số quá thời gian chờ'));
    await renderAndGenerate();
    await pickProduct();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Kiểm chứng thông số/i }));
    });
    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith('Dịch vụ kiểm chứng thông số quá thời gian chờ'));
    expect(screen.queryByText('pin 6 giờ')).toBeNull();
    expect((screen.getByRole('button', { name: /Kiểm chứng thông số/i }) as HTMLButtonElement).disabled).toBe(false);
  });
});
