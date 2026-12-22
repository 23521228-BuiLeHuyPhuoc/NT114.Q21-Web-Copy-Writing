'use client';

import { ProtectedRoute } from '@/app/_shared/route-guards';
import { SpecProducts } from './SpecProducts';

export default function SpecProductsPage() {
  return (
    <ProtectedRoute requiredRole="customer">
      <SpecProducts />
    </ProtectedRoute>
  );
}
