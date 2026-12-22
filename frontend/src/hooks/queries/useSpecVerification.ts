import { useMutation, useMutationState, useQueryClient, type MutationState } from '@tanstack/react-query';
import { contentKeys } from '@/hooks/queries/useContents';
import { contentService, type SpecVerification, type UiContent } from '@/services/contentService';
import { specVerificationService } from '@/services/specVerificationService';

// Lượt kiểm nằm trong bộ nhớ chung của React Query và luôn gắn với bài đã gửi đi, nên chuyển bài
// hay rời trang giữa chừng thì kết quả về muộn vẫn chỉ thuộc về bài đó.
const RUN_LIFETIME_MS = 30 * 60 * 1000;

const SAVED_KEY = ['spec-verification', 'saved'] as const;
const textKey = (ownerId: string) => ['spec-verification', 'text', ownerId] as const;

interface SavedVariables {
  id: string;
  productId: string;
}

interface TextVariables {
  text: string;
  productId: string;
}

type Run<TVariables> = MutationState<SpecVerification, Error, TVariables>;

export interface SpecRunStatus {
  isPending: boolean;
  /** Mốc bắt đầu của lượt đang chạy. */
  startedAt: number;
  /** Sản phẩm của lượt gần nhất. */
  productId: string;
  error: Error | null;
}

function toStatus(run?: Run<{ productId: string }>): SpecRunStatus {
  return {
    isPending: run?.status === 'pending',
    startedAt: run?.submittedAt ?? 0,
    productId: run?.variables?.productId ?? '',
    error: run?.status === 'error' ? run.error : null,
  };
}

/** Kiểm bài đã tạo. Kết quả lưu cùng bài, đọc lại qua `useContent(id).data.specVerification`. */
export function useSavedSpecVerification(id: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationKey: SAVED_KEY,
    mutationFn: ({ id: contentId, productId }: SavedVariables) => contentService.verifySpecs(contentId, productId),
    networkMode: 'always',
    gcTime: RUN_LIFETIME_MS,
    onSuccess: (specVerification, variables) => {
      queryClient.setQueryData<UiContent>(contentKeys.detail(variables.id), content => content && { ...content, specVerification });
    },
    // Lỗi cũng tải lại bài: máy chủ không lưu kết quả khi bài đã bị sửa ở nơi khác trong lúc chờ.
    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: contentKeys.detail(variables.id) });
    },
  });
  const runs = useMutationState({
    filters: { mutationKey: SAVED_KEY },
    select: item => item.state as Run<SavedVariables>,
  });

  const verify = (productId: string) => {
    // Hỏi thẳng bộ nhớ chung: hai lần bấm liền nhau có thể tới trước khi giao diện vẽ lại.
    const isRunning = queryClient.isMutating({
      mutationKey: SAVED_KEY,
      predicate: item => (item.state.variables as SavedVariables | undefined)?.id === id,
    }) > 0;
    if (id && !isRunning) mutation.mutate({ id, productId });
  };

  return { ...toStatus(runs.filter(run => run.variables?.id === id).at(-1)), verify };
}

/** Kiểm văn bản tự nhập. `checked` là lượt có kết quả gần nhất, kèm đúng văn bản đã gửi đi. */
export function useTextSpecVerification(ownerId: string) {
  const queryClient = useQueryClient();
  const mutationKey = textKey(ownerId);
  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ text, productId }: TextVariables) => specVerificationService.verifyText(text, productId),
    networkMode: 'always',
    gcTime: RUN_LIFETIME_MS,
  });
  const runs = useMutationState({
    filters: { mutationKey },
    select: item => item.state as Run<TextVariables>,
  });
  const lastChecked = runs.filter(run => run.status === 'success').at(-1);

  const verify = (text: string, productId: string) => {
    if (queryClient.isMutating({ mutationKey }) === 0) mutation.mutate({ text, productId });
  };

  return {
    ...toStatus(runs.at(-1)),
    checked: lastChecked?.data && lastChecked.variables
      ? { verification: lastChecked.data, ...lastChecked.variables }
      : null,
    verify,
  };
}
