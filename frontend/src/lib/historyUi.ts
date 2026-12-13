import {
  Building2,
  Cpu,
  GraduationCap,
  Heart,
  ShoppingBag,
  Utensils,
  type LucideIcon,
} from 'lucide-react';

export const INDUSTRY_MAP: Record<string, { label: string; color: string; Icon: LucideIcon }> = {
  ecommerce: { label: 'Ecommerce', color: 'bg-primary/10 text-primary', Icon: ShoppingBag },
  realestate: { label: 'Real estate', color: 'bg-chart-5/10 text-chart-5', Icon: Building2 },
  technology: { label: 'Technology', color: 'bg-info/10 text-info', Icon: Cpu },
  fnb: { label: 'F&B', color: 'bg-warning/15 text-warning-foreground', Icon: Utensils },
  healthcare: { label: 'Healthcare', color: 'bg-destructive/10 text-destructive', Icon: Heart },
  education: { label: 'Education', color: 'bg-success/10 text-success', Icon: GraduationCap },
};

export const TYPE_MAP: Record<string, string> = {
  headline: 'Headline',
  description: 'Description',
  cta: 'CTA',
  social: 'Social media',
  email: 'Email marketing',
  landing: 'Landing page',
  seo: 'SEO',
  review: 'Review',
};

export function getIndustryKey(tags?: string[], industry?: string) {
  return tags?.[0] || industry || 'general';
}

export function getIndustryLabel(key: string, fallback?: string) {
  return INDUSTRY_MAP[key]?.label || fallback || key || 'General';
}
