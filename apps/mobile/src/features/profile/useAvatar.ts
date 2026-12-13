import { ActionSheetIOS, Alert, Linking, Platform } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { queryKeys } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { supabase } from '@/lib/supabase'
import { showToast } from '@/ui/Toast'

const BUCKET = 'avatars'

/**
 * Profile photo: take or pick one (square crop, compressed), upload it to the
 * public "avatars" bucket under the user's folder, save its URL in
 * profiles.avatar_url. Also removes it (back to the initials).
 */
export function useAvatar() {
  const { t } = useTranslation()
  const { session, profile } = useSession()
  const queryClient = useQueryClient()
  const userId = session?.user.id

  const save = useMutation({
    mutationFn: async (uri: string | null) => {
      if (!userId) throw new Error('not_signed_in')
      let url: string | null = null
      if (uri) {
        const body = await (await fetch(uri)).arrayBuffer()
        const path = `${userId}/avatar_${Date.now()}.jpg`
        const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' })
        if (error) throw error
        url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
      }
      const { error } = await (supabase.from('profiles') as unknown as {
        update: (v: Record<string, unknown>) => { eq: (c: string, v: string) => PromiseLike<{ error: Error | null }> }
      }).update({ avatar_url: url }).eq('id', userId)
      if (error) throw error
      return url
    },
    onSuccess: url => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) })
      showToast({ text: url ? t('mobile.avatar.saved') : t('mobile.avatar.removed') })
    },
    onError: () => Alert.alert(t('mobile.avatar.title'), t('mobile.avatar.error')),
  })

  const pick = async (camera: boolean) => {
    const permission = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      Alert.alert(t('mobile.avatar.title'), t('mobile.driver.photo_permission'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('mobile.driver.open_settings'), onPress: () => void Linking.openSettings() },
      ])
      return
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.4 }
    const result = camera ? await ImagePicker.launchCameraAsync({ ...options, cameraType: ImagePicker.CameraType.front }) : await ImagePicker.launchImageLibraryAsync(options)
    const uri = result.canceled ? null : result.assets[0]?.uri
    if (uri) save.mutate(uri)
  }

  /** The "take / choose / remove" sheet. */
  const change = () => {
    const hasPhoto = !!profile?.avatar_url
    const labels = [t('mobile.driver.take_photo'), t('mobile.driver.choose_photo'), ...(hasPhoto ? [t('mobile.avatar.remove')] : []), t('common.cancel')]
    const run = (i: number) => {
      if (i === 0) void pick(true)
      else if (i === 1) void pick(false)
      else if (hasPhoto && i === 2) save.mutate(null)
    }
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: labels, cancelButtonIndex: labels.length - 1, destructiveButtonIndex: hasPhoto ? 2 : undefined, title: t('mobile.avatar.title') },
        run,
      )
    } else {
      // Android dialogs hold 3 buttons: with a photo, "remove" takes the cancel slot (tap outside to cancel).
      Alert.alert(t('mobile.avatar.title'), undefined, [
        { text: labels[0], onPress: () => run(0) },
        { text: labels[1], onPress: () => run(1) },
        hasPhoto ? { text: labels[2], style: 'destructive' as const, onPress: () => run(2) } : { text: t('common.cancel'), style: 'cancel' as const },
      ], { cancelable: true })
    }
  }

  return { url: profile?.avatar_url ?? null, change, busy: save.isPending }
}
