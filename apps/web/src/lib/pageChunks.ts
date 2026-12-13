/**
 * Code of the pages loaded on demand (React.lazy in App.tsx). Kept here so
 * the same import can be started early (lib/prefetch): the browser then has
 * the file when the page opens.
 */
export const pageChunks = {
  profile:         () => import('../pages/Profile'),
  vendorDashboard: () => import('../pages/VendorDashboard'),
  adminDashboard:  () => import('../pages/AdminDashboard'),
  driverDashboard: () => import('../pages/DriverDashboard'),
  checkout:        () => import('../pages/Checkout'),
  orderTracking:   () => import('../pages/OrderTracking'),
  messages:        () => import('../pages/Messages'),
}

export type PageChunk = keyof typeof pageChunks
