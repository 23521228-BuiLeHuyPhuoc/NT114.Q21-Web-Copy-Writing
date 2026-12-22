import { useState } from 'react';
import type { SpecLabel, SpecVerification } from '@/services/contentService';
import { useSpecProducts } from '@/hooks/queries/useContents';
import { SpecResultItem } from '@/app/components/spec/SpecResultItem';
import { CHECKABLE_SPECS, LABEL_META, LABEL_ORDER, sortResults, toKnownLabel } from '@/app/components/spec/specLabels';

function formatVerifiedAt(value: string | null) {
  const date = new Date(value || '');
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(date);
}

interface Props {
  verification: SpecVerification;
}

export function SpecVerificationPanel({ verification }: Props) {
  // Kết quả mới thì bỏ bộ lọc và các phần đang mở của kết quả cũ.
  return <Results key={`${verification.productId}|${verification.verifiedAt}`} verification={verification} />;
}

function Results({ verification }: Props) {
  const [filter, setFilter] = useState<SpecLabel | null>(null);
  const products = useSpecProducts();
  const productName = products.data?.find(product => product.id === verification.productId)?.name;
  const verifiedAt = formatVerifiedAt(verification.verifiedAt);

  const results = sortResults(verification.results);
  const groups = LABEL_ORDER
    .map(label => ({ label, count: results.filter(item => toKnownLabel(item.label) === label).length }))
    .filter(group => group.count > 0);
  const visibleResults = filter ? results.filter(item => toKnownLabel(item.label) === filter) : results;

  return (
    <section aria-label="Kết quả kiểm chứng thông số" className="space-y-3">
      <div>
        <h3 className="font-semibold text-foreground">Kết quả kiểm chứng</h3>
        {(productName || verifiedAt) && (
          <p className="mt-0.5 text-sm text-muted-foreground">
            {[productName && `So với trang của hãng về ${productName}`, verifiedAt && `Kiểm lúc ${verifiedAt}`].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>

      {results.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-4 text-sm leading-relaxed">
          <p className="font-semibold text-foreground">Bài này không có thông số nào hệ thống kiểm được</p>
          <p className="mt-1 text-muted-foreground">Hệ thống kiểm được các câu có con số về {CHECKABLE_SPECS}.</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-foreground">
            <span className="font-semibold">{results.length} câu có thông số:</span>
            {groups.map(({ label, count }, index) => (
              <span key={label} className="inline-flex items-center">
                <button
                  type="button"
                  aria-pressed={filter === label}
                  title={`Chỉ xem câu ${LABEL_META[label].text.toLowerCase()}`}
                  className={`min-h-8 rounded-sm border px-2 text-sm font-semibold outline-none transition-shadow hover:ring-1 hover:ring-current focus-visible:ring-[3px] focus-visible:ring-ring/50 ${LABEL_META[label].className} ${filter === label ? 'ring-2 ring-current' : ''}`}
                  onClick={() => setFilter(current => (current === label ? null : label))}
                >
                  {count} {LABEL_META[label].text.toLowerCase()}
                </button>
                {index < groups.length - 1 ? ',' : '.'}
              </span>
            ))}
            {filter && (
              <button
                type="button"
                className="min-h-8 rounded-sm px-1 text-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                onClick={() => setFilter(null)}
              >
                Xem tất cả
              </button>
            )}
          </div>

          <ul className="space-y-3">
            {visibleResults.map(item => <SpecResultItem key={results.indexOf(item)} item={item} />)}
          </ul>
        </>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">Kết quả do hệ thống tự động đưa ra, bạn nên xem lại trước khi đăng.</p>
    </section>
  );
}
