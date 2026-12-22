import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { contentKeys } from '@/hooks/queries/useContents';
import { specProductService, type SpecProductPayload } from '@/services/specProductService';

export const specProductKeys = {
  all: ['spec-products'] as const,
  list: () => [...specProductKeys.all, 'list'] as const,
  detail: (id: string) => [...specProductKeys.all, 'detail', id] as const,
};

/**
 * Trang Kiểm chứng giữ một danh sách riêng và đang không mở, nên phải ép tải lại ngay ("all").
 * Nếu không, mở trang đó sẽ thấy danh sách cũ và chưa chọn được sản phẩm vừa thêm.
 */
function reloadLists(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: specProductKeys.list() }),
    queryClient.invalidateQueries({ queryKey: contentKeys.specProducts(), refetchType: 'all' }),
  ]);
}

export function useSpecProductList() {
  return useQuery({ queryKey: specProductKeys.list(), queryFn: specProductService.list, retry: false });
}

export function useSpecProduct(id: string) {
  return useQuery({
    queryKey: specProductKeys.detail(id),
    queryFn: () => specProductService.get(id),
    enabled: !!id,
    retry: false,
  });
}

export function usePreviewSpecDocument() {
  return useMutation({
    mutationFn: ({ group, text }: { group: string; text: string }) => specProductService.preview(group, text),
  });
}

type SaveInput = { id?: undefined; changes: SpecProductPayload } | { id: string; changes: Partial<SpecProductPayload> };

/** Thêm mới, hoặc sửa khi có id. Chỉ xong khi các danh sách đã tải lại. */
export function useSaveSpecProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveInput) => (
      input.id === undefined
        ? specProductService.create(input.changes)
        : specProductService.update(input.id, input.changes)
    ),
    onSuccess: product => Promise.all([
      reloadLists(queryClient),
      queryClient.invalidateQueries({ queryKey: specProductKeys.detail(product.id) }),
    ]),
  });
}

export function useDeleteSpecProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => specProductService.remove(id),
    // Cả khi lỗi: có thể sản phẩm đã bị xóa ở một thẻ khác.
    onSettled: (_result, _error, id) => Promise.all([
      reloadLists(queryClient),
      // Trang của sản phẩm vừa xóa có thể còn mở, tải lại ngay chỉ nhận lỗi 404.
      queryClient.invalidateQueries({ queryKey: specProductKeys.detail(id), refetchType: 'none' }),
    ]),
  });
}
