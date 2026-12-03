import { useState } from 'react'
import Hero from '../components/Hero'
import HomeTables from '../components/home/HomeTables'

/**
 * Home: the hero ("Ce soir, cuisine …"), then, like the mobile app, the
 * search, the featured tables and every table with its filters. Clicking the
 * cuisine in the hero filters the tables; the footer comes from the layout.
 */
export default function Home() {
  const [pick, setPick] = useState<{ cuisine: string | null; at: number } | null>(null)
  return (
    <>
      <Hero
        onPickCuisine={cuisine => setPick({ cuisine, at: Date.now() })}
        onFind={() => setPick({ cuisine: null, at: Date.now() })}
      />
      <HomeTables pick={pick} />
    </>
  )
}
