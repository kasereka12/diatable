import { ActivityIndicator, Alert, FlatList, RefreshControl, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchRestaurantListing, queryKeys, type ReviewWithAuthor } from '@diatable/core'
import { formatRating } from '@/features/home/format'
import { Stars } from '@/features/reviews/Stars'
import { useMyReview, useReviews } from '@/features/reviews/useReviews'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Star } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { usePullRefresh } from '@/lib/usePullRefresh'

/**
 * A table's reviews: average and count, the user's own review (edit /
 * delete) or a "Write a review" button, then every review, newest first.
 */
export default function ReviewsScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const { id } = useLocalSearchParams<{ id: string }>()
  const listing = useQuery({ queryKey: queryKeys.vendeurListing(id), queryFn: () => fetchRestaurantListing(supabase, id), enabled: !!id })
  const reviews = useReviews(id)
  const pull = usePullRefresh(reviews.refetch)
  const mine = useMyReview(id)

  const r = listing.data
  const isOwner = !!r && !!mine.userId && r.owner_id === mine.userId
  const all = reviews.data?.pages.flatMap(p => p.data) ?? []
  const count = reviews.data?.pages[0]?.count ?? 0
  const others = all.filter(rv => rv.user_id !== mine.userId)

  const onWrite = () => {
    if (!mine.signedIn) {
      Alert.alert(t('mobile.reviews.title'), t('mobile.reviews.sign_in'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('mobile.profile.sign_in_cta'), onPress: () => router.push('/connexion') },
      ])
      return
    }
    router.push({ pathname: '/avis/ecrire', params: { id } })
  }

  const onDelete = () => {
    Alert.alert(t('mobile.reviews.delete_confirm_title'), t('mobile.reviews.delete_confirm_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => mine.remove.mutate(undefined, { onError: () => Alert.alert(t('mobile.reviews.title'), t('mobile.reviews.save_error')) }) },
    ])
  }

  const header = (
    <View style={styles.top}>
      {r && r.reviews > 0 && r.rating != null ? (
        <View style={styles.summary}>
          <Text variant="display" tabular>{formatRating(r.rating, i18n.language)}</Text>
          <View style={styles.summaryText}>
            <Stars value={Math.round(r.rating)} size={16} />
            <Text variant="meta" color="inkMuted">{t('mobile.reviews.count', { count: r.reviews })}</Text>
          </View>
        </View>
      ) : null}

      {mine.review.data ? (
        <View style={styles.mine}>
          <Text variant="label" color="accent">{t('mobile.reviews.mine')}</Text>
          <ReviewBody rating={mine.review.data.rating} text={mine.review.data.text} date={mine.review.data.created_at} />
          <View style={styles.mineActions}>
            <Button variant="secondary" block={false} label={t('mobile.reviews.edit')} onPress={onWrite} />
            <Button variant="quiet" block={false} label={t('mobile.reviews.delete')} loading={mine.remove.isPending} onPress={onDelete} />
          </View>
        </View>
      ) : !isOwner && !mine.review.isLoading ? (
        <Button icon={Star} label={t('mobile.reviews.write')} onPress={onWrite} />
      ) : null}
    </View>
  )

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={r ? `${t('mobile.reviews.title')} · ${r.name.trim()}` : t('mobile.reviews.title')} />
      {reviews.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : reviews.isError && !reviews.data ? (
        <View style={styles.empty}>
          <Text variant="title" align="center">{t('mobile.reviews.error')}</Text>
          <Button block={false} label={t('mobile.home.retry')} onPress={() => void reviews.refetch()} />
        </View>
      ) : (
        <FlatList
          data={others}
          keyExtractor={rv => rv.id}
          ListHeaderComponent={header}
          renderItem={({ item }) => <ReviewRow review={item} />}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          contentContainerStyle={styles.content}
          onEndReached={() => { if (reviews.hasNextPage && !reviews.isFetchingNextPage) void reviews.fetchNextPage() }}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
          ListFooterComponent={reviews.isFetchingNextPage ? <ActivityIndicator color={colors.accent} style={styles.more} /> : undefined}
          ListEmptyComponent={count === 0 ? (
            <View style={styles.empty}>
              <Text variant="title" align="center">{t('mobile.reviews.none_title')}</Text>
              <Text variant="body" color="inkMuted" align="center">{t('mobile.reviews.none_body')}</Text>
            </View>
          ) : undefined}
        />
      )}
    </SafeAreaView>
  )
}

function ReviewRow({ review }: { review: ReviewWithAuthor }) {
  const styles = useStyles()
  return (
    <View style={styles.row}>
      <View style={styles.author}>
        <View style={styles.avatar}><Text variant="label" color="inkSecondary">{review.initials}</Text></View>
        <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>{review.name}</Text>
      </View>
      <ReviewBody rating={review.rating} text={review.text} date={review.created_at} />
    </View>
  )
}

function ReviewBody({ rating, text, date }: { rating: number; text: string | null; date: string }) {
  const styles = useStyles()
  const { i18n } = useTranslation()
  const when = new Date(date).toLocaleDateString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <View style={styles.body}>
      <View style={styles.author}>
        <Stars value={rating} />
        <Text variant="caption" color="inkMuted">{when}</Text>
      </View>
      {text?.trim() ? <Text variant="body" color="inkSecondary">{text.trim()}</Text> : null}
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: space[10] },
  content: { paddingHorizontal: layout.gutter, paddingBottom: space[10], flexGrow: 1 },
  top: { gap: space[4], paddingTop: space[3], paddingBottom: space[4] },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  summaryText: { gap: 4 },
  mine: { borderRadius: radii.lg, backgroundColor: colors.surface, padding: space[4], gap: space[2] },
  mineActions: { flexDirection: 'row', gap: space[2], marginTop: space[1] },
  row: { paddingVertical: space[4], gap: space[2] },
  author: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  body: { gap: space[1] },
  flex: { flex: 1 },
  divider: { height: 1, backgroundColor: colors.line },
  more: { marginVertical: space[4] },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[6], paddingTop: space[8] },
}))
