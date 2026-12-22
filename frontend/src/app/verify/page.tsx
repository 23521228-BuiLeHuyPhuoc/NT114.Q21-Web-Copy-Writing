'use client';

import { Suspense } from 'react';
import { ProtectedRoute } from '@/app/_shared/route-guards';
import { SpecVerify } from './SpecVerify';

export default function SpecVerifyPage() {
  return (
    <ProtectedRoute requiredRole="customer">
      <Suspense>
        <SpecVerify />
      </Suspense>
    </ProtectedRoute>
  );
}
