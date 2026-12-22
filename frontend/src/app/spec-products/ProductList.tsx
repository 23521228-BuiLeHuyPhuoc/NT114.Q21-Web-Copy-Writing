import type { ReactNode } from 'react';
import { PencilLine, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { Card } from '@/app/components/ui/card';
import { Input } from '@/app/components/ui/input';
import { matchesProductSearch } from '@/app/verify/detectProduct';
import type { useSpecProductList } from '@/hooks/queries/useSpecProductStore';
import { Link } from '@/lib/next-router-compat';
import type { SpecProductGroup, SpecProductItem } from '@/services/specProductService';
import { describeProductError } from './formRules';
import { describeProduct } from './describeProduct';

export interface ProductFilter {
  search: string;
  /** Rỗng là mọi nhóm. */
  group: string;
}

interface Props {
  list: ReturnType<typeof useSpecProductList>;
  groups: SpecProductGroup[];
  filter: ProductFilter;
  onFilterChange: (filter: ProductFilter) => void;
  onDelete: (product: SpecProductItem) => void;
}

export function ProductList({ list, groups, filter, onFilterChange, onDelete }: Props) {
  if (list.isError && !list.data) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm">
        <p className="text-foreground">Không tải được danh sách sản phẩm. {describeProductError(list.error)}</p>
        <Button type="button" size="sm" variant="outline" onClick={() => list.refetch()}>Tải lại</Button>
      </div>
    );
  }
  if (!list.data) return <p role="status" className="text-sm text-muted-foreground">Đang tải danh sách sản phẩm...</p>;

  const { items, builtInAvailable } = list.data;
  const isFiltering = Boolean(filter.search.trim() || filter.group);
  const found = items.filter(item => (!filter.group || item.group === filter.group) && matchesProductSearch(filter.search, item));
  const own = found.filter(item => !item.builtIn);
  const builtIn = found.filter(item => item.builtIn);
  const hasOwn = items.some(item => !item.builtIn);

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-center">
        <div className="relative w-full @3xl:max-w-sm">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Tìm sản phẩm"
            placeholder="Tìm theo tên hoặc hãng"
            className="pl-9"
            value={filter.search}
            onChange={event => onFilterChange({ ...filter, search: event.target.value })}
          />
        </div>
        <div role="group" aria-label="Lọc theo nhóm" className="flex flex-wrap gap-1.5 @3xl:gap-2">
          {[{ id: '', name: 'Tất cả' }, ...groups].map(group => (
            <Button
              key={group.id}
              type="button"
              size="sm"
              variant={filter.group === group.id ? 'default' : 'outline'}
              aria-pressed={filter.group === group.id}
              onClick={() => onFilterChange({ ...filter, group: group.id })}
            >
              {group.name}
            </Button>
          ))}
        </div>
      </div>

      <p role="status" className="sr-only">{isFiltering ? `Có ${found.length} sản phẩm khớp.` : ''}</p>

      {isFiltering && found.length === 0 && (
        <div className="rounded-md border border-dashed border-border p-5 text-sm">
          <p className="text-foreground">Không có sản phẩm nào khớp.</p>
          <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => onFilterChange({ search: '', group: '' })}>Xem tất cả</Button>
        </div>
      )}

      {(own.length > 0 || (!isFiltering && !hasOwn)) && (
        <Section id="own-products" title="Của bạn" count={own.length}>
          {own.length > 0 ? <Rows products={own} groups={groups} onDelete={onDelete} /> : (
            <div className="rounded-md border border-dashed border-border p-5 text-sm leading-relaxed">
              <p className="font-semibold text-foreground">Bạn chưa thêm sản phẩm nào</p>
              <p className="mt-1 max-w-[65ch] text-muted-foreground">Sản phẩm bạn bán chưa có trong danh sách? Chép trang thông số của hãng vào đây là kiểm chứng được quảng cáo về sản phẩm đó.</p>
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link to="/spec-products?new=1"><Plus aria-hidden /> Thêm sản phẩm đầu tiên</Link>
              </Button>
            </div>
          )}
        </Section>
      )}

      {!builtInAvailable ? (
        <Section id="built-in-products" title="Có sẵn">
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/60 bg-warning/15 p-4 text-sm leading-relaxed">
            <p className="text-foreground">Chưa tải được các sản phẩm có sẵn vì dịch vụ kiểm chứng đang tạm ngừng.</p>
            <Button type="button" size="sm" variant="outline" disabled={list.isFetching} onClick={() => list.refetch()}>
              {list.isFetching ? 'Đang tải...' : 'Tải lại'}
            </Button>
          </div>
        </Section>
      ) : builtIn.length > 0 && (
        <Section id="built-in-products" title="Có sẵn" count={builtIn.length}>
          <Rows products={builtIn} groups={groups} onDelete={onDelete} />
        </Section>
      )}
    </div>
  );
}

function Section({ id, title, count = 0, children }: { id: string; title: string; count?: number; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-base font-semibold text-foreground">
        {title}{count > 0 && <span className="font-normal text-muted-foreground"> ({count})</span>}
      </h2>
      {children}
    </section>
  );
}

function Rows({ products, groups, onDelete }: { products: SpecProductItem[] } & Pick<Props, 'groups' | 'onDelete'>) {
  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-border">
        {products.map(product => (
          <li key={product.id} className="relative flex flex-col gap-3 px-4 py-3 hover:bg-muted/50 @2xl:flex-row @2xl:items-center @2xl:justify-between">
            <div className="min-w-0">
              {/* Vùng bấm phủ cả dòng; các nút nằm trên lớp này. */}
              <Link
                to={`/spec-products?id=${product.id}`}
                className="break-words rounded-sm font-semibold text-foreground outline-none after:absolute after:inset-0 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {product.name}
              </Link>
              <p className="mt-0.5 break-words text-sm text-muted-foreground">{describeProduct(product, groups)}</p>
            </div>
            <div className="relative flex w-fit flex-wrap gap-1 @2xl:shrink-0">
              <Button asChild size="sm" variant="outline">
                <Link to={`/verify?productId=${product.id}`} aria-label={`Kiểm chứng quảng cáo ${product.name}`}>
                  <ShieldCheck aria-hidden /> Kiểm chứng quảng cáo
                </Link>
              </Button>
              {!product.builtIn && (
                <>
                  <Button asChild size="sm" variant="ghost">
                    <Link to={`/spec-products?edit=${product.id}`} aria-label={`Sửa ${product.name}`}><PencilLine aria-hidden className="hidden @2xl:block" /> Sửa</Link>
                  </Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={`Xóa ${product.name}`} onClick={() => onDelete(product)}>
                    <Trash2 aria-hidden className="hidden @2xl:block" /> Xóa
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
