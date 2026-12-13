import Link from 'next/link';
import { BrandLogo } from '@/app/components/BrandLogo';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-5 py-16 text-center">
      <Link href="/" aria-label="Về trang chủ" className="mb-12">
        <BrandLogo size="lg" />
      </Link>
      <h1 className="type-hero max-w-2xl text-foreground">Trang này không có trong bản thảo.</h1>
      <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">
        Đường dẫn có thể đã đổi hoặc trang đã bị gỡ. Bạn có thể quay về trang chủ hoặc mở bảng điều khiển.
      </p>
      <div className="mt-9 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/"
          className="inline-flex h-12 items-center justify-center rounded-md bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-paper transition-colors hover:bg-primary/90"
        >
          Về trang chủ
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex h-12 items-center justify-center rounded-md border border-border bg-card px-7 text-sm font-semibold text-foreground transition-colors hover:bg-accent/45"
        >
          Mở bảng điều khiển
        </Link>
      </div>
    </main>
  );
}
