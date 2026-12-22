'use client';

import { ProtectedRoute } from '@/app/_shared/route-guards';
import { SpecVerify } from './SpecVerify';

export default function SpecVerifyPage() {
  return (
    <ProtectedRoute requiredRole="customer">
      <SpecVerify />
    </ProtectedRoute>
  );
}
