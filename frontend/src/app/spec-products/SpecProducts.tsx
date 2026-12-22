'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { Layout } from '@/app/components/Layout';
import { ConfirmDialog } from '@/app/components/admin/ConfirmDialog';
import { Button } from '@/app/components/ui/button';
import { useDeleteSpecProduct, useSpecProduct, useSpecProductList } from '@/hooks/queries/useSpecProductStore';
import { Link, useNavigate } from '@/lib/next-router-compat';
import { SPEC_PRODUCT_GROUPS, type SpecProductItem } from '@/services/specProductService';
import { ProductDetail } from './ProductDetail';
import { ProductForm } from './ProductForm';
import { ProductList, type ProductFilter } from './ProductList';
import { describeProductError, isNotFound } from './formRules';

const LIST_PATH = '/spec-products';

/**
 * Bốn màn hình trên cùng một đường dẫn, để nút quay lại của trình duyệt dùng được:
 * danh sách, ?new=1 (thêm), ?edit=<id> (sửa), ?id=<id> (xem tài liệu).
 */
export function SpecProducts() {
  const navigate = useNavigate();
  const searchParams = useSearchParams();
  const isAdding = searchParams.get('new') === '1';
  const isFromVerify = searchParams.get('from') === 'verify';
  const editId = isAdding ? '' : searchParams.get('edit') ?? '';
  const productId = isAdding ? '' : editId || (searchParams.get('id') ?? '');

  const list = useSpecProductList();
  const product = useSpecProduct(productId);
  const deletion = useDeleteSpecProduct();
  const [filter, setFilter] = useState<ProductFilter>({ search: '', group: '' });
  const [deleting, setDeleting] = useState<SpecProductItem | null>(null);

  const groups = list.data?.groups ?? SPEC_PRODUCT_GROUPS;
  const isEditing = Boolean(editId) && !product.data?.builtIn;
  const isViewing = Boolean(productId) && !isEditing;
  const name = product.data?.name ?? list.data?.items.find(item => item.id === productId)?.name;
  const title = getTitle();

  // Đổi màn hình thì đưa con trỏ bàn phím về tiêu đề, không để rơi lại đầu trang.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const screen = `${isAdding}|${isEditing}|${productId}`;
  const lastScreenRef = useRef(screen);
  useEffect(() => {
    if (lastScreenRef.current === screen) return;
    lastScreenRef.current = screen;
    headingRef.current?.focus({ preventScroll: true });
  }, [screen]);

  function getTitle() {
    if (isAdding) return 'Thêm sản phẩm';
    if (isEditing) return name ? `Sửa ${name}` : 'Sửa sản phẩm';
    if (isViewing) return name ?? 'Sản phẩm đối chiếu';
    return 'Sản phẩm đối chiếu';
  }

  const handleSaved = (saved: SpecProductItem) => {
    toast.success(`Đã lưu ${saved.name}`);
    navigate(isAdding && isFromVerify ? `/verify?productId=${saved.id}` : `${LIST_PATH}?id=${saved.id}`, { replace: true });
  };

  const handleCancel = () => {
    if (isEditing) navigate(`${LIST_PATH}?id=${productId}`, { replace: true });
    // Quay lại đúng địa chỉ cũ thì trang Kiểm chứng mới mở lại được bài đang chọn.
    else if (isFromVerify && window.history.length > 1) navigate(-1);
    else navigate(isFromVerify ? '/verify' : LIST_PATH, { replace: true });
  };

  const handleDelete = () => {
    if (!deleting) return;
    deletion.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(`Đã xóa ${deleting.name}`);
        if (productId) navigate(LIST_PATH, { replace: true });
      },
      onError: error => toast.error(describeProductError(error)),
      onSettled: () => setDeleting(null),
    });
  };

  return (
    <Layout>
      <div className="mx-auto max-w-[1450px] p-4 md:p-7 lg:p-9">
        <div className="mb-6 border-b border-border pb-5">
          {isViewing && (
            <Link to={LIST_PATH} className="mb-3 inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <ArrowLeft aria-hidden className="h-4 w-4" /> Tất cả sản phẩm
            </Link>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <h1 ref={headingRef} tabIndex={-1} className="studio-page-title min-w-0 break-words text-foreground outline-none">{title}</h1>
            {!isAdding && !productId && (
              <Button asChild>
                <Link to={`${LIST_PATH}?new=1`}><Plus aria-hidden /> Thêm sản phẩm</Link>
              </Button>
            )}
          </div>
          {!productId && (
            <div className="mt-3 max-w-[75ch] space-y-1 text-sm leading-7">
              {!isAdding && <p className="text-muted-foreground">Mỗi sản phẩm ở đây kèm trang thông số của hãng, dùng để so từng con số trong quảng cáo.</p>}
              <p className="text-foreground">
                Hiện chỉ hỗ trợ điện thoại, tai nghe và đồng hồ. Sản phẩm bạn tự thêm có thể hay ra “Chưa đủ thông tin” hơn sản phẩm có sẵn, vì mỗi hãng viết điều kiện một kiểu.
              </p>
            </div>
          )}
        </div>

        <div className="@container">{renderScreen()}</div>
      </div>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={`Xóa ${deleting?.name ?? 'sản phẩm'}?`}
        description="Tài liệu bạn đã thêm cho sản phẩm này sẽ mất và không lấy lại được."
        confirmLabel="Xóa"
        loading={deletion.isPending}
      />
    </Layout>
  );

  function renderScreen() {
    if (isAdding) return <ProductForm key="new" groups={groups} onSaved={handleSaved} onCancel={handleCancel} />;

    if (!productId) {
      return <ProductList list={list} groups={groups} filter={filter} onFilterChange={setFilter} onDelete={setDeleting} />;
    }

    if (product.isError && (!product.data || isNotFound(product.error))) {
      return (
        <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm leading-relaxed">
          <p className="font-semibold text-destructive">Không mở được sản phẩm này</p>
          <p className="mt-1 text-foreground">{describeProductError(product.error)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!isNotFound(product.error) && <Button type="button" size="sm" onClick={() => product.refetch()}>Tải lại</Button>}
            <Button asChild size="sm" variant="outline"><Link to={LIST_PATH}>Về danh sách</Link></Button>
          </div>
        </div>
      );
    }

    if (!product.data) return <p role="status" className="text-sm text-muted-foreground">Đang mở sản phẩm...</p>;

    if (isEditing) {
      return <ProductForm key={productId} product={product.data} groups={groups} onSaved={handleSaved} onCancel={handleCancel} />;
    }

    return <ProductDetail product={product.data} groups={groups} onDelete={() => setDeleting(product.data)} />;
  }
}
