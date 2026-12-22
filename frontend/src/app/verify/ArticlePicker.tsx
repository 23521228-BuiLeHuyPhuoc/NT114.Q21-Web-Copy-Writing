import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { useContents } from '@/hooks/queries/useContents';
import { contentExcerpt } from '@/lib/contentTitle';

const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 300;
const SEARCH_MAX_LENGTH = 120; // giới hạn của API danh sách bài

interface Props {
  onSelect: (contentId: string) => void;
  onEnterText: () => void;
}

export function ArticlePicker({ onSelect, onEnterText }: Props) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [pageCount, setPageCount] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(input.trim());
      setPageCount(1);
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [input]);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Tìm bài đã tạo"
          placeholder="Tìm theo tiêu đề hoặc nội dung"
          className="h-11 pl-9"
          maxLength={SEARCH_MAX_LENGTH}
          value={input}
          onChange={event => setInput(event.target.value)}
        />
      </div>
      <div className="max-h-96 overflow-y-auto rounded-md border border-border">
        {Array.from({ length: pageCount }, (_, index) => (
          <ArticlePage
            key={`${search}|${index}`}
            page={index + 1}
            search={search}
            isLast={index === pageCount - 1}
            onSelect={onSelect}
            onEnterText={onEnterText}
            onMore={() => setPageCount(count => count + 1)}
          />
        ))}
      </div>
    </div>
  );
}

interface PageProps extends Props {
  page: number;
  search: string;
  isLast: boolean;
  onMore: () => void;
}

// Mỗi trang tự tải, nên thư viện vài trăm bài vẫn mở nhanh và "Xem thêm" không tải lại các trang trước.
function ArticlePage({ page, search, isLast, onSelect, onEnterText, onMore }: PageProps) {
  const { data: contents, isError, refetch } = useContents({ page, limit: PAGE_SIZE, search: search || undefined });

  if (isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
        <p>Không tải được danh sách bài.</p>
        <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>Tải lại</Button>
      </div>
    );
  }

  if (!contents) return <p role="status" className="p-4 text-sm text-muted-foreground">Đang tải danh sách bài...</p>;

  if (contents.length === 0 && page === 1) {
    return (
      <div className="p-4 text-sm leading-relaxed">
        <p className="text-foreground">{search ? `Không có bài nào khớp với “${search}”.` : 'Bạn chưa có bài nào trong thư viện.'}</p>
        {!search && (
          <Button type="button" size="sm" variant="outline" className="mt-3" onClick={onEnterText}>Tự nhập quảng cáo</Button>
        )}
      </div>
    );
  }

  return (
    <>
      <ul className="divide-y divide-border [&:not(:first-child)]:border-t [&:not(:first-child)]:border-border">
        {contents.map(content => (
          <li key={content.id}>
            <button
              type="button"
              className="block w-full px-3 py-2.5 text-left outline-none hover:bg-surface-muted focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
              onClick={() => onSelect(content.id)}
            >
              <span className="line-clamp-2 break-words text-sm font-semibold leading-snug text-foreground">{content.title}</span>
              <span className="mt-0.5 line-clamp-1 break-all text-xs font-normal leading-relaxed text-muted-foreground">
                {[content.createdAt, contentExcerpt(content.content, 120)].filter(Boolean).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {isLast && contents.length === PAGE_SIZE && (
        <div className="border-t border-border p-2">
          <Button type="button" size="sm" variant="ghost" className="w-full" onClick={onMore}>Xem thêm bài</Button>
        </div>
      )}
    </>
  );
}
