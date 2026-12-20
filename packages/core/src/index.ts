// Public entry point of @diatable/core.
// Consumed as TypeScript source (no build step): Vite compiles it for the web, Metro will for mobile.

// Types (Supabase schema + derived app types)
export * from './types/supabase'

// Validation (zod schemas + error flattening)
export * from './validation/schemas'
export * from './validation/password'

// Pure utilities
export * from './utils/scheduleParser'
export * from './utils/deliverySlots'
export * from './utils/dishInfo'
export * from './utils/orderSteps'
export * from './utils/liveEta'
export * from './config/origins'
export * from './utils/geo'
export * from './utils/searchTerm'
export * from './utils/prepTime'

// Supabase access (injectable: no env, no singleton)
export * from './api/client'
export * from './api/edge'

// Data loaders (client injected) + React Query keys
export * from './api/restaurants'
export * from './api/profiles'
export * from './api/favorites'
export * from './api/orders'
export * from './api/delivery'
export * from './api/messaging'
export * from './api/reviews'
export * from './api/notifications'
export * from './api/contact'
export * from './api/driver'
export * from './api/vendorApp'
export * from './api/driverReviews'
export * from './api/rendezvous'
export * from './api/partnerTrust'
export * from './config/partnerRules'
export * from './api/push'
export * from './api/queryKeys'

// Cart (pure reducer + totals)
export * from './cart/cart'

// Translations (fr / en resources for i18next)
export * from './i18n'

// Design tokens (raw values: colours, fonts, radii)
export * from './tokens'

// Shared content (FAQ)
export * from './content/faq'
export * from './content/legal'

// Where DiaTable delivers (Casablanca for now)
export * from './config/serviceArea'
export * from './config/phoneAuth'
export * from './api/growth'
