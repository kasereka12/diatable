import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { REVIEW_TEXT_MAX } from '@diatable/core'
import { Stars } from '@/features/reviews/Stars'
import { useMyReview } from '@/features/reviews/useReviews'
import { layout, makeStyles, space } from '@/theme'
import { Button } from '@/ui/Button'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'
import { successFeedback } from '@/lib/haptics'
import { showToast } from '@/ui/Toast'
import { goBack } from '@/lib/navigation'

/** Write or edit the user's review of a table: 1–5 stars, optional comment. */
export default function WriteReviewScreen() {
  // rating: the stars tapped on a delivered order (preselected for a new review).
  const { id, rating } = useLocalSearchParams<{ id: string; rating?: string }>()
  const mine = useMyReview(id)
  if (!mine.signedIn) return <Redirect href="/connexion" />
  // Mount the form once the existing review (if any) is known, so it starts filled.
  if (mine.review.isPending) return <SafeAreaView style={{ flex: 1 }} />
  return <ReviewForm restaurantId={id} initialRating={mine.review.data?.rating ?? Math.min(5, Math.max(0, Number(rating) || 0))} initialText={mine.review.data?.text ?? ''} editing={!!mine.review.data} />
}

function ReviewForm({ restaurantId, initialRating, initialText, editing }: { restaurantId: string; initialRating: number; initialText: string; editing: boolean }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const { save } = useMyReview(restaurantId)
  const [rating, setRating] = useState(initialRating)
  const [text, setText] = useState(initialText)
  const [missingRating, setMissingRating] = useState(false)

  const onSubmit = () => {
    if (rating < 1) { setMissingRating(true); return }
    save.mutate({ rating, text }, { onSuccess: () => { successFeedback(); showToast({ text: t('mobile.toast.review_sent') }); goBack() } })
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={editing ? t('mobile.reviews.edit') : t('mobile.reviews.form_title')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.block}>
            <Text variant="meta" color="inkSecondary">{t('mobile.reviews.form_rating')}</Text>
            <Stars value={rating} size={36} onChange={v => { setRating(v); setMissingRating(false) }} />
            {missingRating && <Text variant="caption" color="danger">{t('mobile.reviews.rating_needed')}</Text>}
          </View>
          <TextField
            label={t('mobile.reviews.form_text')}
            placeholder={t('mobile.reviews.form_placeholder')}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={REVIEW_TEXT_MAX}
            textAlignVertical="top"
          />
          {save.isError && <Text variant="meta" color="danger">{t('mobile.reviews.save_error')}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <Button label={editing ? t('mobile.reviews.update') : t('mobile.reviews.publish')} loading={save.isPending} onPress={onSubmit} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[4], gap: space[6] },
  block: { gap: space[3] },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3] },
}))
