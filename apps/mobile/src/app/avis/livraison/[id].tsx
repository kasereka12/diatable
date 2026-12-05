import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  DRIVER_REVIEW_COMMENT_MAX,
  DRIVER_REVIEW_TAGS,
  fetchMyDriverReview,
  POSITIVE_DRIVER_TAGS,
  saveDriverReview,
  type DriverReviewTag,
} from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { useOrder } from '@/features/orders/useOrder'
import { Stars } from '@/features/reviews/Stars'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'
import { successFeedback } from '@/lib/haptics'
import { showToast } from '@/ui/Toast'
import { goBack } from '@/lib/navigation'

/**
 * Rate the delivery of an order (not the restaurant): stars, quick tags and
 * an optional comment. Seen by the driver and the DiaTable team only.
 */
export default function RateDeliveryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { session } = useSession()
  const { order } = useOrder(id)
  const mine = useQuery({ queryKey: ['driver-review', id], queryFn: () => fetchMyDriverReview(supabase, id as string), enabled: !!id && !!session })

  if (!session) return <Redirect href="/connexion" />
  if (order.isPending || mine.isPending) return <SafeAreaView style={{ flex: 1 }} />
  const o = order.data
  if (!o?.driver_id || o.status !== 'delivered') return <Redirect href={`/commande/${id}`} />
  return (
    <RateForm
      orderId={o.id}
      driverId={o.driver_id}
      driverName={o.driver_name}
      customerId={session.user.id}
      initial={mine.data ? { rating: mine.data.rating, tags: mine.data.tags, comment: mine.data.comment ?? '' } : null}
    />
  )
}

function RateForm({ orderId, driverId, driverName, customerId, initial }: {
  orderId: string
  driverId: string
  driverName: string | null
  customerId: string
  initial: { rating: number; tags: DriverReviewTag[]; comment: string } | null
}) {
  const styles = useStyles()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [rating, setRating] = useState(initial?.rating ?? 0)
  const [tags, setTags] = useState<DriverReviewTag[]>(initial?.tags ?? [])
  const [comment, setComment] = useState(initial?.comment ?? '')
  const [missing, setMissing] = useState(false)
  const save = useMutation({
    mutationFn: () => saveDriverReview(supabase, { orderId, driverId, customerId, rating, tags, comment }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['driver-review', orderId] }); successFeedback(); showToast({ text: t('mobile.toast.review_sent') }); goBack() },
  })

  const toggle = (tag: DriverReviewTag) => setTags(ts => (ts.includes(tag) ? ts.filter(x => x !== tag) : [...ts, tag]))
  const ordered = [...POSITIVE_DRIVER_TAGS, ...DRIVER_REVIEW_TAGS.filter(x => !POSITIVE_DRIVER_TAGS.includes(x))]

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.driver_review.title')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.block}>
            <Text variant="name">{driverName?.trim() ? t('mobile.driver_review.by', { name: driverName.trim() }) : t('mobile.driver_review.delivery')}</Text>
            <Stars value={rating} size={36} onChange={v => { setRating(v); setMissing(false) }} />
            {missing && <Text variant="caption" color="danger">{t('mobile.reviews.rating_needed')}</Text>}
          </View>
          <View style={styles.tags}>
            {ordered.map(tag => {
              const on = tags.includes(tag)
              return (
                <Pressable key={tag} onPress={() => toggle(tag)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[styles.tag, on && styles.tagOn]}>
                  <Text variant="label" color={on ? 'onAccent' : 'ink'}>{t(`mobile.driver_review.tag_${tag}`)}</Text>
                </Pressable>
              )
            })}
          </View>
          <TextField
            label={t('mobile.driver_review.comment')}
            placeholder={t('mobile.driver_review.comment_placeholder')}
            value={comment}
            onChangeText={setComment}
            multiline
            maxLength={DRIVER_REVIEW_COMMENT_MAX}
            textAlignVertical="top"
          />
          <Text variant="caption" color="inkMuted">{t('mobile.driver_review.privacy')}</Text>
          {save.isError && <Text variant="meta" color="danger">{t('mobile.reviews.save_error')}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <Button label={initial ? t('mobile.reviews.update') : t('mobile.driver_review.send')} loading={save.isPending} onPress={() => (rating < 1 ? setMissing(true) : save.mutate())} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[8], gap: space[5] },
  block: { gap: space[3] },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  tag: { paddingHorizontal: space[3], height: 36, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tagOn: { backgroundColor: colors.accent },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3] },
}))
