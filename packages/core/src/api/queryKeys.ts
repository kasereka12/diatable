import type { RestaurantListingsFilters } from './restaurants'

type Id = string | null | undefined

// Centralised React Query keys (plain arrays, no React Query dependency here).
// Every key under ['vendeur', id] belongs to that restaurant, so invalidating
// queryKeys.vendeur(id) refreshes all of them.
export const queryKeys = {
  restaurantListings: (filters: RestaurantListingsFilters, page: number) =>
    ['restaurant-listings', filters, page] as const,
  /** All pages of a listing loaded one after another (infinite scroll). */
  restaurantListingsInfinite: (filters: RestaurantListingsFilters) =>
    ['restaurant-listings', filters, 'infinite'] as const,

  vendeurs: (cuisine: string | undefined) => ['vendeurs', { cuisine }] as const,

  vendeur:        (id: Id)               => ['vendeur', id] as const,
  vendeurDetail:  (id: Id)               => ['vendeur', id, 'detail'] as const,
  vendeurListing: (id: Id)               => ['vendeur', id, 'listing'] as const,
  vendeurPlats:   (id: Id)               => ['vendeur', id, 'plats'] as const,
  vendeurAvisAll: (id: Id)               => ['vendeur', id, 'avis'] as const,
  vendeurAvis:    (id: Id, page: number) => ['vendeur', id, 'avis', page] as const,
  myReview:       (id: Id, userId: Id)   => ['vendeur', id, 'myReview', userId] as const,

  profile:        (userId: Id)           => ['profile', userId] as const,
  favorites:      (userId: Id)           => ['favorites', userId] as const,
  favoriteIds:    (userId: Id)           => ['favorites', userId, 'ids'] as const,
  order:          (orderId: Id)          => ['orders', 'detail', orderId] as const,
  myOrders:       (userId: Id)           => ['orders', userId] as const,
  deliveryPricing: ()                    => ['delivery-pricing'] as const,
  deliveryTimeSlots: ()                  => ['delivery-pricing', 'slots'] as const,

  conversations:  (userId: Id)           => ['messaging', userId, 'conversations'] as const,
  conversation:   (convId: Id)           => ['messaging', 'conversation', convId] as const,
  messages:       (convId: Id)           => ['messaging', 'conversation', convId, 'messages'] as const,
  unreadMessages: (userId: Id)           => ['messaging', userId, 'unread'] as const,

  notifications:  (userId: Id)           => ['notifications', userId] as const,

  driver:         (userId: Id)           => ['driver', userId] as const,
  driverRuns:     (driverId: Id)         => ['driver', 'runs', driverId] as const,
  driverOffers:   (driverId: Id)         => ['driver', 'offers', driverId] as const,
  /** Partner trust (identity, deposit, rules): one tree per user and role. */
  partner:        (userId: Id, role: string) => ['partner', userId, role] as const,
  partnerPart:    (userId: Id, role: string, part: string) => ['partner', userId, role, part] as const,
  depositAccounts: () => ['deposit-accounts'] as const,
}
