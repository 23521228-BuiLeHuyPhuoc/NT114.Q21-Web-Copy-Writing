import { Brain, CreditCard, FileText, FolderOpen, Wand2 } from 'lucide-react';

export const BREADCRUMB_MAP: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/generate': 'AI Generator',
  '/contents': 'My content',
  '/projects': 'Projects',
  '/templates': 'Templates',
  '/fine-tune': 'Fine-tuning',
  '/plagiarism-check': 'Plagiarism check',
  '/verify': 'Kiểm chứng quảng cáo',
  '/spec-products': 'Sản phẩm đối chiếu',
  '/profile': 'Profile',
  '/billing': 'Billing',
  '/notifications': 'Notifications',
};

export const QUICK_ACTIONS = [
  { label: 'Generate', icon: Wand2, path: '/generate' },
  { label: 'Content', icon: FileText, path: '/contents' },
  { label: 'Projects', icon: FolderOpen, path: '/projects' },
  { label: 'Fine-tune', icon: Brain, path: '/fine-tune' },
  { label: 'Billing', icon: CreditCard, path: '/billing' },
];
