import { useTranslation } from 'react-i18next'
import type { RestaurantWithPlan } from '@diatable/core'
import Hero from '../components/Hero'
import JoinBand from '../components/home/JoinBand'
import RestaurantMarquee from '../components/home/RestaurantMarquee'
import RestaurantRail from '../components/home/RestaurantRail'
import { useRestaurantListings } from '../hooks/useRestaurantListings'

const rated = (list: RestaurantWithPlan[]) => list.filter(r => r.reviews > 0 && r.rating != null)

/**
 * Home: hero, then tables scrolling by, rows for promotions, top rated and
 * home cooking (each hidden when empty), and the vendor / driver cards.
 * The footer comes from the layout.
 */
export default function Home() {
  const { t } = useTranslation()
  const all = useRestaurantListings({}, 0)
  const promo = useRestaurantListings({ promo: true }, 0)
  const top = useRestaurantListings({ sort: 'rating' }, 0)
  const homecook = useRestaurantListings({ type: 'homecook' }, 0)

  return (
    <>
      <Hero />
      <RestaurantMarquee restaurants={all.data?.data ?? []} />
      <RestaurantRail
        id="promo"
        label={t('home_page.promo_label')}
        title={t('home_page.promo_title')}
        subtitle={t('home_page.promo_sub')}
        restaurants={promo.data?.data ?? []}
        seeAllTo="/restaurants"
      />
      <RestaurantRail
        id="top"
        label={t('home_page.top_label')}
        title={t('home_page.top_title')}
        subtitle={t('home_page.top_sub')}
        restaurants={rated(top.data?.data ?? []).slice(0, 12)}
        loading={top.isPending}
        seeAllTo="/restaurants"
      />
      <RestaurantRail
        id="homecook"
        label={t('home_page.homecook_label')}
        title={t('home_page.homecook_title')}
        subtitle={t('home_page.homecook_sub')}
        restaurants={homecook.data?.data ?? []}
        seeAllTo="/home-chef"
      />
      <JoinBand />
    </>
  )
}
