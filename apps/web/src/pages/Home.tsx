import Hero from '../components/Hero'
import HomeTables from '../components/home/HomeTables'

/**
 * Home: the site's navbar and hero carousel as they are, then (like the
 * mobile app) the search, the table of the week and every table with its
 * filters. The footer comes from the layout.
 */
export default function Home() {
  return (
    <>
      <Hero />
      <HomeTables />
    </>
  )
}
