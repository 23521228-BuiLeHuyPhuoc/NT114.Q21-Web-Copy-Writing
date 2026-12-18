import type { PublicPageContent } from '@/services/publicSiteService';
import { looksLikeHtml, sanitizeHtml } from '@/lib/richText';
import { PUBLIC_SUPPORT_EMAIL } from '@/lib/publicEnv';

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainTextToHtml(value: string) {
  return escapeHtml(value)
    .split(/\n{2,}/)
    .map(block => block.trim())
    .filter(Boolean)
    .map(block => `<p>${block.replace(/\n/g, '<br />')}</p>`)
    .join('');
}

export const PUBLIC_PAGE_FIELD_DEFS = [
  {
    key: 'home',
    label: 'Trang chủ',
    type: 'page' as const,
    fields: [
      { key: 'heroBadge', label: 'Nhãn hero', multiline: false, fallback: 'AI Copywriting cho doanh nghiệp Việt' },
      { key: 'heroTitle', label: 'Tiêu đề hero', multiline: false, fallback: 'Tạo copy marketing rõ ý, đúng giọng thương hiệu' },
      { key: 'heroDescription', label: 'Mô tả hero', multiline: true, fallback: 'CopyPro giúp đội marketing tạo headline, email, landing page và social post trong vài giây, có thể tinh chỉnh theo ngành và thương hiệu.' },
      { key: 'primaryCta', label: 'Nút CTA chính', multiline: false, fallback: 'Dùng thử miễn phí' },
      { key: 'secondaryCta', label: 'Nút CTA phụ', multiline: false, fallback: 'Xem cách hoạt động' },
    ],
  },
  {
    key: 'about',
    label: 'Giới thiệu',
    type: 'page' as const,
    fields: [
      { key: 'heroBadge', label: 'Nhãn hero', multiline: false, fallback: 'Về CopyPro' },
      { key: 'heroTitle', label: 'Tiêu đề hero', multiline: false, fallback: 'CopyPro là website viết nội dung marketing bằng AI, làm riêng cho tiếng Việt.' },
      { key: 'heroDescription', label: 'Mô tả hero', multiline: true, fallback: 'Bạn nhập brief gồm sản phẩm, ngành, loại nội dung và giọng văn. CopyPro gọi model AI viết ba phiên bản, rồi cho bạn chỉnh sửa, lưu vào thư viện và sắp xếp theo dự án, tất cả trên cùng một website.' },
      { key: 'missionTitle', label: 'Tiêu đề sứ mệnh', multiline: false, fallback: 'Viết nhanh hơn, nhưng người viết vẫn là người quyết định.' },
      { key: 'missionDescription', label: 'Mô tả sứ mệnh', multiline: true, fallback: 'CopyPro không thay người làm nội dung. Website lo bản nháp đầu tiên và những việc lặp lại như dò ý, viết nhiều phương án, sắp xếp bản lưu, để bạn dành thời gian cho việc chọn thông điệp và hoàn thiện bản cuối.' },
    ],
  },
  {
    key: 'contact',
    label: 'Liên hệ',
    type: 'page' as const,
    fields: [
      { key: 'heroBadge', label: 'Nhãn hero', multiline: false, fallback: 'Liên hệ với chúng tôi' },
      { key: 'heroTitle', label: 'Tiêu đề hero', multiline: false, fallback: 'Chúng tôi luôn sẵn sàng lắng nghe' },
      { key: 'heroDescription', label: 'Mô tả hero', multiline: true, fallback: 'Dù bạn có câu hỏi về sản phẩm, cần hỗ trợ kỹ thuật hay muốn thảo luận về hợp tác — đội ngũ của chúng tôi sẽ phản hồi trong vòng 24 giờ.' },
      { key: 'email', label: 'Email liên hệ', multiline: false, fallback: PUBLIC_SUPPORT_EMAIL },
      { key: 'phone', label: 'Hotline', multiline: false, fallback: '+84 901 234 567' },
      { key: 'address', label: 'Địa chỉ', multiline: true, fallback: 'Innovation Hub, Q.1, TP.HCM' },
    ],
  },
  {
    key: 'footer',
    label: 'Footer',
    type: 'settings' as const,
    fields: [
      { key: 'ctaTitle', label: 'Tiêu đề CTA', multiline: false, fallback: 'Sẵn sàng tạo copy đỉnh cao?' },
      { key: 'ctaDescription', label: 'Mô tả CTA', multiline: true, fallback: 'Dùng thử miễn phí 14 ngày · Không cần thẻ tín dụng · Hủy bất kỳ lúc nào' },
      { key: 'brandDescription', label: 'Mô tả thương hiệu', multiline: true, fallback: 'Nền tảng AI Copywriting hàng đầu Việt Nam — tích hợp GPT-4, Llama 3.1 và Fine-tuning, giúp doanh nghiệp tạo nội dung marketing chuyên nghiệp trong vài giây.' },
      { key: 'email', label: 'Email footer', multiline: false, fallback: PUBLIC_SUPPORT_EMAIL },
      { key: 'phone', label: 'Điện thoại footer', multiline: false, fallback: '+84 901 234 567' },
      { key: 'address', label: 'Địa chỉ footer', multiline: true, fallback: 'Tòa nhà Innovation Hub, 2 Nguyễn Thị Minh Khai, Q.1, TP.HCM' },
      { key: 'copyright', label: 'Copyright', multiline: false, fallback: '© 2026 CopyPro Vietnam Co., Ltd.' },
    ],
  },
];

export type PublicPageKey = (typeof PUBLIC_PAGE_FIELD_DEFS)[number]['key'];

export function getPublicPageDef(key: string) {
  return PUBLIC_PAGE_FIELD_DEFS.find(def => def.key === key) || PUBLIC_PAGE_FIELD_DEFS[0];
}

export function getPublicText(content: PublicPageContent | undefined, key: string, fallback: string) {
  const value = content?.[key];
  return typeof value === 'string' && value.trim() ? value : fallback;
}

export function getPublicHtml(content: PublicPageContent | undefined, key: string, fallback: string) {
  const value = getPublicText(content, key, fallback);
  return looksLikeHtml(value) ? sanitizeHtml(value) : plainTextToHtml(value);
}

export function buildDefaultContent(key: string, content?: PublicPageContent) {
  const def = getPublicPageDef(key);
  return def.fields.reduce<Record<string, string>>((acc, field) => {
    const value = content?.[field.key];
    acc[field.key] = typeof value === 'string' ? value : field.fallback;
    return acc;
  }, {});
}
