import { cn } from '@/app/components/ui/utils';

type BrandLogoSize = 'sm' | 'md' | 'lg' | 'xl';
type BrandLogoSurface = 'none' | 'light';
type BrandLogoTone = 'dark' | 'light';

interface BrandLogoProps {
  size?: BrandLogoSize;
  surface?: BrandLogoSurface;
  tone?: BrandLogoTone;
  className?: string;
  imageClassName?: string;
}

const imageSizes: Record<BrandLogoSize, string> = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
  xl: 'text-3xl',
};

const surfaceClasses: Record<BrandLogoSurface, string> = {
  none: '',
  light: 'drop-shadow-[0_1px_2px_rgba(255,255,255,0.55)]',
};

/** The mark: an opening quotation mark, i.e. copy. Same geometry as /images/logo.svg. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-[1.45em] w-[1.45em] shrink-0', className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <g transform="translate(16 16) scale(1.12) translate(-17.2 -16.3)">
        <path d="M8.6 18.6c0-4.2 2.2-7.2 6-8.6l.9 2c-2 .9-3 2.3-3.1 4.1.4-.1.7-.2 1.1-.2 2 0 3.4 1.4 3.4 3.3S15.4 22.6 13.3 22.6c-2.8 0-4.7-1.6-4.7-4z" className="fill-primary-foreground" />
        <path d="M17.8 18.6c0-4.2 2.2-7.2 6-8.6l.9 2c-2 .9-3 2.3-3.1 4.1.4-.1.7-.2 1.1-.2 2 0 3.4 1.4 3.4 3.3s-1.5 3.4-3.6 3.4c-2.8 0-4.7-1.6-4.7-4z" className="fill-accent" />
      </g>
    </svg>
  );
}

export function BrandLogo({
  size = 'md',
  surface = 'none',
  tone = 'dark',
  className,
  imageClassName,
}: BrandLogoProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-2',
        surfaceClasses[surface],
        tone === 'light' ? 'text-white' : 'text-foreground',
        imageSizes[size],
        className,
      )}
    >
      <BrandMark className={imageClassName} />
      <span className="font-display font-bold leading-none tracking-[-0.03em]">
        Copy<span className={tone === 'light' ? 'text-sidebar-primary' : 'text-primary'}>Pro</span>
      </span>
    </span>
  );
}
