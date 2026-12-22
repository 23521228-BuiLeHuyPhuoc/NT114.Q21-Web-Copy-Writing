import { useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Link } from '@/lib/next-router-compat';
import { Button } from '@/app/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/app/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/app/components/ui/popover';
import type { SpecProduct } from '@/services/contentService';
import { matchesProductSearch } from './detectProduct';

const GROUPS = [
  { id: 'dien_thoai', name: 'Điện thoại' },
  { id: 'tai_nghe', name: 'Tai nghe' },
  { id: 'dong_ho', name: 'Đồng hồ' },
];

interface Props {
  products: SpecProduct[];
  isLoading: boolean;
  isError: boolean;
  selected?: SpecProduct;
  /** Sản phẩm bài nhắc tới. */
  mentioned: SpecProduct | null;
  onSelect: (productId: string) => void;
  onRetry: () => void;
  onLeaveToAdd: () => void;
}

export function ProductPicker({ products, isLoading, isError, selected, mentioned, onSelect, onRetry, onLeaveToAdd }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const found = products.filter(product => matchesProductSearch(search, product));
  const groups = [
    ...GROUPS.map(group => ({ name: group.name, items: found.filter(product => product.group === group.id) })),
    { name: 'Khác', items: found.filter(product => !GROUPS.some(group => group.id === product.group)) },
  ].filter(group => group.items.length > 0);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) setSearch('');
  };

  return (
    <div className="space-y-2 text-sm">
      {isError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3">
          <p className="text-foreground">Không tải được danh sách sản phẩm.</p>
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>Tải lại</Button>
        </div>
      ) : (
        <Popover open={isOpen} onOpenChange={handleOpenChange}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={isOpen}
              aria-label={selected ? `Sản phẩm để so: ${selected.name}` : 'Chọn sản phẩm để so'}
              disabled={isLoading}
              className="h-11 w-full justify-between text-left hover:bg-card hover:text-foreground"
            >
              <span className={`truncate ${selected ? '' : 'font-normal text-muted-foreground'}`}>
                {isLoading ? 'Đang tải danh sách sản phẩm...' : selected?.name ?? 'Chọn sản phẩm'}
              </span>
              <ChevronsUpDown aria-hidden className="text-muted-foreground" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
            <Command shouldFilter={false} defaultValue={selected?.id} label="Tìm sản phẩm">
              <CommandInput value={search} onValueChange={setSearch} placeholder="Tìm theo tên hoặc hãng" />
              <CommandList>
                <CommandEmpty>Không có sản phẩm nào khớp.</CommandEmpty>
                {groups.map(group => (
                  <CommandGroup key={group.name} heading={group.name}>
                    {group.items.map(product => (
                      <CommandItem
                        key={product.id}
                        value={product.id}
                        className="min-h-10"
                        onSelect={() => {
                          onSelect(product.id);
                          setIsOpen(false);
                        }}
                      >
                        <span className="min-w-0 flex-1 break-words">{product.name}</span>
                        <span className="shrink-0 text-xs opacity-75">{product.brand}</span>
                        <Check aria-hidden className={product.id === selected?.id ? 'text-current' : 'invisible'} />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}

      {mentioned && selected?.id === mentioned.id && (
        <p className="text-muted-foreground">Bài có nhắc tới {mentioned.name}.</p>
      )}
      {mentioned && selected && selected.id !== mentioned.id && (
        <p className="text-foreground">
          Bài nhắc tới {mentioned.name}, khác với sản phẩm đang chọn.{' '}
          <button
            type="button"
            className="rounded-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onClick={() => onSelect(mentioned.id)}
          >
            Đổi sang {mentioned.name}
          </button>
        </p>
      )}

      <p className="text-muted-foreground">
        Chưa có sản phẩm này?{' '}
        <Link to="/spec-products?new=1&from=verify" onClick={onLeaveToAdd} className="rounded-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          Thêm từ tài liệu của hãng
        </Link>
      </p>
    </div>
  );
}
