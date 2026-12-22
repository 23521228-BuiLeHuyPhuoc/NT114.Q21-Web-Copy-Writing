import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CustomerContentDetail } from './ContentDetail';
import {
  contentService,
  type UiContent,
  type SpecVerification,
} from '@/services/contentService';

let activeTestId: string | undefined = 'art-detail-123';

const mockNavigate = vi.fn<(to: string) => void>();
vi.mock('@/lib/next-router-compat', () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ id: activeTestId }),
  useLocation: () => ({ pathname: `/contents/${activeTestId}`, search: '', hash: '' }),
}));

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

vi.mock('@/app/components/Layout', () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div data-testid="mock-layout">{children}</div>,
}));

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

function createSampleDetail(id: string, title: string, content = '<p>Nội dung ban đầu</p>'): UiContent {
  return {
    id,
    title,
    content,
    prompt: 'Prompt bài viết',
    type: 'headline',
    industry: 'ecommerce',
    model: 'Gemini Flash',
    quality: 92,
    words: 40,
    plagiarismScore: 0,
    originalityScore: 100,
    plagiarismRiskLevel: 'safe',
    plagiarismCheckStatus: 'completed',
    plagiarismReportId: null,
    plagiarismCheckedAt: null,
    tokens: 160,
    latency: '1.1s',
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
    versions: [{ id: 1, label: 'Phiên bản 1', quality: 92, selected: true }],
  };
}

describe('CustomerContentDetail hiển thị kết quả kiểm chứng thông số (Bước 40)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.resetAllMocks();
    activeTestId = 'art-detail-123';
    contentService.listSpecProducts = vi.fn().mockResolvedValue([
      { id: 'tn-samsung-buds3pro', name: 'Galaxy Buds3 Pro', group: 'tai_nghe', brand: 'Samsung' },
    ]);
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderDetail = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <CustomerContentDetail />
      </QueryClientProvider>,
    );

  it('S01: bài có kết quả đã lưu thì hiện kết quả với chữ tên nhãn và tên sản phẩm', async () => {
    const specVerification: SpecVerification = {
      productId: 'tn-samsung-buds3pro',
      results: [
        { claim: 'pin 6 giờ', attribute: 'thoi_luong_pin', label: 'LECH', sources: [{ id: 'd1', text: 'nguồn một' }], quote: '', reason: 'Khác điều kiện đo' },
      ],
      verifiedAt: '2026-12-10T08:00:00.000Z',
      verifierVersion: 'v-test',
    };
    contentService.get = vi.fn().mockResolvedValue({ ...createSampleDetail('art-detail-123', 'Bản thảo'), specVerification });
    renderDetail();
    await waitFor(() => screen.getByText('pin 6 giờ'));
    expect(screen.getByText('Lệch điều kiện')).toBeTruthy();
    expect(await screen.findByText(/Galaxy Buds3 Pro/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Xem đoạn của hãng' }));
    expect(screen.getByText(/Khác điều kiện đo/)).toBeTruthy();
    expect(screen.getByText(/nguồn một/)).toBeTruthy();
  });

  it('S02: bài chưa kiểm chứng thì không có kết quả', async () => {
    contentService.get = vi.fn().mockResolvedValue(createSampleDetail('art-detail-123', 'Bản thảo'));
    renderDetail();
    await waitFor(() => screen.getByText('Nội dung ban đầu'));
    expect(screen.queryByLabelText('Kết quả kiểm chứng thông số')).toBeNull();
  });
});
