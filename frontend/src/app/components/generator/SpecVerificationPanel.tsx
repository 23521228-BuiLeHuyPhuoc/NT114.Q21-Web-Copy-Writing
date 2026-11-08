import { useState } from 'react';
import type { SpecLabel, SpecVerification } from '@/services/contentService';

// Màu chỉ hỗ trợ; tên nhãn luôn hiển thị bằng chữ.
const LABEL_META: Record<SpecLabel, { text: string; className: string }> = {
  DUNG: { text: 'Đúng', className: 'border-success/40 bg-success/10 text-success' },
  SAI: { text: 'Sai', className: 'border-destructive/40 bg-destructive/10 text-destructive' },
  LECH: { text: 'Lệch điều kiện', className: 'border-orange-500/50 bg-orange-500/15 text-orange-700' },
  CHUA_DU: { text: 'Chưa đủ thông tin', className: 'border-border bg-muted text-muted-foreground' },
};

function getLabelMeta(label: string) {
  return LABEL_META[label as SpecLabel] || LABEL_META.CHUA_DU;
}

function formatVerifiedAt(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('vi-VN');
}

interface Props {
  verification: SpecVerification;
}

export function SpecVerificationPanel({ verification }: Props) {
  const [openRows, setOpenRows] = useState<Record<number, boolean>>({});
  const { results } = verification;
  const counts = results.reduce<Record<string, number>>((acc, item) => {
    acc[item.label] = (acc[item.label] || 0) + 1;
    return acc;
  }, {});

  return (
    <section aria-label="Kết quả kiểm chứng thông số" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-foreground">Kiểm chứng thông số</h3>
        <span className="text-xs text-muted-foreground">
          Mẫu: {verification.productId}
          {verification.verifiedAt ? ` · ${formatVerifiedAt(verification.verifiedAt)}` : ''}
        </span>
      </div>

      {results.length === 0 ? (
        <p className="text-sm text-muted-foreground">Không tìm thấy tuyên bố thông số nào trong bài.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-xs">
            {(Object.keys(LABEL_META) as SpecLabel[]).filter(label => counts[label]).map(label => (
              <span key={label} className={`border px-2 py-0.5 font-bold ${LABEL_META[label].className}`}>
                {LABEL_META[label].text}: {counts[label]}
              </span>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-foreground text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Tuyên bố</th>
                  <th className="py-2 pr-3 font-semibold">Kết quả</th>
                  <th className="py-2 font-semibold">Nguồn và lý do</th>
                </tr>
              </thead>
              <tbody>
                {results.map((item, index) => {
                  const meta = getLabelMeta(item.label);
                  const isOpen = Boolean(openRows[index]);
                  return (
                    <tr key={index} className="border-b border-border align-top">
                      <td className="py-2 pr-3">
                        <p className="text-foreground">{item.claim}</p>
                        {isOpen && (
                          <div className="mt-2 space-y-2 border-l-2 border-primary bg-muted/40 p-3 text-xs">
                            <p><span className="font-semibold">Lý do:</span> {item.reason || 'Không có'}</p>
                            {item.quote && <p><span className="font-semibold">Trích:</span> {item.quote}</p>}
                            <div>
                              <p className="font-semibold">Đoạn nguồn chính hãng:</p>
                              {item.sources.length === 0 ? (
                                <p className="text-muted-foreground">Không có đoạn nguồn.</p>
                              ) : (
                                <ul className="mt-1 space-y-1">
                                  {item.sources.map(source => (
                                    <li key={source.id} className="text-foreground/80">
                                      <span className="text-muted-foreground">[{source.id}]</span> {source.text}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        <span className={`inline-block whitespace-nowrap border px-2 py-0.5 text-xs font-bold ${meta.className}`}>
                          {meta.text}
                        </span>
                      </td>
                      <td className="py-2">
                        <button
                          type="button"
                          className="text-xs font-medium text-primary underline underline-offset-2"
                          aria-expanded={isOpen}
                          onClick={() => setOpenRows(prev => ({ ...prev, [index]: !prev[index] }))}
                        >
                          {isOpen ? 'Ẩn nguồn và lý do' : 'Xem nguồn và lý do'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
