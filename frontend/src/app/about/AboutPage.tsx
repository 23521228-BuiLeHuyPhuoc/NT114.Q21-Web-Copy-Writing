import { useEffect, useState } from 'react';
import { ArrowRight, FileSearch, FolderOpen, Library, Brain, LayoutTemplate, Wand2, type LucideIcon } from 'lucide-react';
import { Link } from '@/lib/next-router-compat';
import { PublicNavbar } from '@/app/components/public/PublicNavbar';
import { PublicFooter } from '@/app/components/public/PublicFooter';
import { PublicRichText } from '@/app/components/public/PublicRichText';
import { getPublicText } from '@/lib/publicSiteDefaults';
import { publicSiteService, type PublicPageContent } from '@/services/publicSiteService';

const FACTS: { term: string; detail: string }[] = [
  { term: 'Dành cho', detail: 'Chủ shop online, marketer, freelancer và đội nội dung của doanh nghiệp.' },
  { term: 'Viết được', detail: 'Tiêu đề quảng cáo, mô tả sản phẩm, bài mạng xã hội, email, landing page, nội dung SEO và nhiều loại khác.' },
  { term: 'Model AI', detail: 'Gemini, GPT-OSS, Qwen và các model fine-tuned riêng của bạn.' },
  { term: 'Ngôn ngữ', detail: 'Tiếng Việt có dấu, giọng văn chọn theo từng bài.' },
  { term: 'Gói dùng', detail: 'Miễn phí, Pro và Business. Thanh toán qua VNPAY, ZaloPay hoặc VietQR.' },
];

const FEATURES: { icon: LucideIcon; name: string; desc: string; path: string; plan?: string }[] = [
  { icon: Wand2, name: 'Tạo nội dung AI', path: '/generate', desc: 'Nhập brief theo ngành, loại nội dung, giọng văn và thông tin sản phẩm. AI viết ba phiên bản để bạn so sánh và sửa ngay trên trang.' },
  { icon: Library, name: 'Thư viện nội dung', path: '/contents', desc: 'Mọi bản đã lưu nằm ở một chỗ: tìm kiếm, lọc theo trạng thái và loại, xem lại, sao chép hoặc tải xuống.' },
  { icon: LayoutTemplate, name: 'Mẫu copy', path: '/templates', desc: 'Cấu trúc viết sẵn cho từng loại nội dung, dùng làm điểm bắt đầu khi chưa biết viết brief thế nào.' },
  { icon: FolderOpen, name: 'Dự án', path: '/projects', plan: 'Gói Pro trở lên', desc: 'Gom nội dung theo chiến dịch hoặc khách hàng để các bản lưu không bị lẫn vào nhau.' },
  { icon: FileSearch, name: 'Kiểm tra đạo văn', path: '/plagiarism-check', plan: 'Gói Pro trở lên', desc: 'Kiểm tra mức trùng lặp của bản thảo trước khi đăng lên website hay mạng xã hội.' },
  { icon: Brain, name: 'Fine-tuning Studio', path: '/fine-tune', plan: 'Gói Pro trở lên', desc: 'Huấn luyện model bằng dữ liệu của bạn để bài viết ra đúng giọng thương hiệu hơn.' },
];

const STEPS: { title: string; desc: string }[] = [
  { title: 'Tạo tài khoản', desc: 'Đăng ký bằng email. Gói Miễn phí dùng được ngay sau khi đăng ký.' },
  { title: 'Viết brief', desc: 'Chọn ngành, loại nội dung, giọng văn; điền sản phẩm, đối tượng và từ khóa.' },
  { title: 'Tạo và so sánh', desc: 'Chọn model AI, nhận ba phiên bản kèm điểm chất lượng của từng bản.' },
  { title: 'Biên tập và lưu', desc: 'Sửa bằng trình soạn thảo, lưu vào thư viện hoặc dự án, sao chép khi cần dùng.' },
];

const CATALOG: { label: string; items: string[] }[] = [
  { label: 'Loại nội dung', items: ['Tiêu đề quảng cáo', 'Mô tả sản phẩm', 'Bài mạng xã hội', 'Email marketing', 'Landing page', 'Lời kêu gọi (CTA)', 'Nội dung SEO', 'Review / Testimonial'] },
  { label: 'Ngành nghề', items: ['Thương mại điện tử', 'Bất động sản', 'Công nghệ', 'Ẩm thực F&B', 'Y tế & Sức khỏe', 'Giáo dục', 'Tài chính', 'Thời trang', 'Doanh nghiệp', 'Du lịch'] },
  { label: 'Giọng văn', items: ['Khẩn cấp', 'Chuyên nghiệp', 'Thân thiện', 'Sang trọng', 'Hài hước', 'Cảm xúc'] },
];

