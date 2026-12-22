import { ChevronDown, CircleCheck, TriangleAlert } from 'lucide-react';
import { CHECKABLE_SPECS } from '@/app/components/spec/specLabels';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/app/components/ui/collapsible';
import type { SpecDocumentPreview } from '@/services/specProductService';
import { PassageList } from './PassageList';
import { formatNumber } from './formRules';

interface Props {
  /** Kết quả đọc thử của đúng nội dung đang có trên form. */
  preview: SpecDocumentPreview | null;
  isReading: boolean;
  /** Đã xem trước nhưng sau đó người dùng sửa nội dung. */
  isOutdated: boolean;
  /** Khi sửa mà chưa đổi tài liệu: số đoạn đang lưu. */
  savedPassageCount?: number;
}

export function ProductPreview({ preview, isReading, isOutdated, savedPassageCount }: Props) {
  return (
    <section aria-labelledby="product-preview" className={`rounded-md border p-4 text-sm leading-relaxed @xl:p-5 ${preview ? 'border-border bg-card' : 'border-dashed border-border'}`}>
      <h2 id="product-preview" className="text-base font-semibold text-foreground">Xem trước tài liệu</h2>
      <p role="status" className="sr-only">
        {isReading ? 'Đang đọc tài liệu.' : preview ? `Đã đọc được ${preview.passageCount} đoạn, nhận ra ${preview.detectedSpecs.length} thông số.` : ''}
      </p>
      {preview ? <Result preview={preview} /> : <p className="mt-1 text-muted-foreground">{getHint()}</p>}
    </section>
  );

  function getHint() {
    if (isReading) return 'Đang đọc tài liệu...';
    if (isOutdated) return 'Bạn đã sửa nội dung sau lần xem trước. Bấm “Xem trước” để đọc lại.';
    if (savedPassageCount !== undefined) return `Tài liệu đang lưu có ${formatNumber(savedPassageCount)} đoạn. Nếu bạn sửa nội dung, hãy xem trước lại rồi lưu.`;
    return `Dán nội dung rồi bấm “Xem trước” để biết hệ thống đọc được thông số nào. Kiểm được ${CHECKABLE_SPECS}. Bước này chưa lưu gì.`;
  }
}

function Result({ preview: { passages, passageCount, detectedSpecs, warnings } }: { preview: SpecDocumentPreview }) {
  return (
    <div className="mt-1 space-y-4">
      <p className="text-muted-foreground">Đọc được {formatNumber(passageCount)} đoạn.</p>

      {detectedSpecs.length > 0 && (
        <div>
          <h3 className="font-sans text-sm font-semibold text-foreground">Thông số nhận ra</h3>
          <ul className="mt-2 space-y-1.5">
            {detectedSpecs.map(spec => (
              <li key={spec.attribute} className="flex items-start gap-2">
                <CircleCheck aria-hidden className="mt-1 h-4 w-4 shrink-0 text-success" />
                <span className="min-w-0 break-words text-foreground">{spec.label}: <span className="font-semibold">{spec.sample}</span></span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(warnings.length > 0 || detectedSpecs.length === 0) && (
        <div className="flex items-start gap-2 rounded-md border border-warning/60 bg-warning/15 px-3 py-2.5 text-foreground">
          <TriangleAlert aria-hidden className="mt-1 h-4 w-4 shrink-0" />
          <div className="min-w-0 space-y-1.5">
            {detectedSpecs.length === 0 && <p className="font-semibold">Chưa nhận ra thông số nào</p>}
            {warnings.map(warning => <p key={warning}>{warning}</p>)}
            {detectedSpecs.length === 0 && passageCount > 0 && <p>Bạn vẫn lưu được, nhưng khi kiểm chứng sẽ hay ra “Chưa đủ thông tin”.</p>}
          </div>
        </div>
      )}

      {passages.length > 0 && (
        <Collapsible className="border-t border-border pt-2">
          <CollapsibleTrigger className="group flex min-h-10 w-full items-center justify-between gap-2 rounded-sm text-left font-semibold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            Xem các đoạn đã đọc
            <ChevronDown aria-hidden className="h-4 w-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div role="region" aria-label="Các đoạn đã đọc" tabIndex={0} className="mt-2 max-h-96 overflow-y-auto rounded-md border border-border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <PassageList passages={passages} />
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}
