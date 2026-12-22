import { ExternalLink, PencilLine, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Card } from '@/app/components/ui/card';
import { Link } from '@/lib/next-router-compat';
import type { SpecProductDetail, SpecProductGroup } from '@/services/specProductService';
import { describeProduct } from './describeProduct';
import { PassageList } from './PassageList';
import { isWebLink } from './formRules';

interface Props {
  product: SpecProductDetail;
  groups: SpecProductGroup[];
  onDelete: () => void;
}

export function ProductDetail({ product, groups, onDelete }: Props) {
  return (
    <div className="space-y-6">
      <div className="space-y-4 text-sm leading-relaxed">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Badge variant={product.builtIn ? 'neutral' : 'info'}>{product.builtIn ? 'Có sẵn' : 'Của bạn'}</Badge>
          <p className="text-muted-foreground">{describeProduct(product, groups)}</p>
          {isWebLink(product.sourceUrl) && (
            <a href={product.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              Trang của hãng <ExternalLink aria-hidden className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {!product.builtIn && (product.aliases.length > 0 || product.notToConfuse.length > 0) && (
          <dl className="space-y-1 text-foreground">
            {product.aliases.length > 0 && <Names label="Tên gọi khác" names={product.aliases} />}
            {product.notToConfuse.length > 0 && <Names label="Tên dễ nhầm" names={product.notToConfuse} />}
          </dl>
        )}

        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to={`/verify?productId=${product.id}`}><ShieldCheck aria-hidden /> Kiểm chứng quảng cáo</Link>
          </Button>
          {!product.builtIn && (
            <>
              <Button asChild variant="outline">
                <Link to={`/spec-products?edit=${product.id}`}><PencilLine aria-hidden className="hidden @2xl:block" /> Sửa</Link>
              </Button>
              <Button type="button" variant="outline" onClick={onDelete}><Trash2 aria-hidden className="hidden @2xl:block" /> Xóa</Button>
            </>
          )}
        </div>
      </div>

      <section aria-labelledby="product-passages">
        <h2 id="product-passages" className="mb-3 text-base font-semibold text-foreground">Tài liệu của hãng</h2>
        <Card className="max-w-4xl overflow-hidden"><PassageList passages={product.passages} /></Card>
      </section>
    </div>
  );
}

function Names({ label, names }: { label: string; names: string[] }) {
  return (
    <div>
      <dt className="inline text-muted-foreground">{label}: </dt>
      <dd className="inline break-words">{names.join(', ')}</dd>
    </div>
  );
}