export function AboutPage() {
  const [aboutContent, setAboutContent] = useState<PublicPageContent>({});

  useEffect(() => {
    let active = true;
    publicSiteService.getPage('about')
      .then((page) => {
        if (active && page?.content) setAboutContent(page.content);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const heroBadge = getPublicText(aboutContent, 'heroBadge', 'Về CopyPro');
  const heroTitle = getPublicText(aboutContent, 'heroTitle', 'CopyPro là website viết nội dung marketing bằng AI, làm riêng cho tiếng Việt.');
  const heroDescription = getPublicText(aboutContent, 'heroDescription', 'Bạn nhập brief gồm sản phẩm, ngành, loại nội dung và giọng văn. CopyPro gọi model AI viết ba phiên bản, rồi cho bạn chỉnh sửa, lưu vào thư viện và sắp xếp theo dự án, tất cả trên cùng một website.');
  const missionTitle = getPublicText(aboutContent, 'missionTitle', 'Viết nhanh hơn, nhưng người viết vẫn là người quyết định.');
  const missionDescription = getPublicText(aboutContent, 'missionDescription', 'CopyPro không thay người làm nội dung. Website lo bản nháp đầu tiên và những việc lặp lại như dò ý, viết nhiều phương án, sắp xếp bản lưu, để bạn dành thời gian cho việc chọn thông điệp và hoàn thiện bản cuối.');

  return (
    <div className="public-page min-h-screen">
      <PublicNavbar />

      <section className="border-b border-border pt-28 md:pt-32">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 pb-16 lg:grid-cols-[1.05fr_.95fr] lg:items-start lg:px-8 lg:pb-20">
          <div className="editorial-reveal">
            <p className="inline-flex rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-foreground/75">{heroBadge}</p>
            <h1 className="type-hero mt-6 max-w-3xl text-foreground">{heroTitle}</h1>
            <PublicRichText
              content={aboutContent}
              field="heroDescription"
              fallback={heroDescription}
              className="mt-6 max-w-xl text-base leading-8 text-muted-foreground md:text-lg [&_a]:text-primary [&_a]:underline [&_strong]:text-foreground"
            />
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-paper transition-colors hover:bg-primary/90">
                Dùng thử miễn phí <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/pricing" className="inline-flex h-12 items-center justify-center rounded-md border border-border bg-card px-6 text-sm font-semibold text-foreground transition-colors hover:bg-accent/45">
                Xem bảng giá
              </Link>
            </div>
          </div>

          <aside className="editorial-reveal-delay rounded-lg border border-border bg-card p-6 shadow-paper md:p-7" aria-labelledby="about-facts">
            <h2 id="about-facts" className="font-sans text-sm font-semibold text-muted-foreground">CopyPro tóm tắt</h2>
            <dl className="mt-4 divide-y divide-border">
              {FACTS.map((fact) => (
                <div key={fact.term} className="grid gap-1 py-4 first:pt-0 last:pb-0 sm:grid-cols-[110px_1fr] sm:gap-4">
                  <dt className="text-sm font-semibold text-foreground">{fact.term}</dt>
                  <dd className="text-sm leading-6 text-foreground/75">{fact.detail}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </section>

      <section className="border-b border-border py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="grid gap-4 lg:grid-cols-[.75fr_1.25fr] lg:items-end">
            <h2 className="type-public-title max-w-md text-foreground">Website có những gì</h2>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground lg:justify-self-end">Sáu khu vực chính sau khi đăng nhập. Phần tạo nội dung, thư viện và mẫu copy có ở mọi gói; ba khu vực còn lại mở từ gói Pro.</p>
          </div>

          <ul className="mt-10 border-t border-border">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.path} className="grid gap-3 border-b border-border py-6 md:grid-cols-[minmax(0,.85fr)_minmax(0,1.5fr)_auto] md:items-center md:gap-8">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-lg text-foreground md:text-xl">{feature.name}</h3>
                      {feature.plan && <p className="mt-0.5 text-xs font-medium text-muted-foreground">{feature.plan}</p>}
                    </div>
                  </div>
                  <p className="text-sm leading-7 text-foreground/75">{feature.desc}</p>
                  <Link to={feature.path} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-foreground">
                    Mở trang <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="border-b border-border bg-card py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <h2 className="type-public-title max-w-xl text-foreground">Dùng CopyPro trong bốn bước</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {STEPS.map((step, index) => (
              <li key={step.title} className="border-t border-foreground/15 pt-5">
                <span className="font-display text-3xl font-bold tabular-nums text-primary">{index + 1}</span>
                <h3 className="mt-3 text-lg text-foreground">{step.title}</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{step.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-b border-border py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="grid gap-4 lg:grid-cols-[.75fr_1.25fr] lg:items-end">
            <h2 className="type-public-title max-w-md text-foreground">Viết được những gì</h2>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground lg:justify-self-end">Danh sách mặc định khi chọn brief. Quản trị viên có thể thêm ngành, loại nội dung và giọng văn mới.</p>
          </div>
          <dl className="mt-10 space-y-6">
            {CATALOG.map((group) => (
              <div key={group.label} className="grid gap-3 md:grid-cols-[160px_1fr] md:gap-8">
                <dt className="pt-1.5 text-sm font-semibold text-foreground">{group.label}</dt>
                <dd className="flex flex-wrap gap-2">
                  {group.items.map((item) => (
                    <span key={item} className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground/80">{item}</span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-foreground py-16 text-background md:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 lg:grid-cols-[.8fr_1.2fr] lg:items-end lg:px-8">
          <h2 className="type-public-title max-w-lg text-background">{missionTitle}</h2>
          <PublicRichText
            content={aboutContent}
            field="missionDescription"
            fallback={missionDescription}
            className="max-w-2xl text-base leading-8 text-background/75 md:text-lg [&_a]:text-accent [&_a]:underline [&_strong]:text-background"
          />
        </div>
        <div className="mx-auto mt-12 max-w-7xl px-5 lg:px-8">
          <p className="border-t border-background/15 pt-6 text-sm text-background/65">
            Còn câu hỏi? Đọc{' '}
            <Link to="/blog" className="font-semibold text-background underline underline-offset-4 hover:text-accent">hướng dẫn trên Blog</Link>
            {' '}hoặc{' '}
            <Link to="/contact" className="font-semibold text-background underline underline-offset-4 hover:text-accent">liên hệ đội hỗ trợ</Link>.
          </p>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
