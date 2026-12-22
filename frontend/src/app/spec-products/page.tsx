'use client';

import { Suspense } from 'react';
import { ProtectedRoute } from '@/app/_shared/route-guards';
import { SpecProducts } from './SpecProducts';

export default function SpecProductsPage() {
  return (
    <ProtectedRoute requiredRole="customer">
      <Suspense>
        <SpecProducts />
      </Suspense>
    </ProtectedRoute>
  );
}
