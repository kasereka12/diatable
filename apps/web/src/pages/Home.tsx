import { useState } from 'react'
import Hero from '../components/Hero'
import HomeTables, { type HomePick } from '../components/home/HomeTables'
import PartnerBand from '../components/home/PartnerBand'

/**
 * Home: the hero ("Ce soir, cuisine …"), then, like the mobile app, the
 * search, the featured tables and every table with its filters. Clicking the
 * cuisine in the hero filters the tables; the footer comes from the layout.
 */
export default function Home() {
  const [pick, setPick] = useState<HomePick | null>(null)
  return (
    <>
      <Hero
        onPickCuisine={cuisine => setPick({ cuisine, at: Date.now() })}
        onFind={search => setPick({ cuisine: null, search, at: Date.now() })}
      />
      <HomeTables pick={pick} />
      <PartnerBand />
    </>
  )
}
