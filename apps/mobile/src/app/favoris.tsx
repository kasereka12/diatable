import { ActivityIndicator, FlatList, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/auth/SessionProvider'
import { useFavoriteRestaurants } from '@/features/favorites/useFavorites'
import { RestaurantCard } from '@/features/restaurants/RestaurantCard'
import { layout, makeStyles, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Heart } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'

/** The tables the user liked (heart on a table's page). */
export default function FavoritesScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session } = useSession()
  const favorites = useFavoriteRestaurants()

  if (!session) return <Redirect href="/connexion" />

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.account.favorites')} />
      {favorites.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : (
        <FlatList
          data={favorites.data ?? []}
          keyExtractor={r => r.id}
          renderItem={({ item }) => <View style={styles.item}><RestaurantCard restaurant={item} /></View>}
          contentContainerStyle={styles.content}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.badge}><Icon icon={Heart} size="lg" color="inkSecondary" /></View>
              <Text variant="title" align="center">{t('mobile.account.favorites_empty_title')}</Text>
              <Text variant="body" color="inkMuted" align="center">{t('mobile.account.favorites_empty_body')}</Text>
              <Button block={false} label={t('mobile.cart.browse')} onPress={() => router.dismissTo('/')} />
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: space[10] },
  content: { paddingTop: space[3], paddingBottom: space[10] },
  item: { paddingHorizontal: layout.gutter, marginBottom: space[6] },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[8], paddingTop: space[10] },
  badge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
