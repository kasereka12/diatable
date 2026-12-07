import { ActionSheetIOS, Alert, Linking, Platform } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import type { TFunction } from 'i18next'
import { TRUST_BUCKET, trustPath } from '@diatable/core'
import { supabase } from '@/lib/supabase'

async function pick(fromCamera: boolean, front: boolean): Promise<string | 'denied' | null> {
  const permission = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!permission.granted) return 'denied'
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'], quality: 0.6, allowsEditing: false,
    ...(front ? { cameraType: ImagePicker.CameraType.front } : {}),
  }
  const result = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
  return result.canceled ? null : result.assets[0]?.uri ?? null
}

/** "Take a photo / Choose a photo" sheet; resolves with the local uri (null if cancelled). */
export function choosePhoto(t: TFunction, opts: { selfie?: boolean } = {}): Promise<string | null> {
  return new Promise(resolve => {
    const run = async (camera: boolean) => {
      const uri = await pick(camera, !!opts.selfie && camera)
      if (uri === 'denied') {
        Alert.alert(t('mobile.trust.photo_title'), t('mobile.driver.photo_permission'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('mobile.driver.open_settings'), onPress: () => void Linking.openSettings() },
        ])
        resolve(null)
      } else {
        resolve(uri)
      }
    }
    const options = [t('mobile.driver.take_photo'), t('mobile.driver.choose_photo'), t('common.cancel')]
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 2 }, i => { if (i < 2) void run(i === 0); else resolve(null) })
    } else {
      Alert.alert(t('mobile.driver.add_photo'), undefined, [
        { text: options[0], onPress: () => void run(true) },
        { text: options[1], onPress: () => void run(false) },
        { text: options[2], style: 'cancel', onPress: () => resolve(null) },
      ], { cancelable: true, onDismiss: () => resolve(null) })
    }
  })
}

/** Uploads to the private bucket under trust/<user>/ and returns the object path. */
export async function uploadTrustPhoto(userId: string, name: string, uri: string): Promise<string> {
  const body = await (await fetch(uri)).arrayBuffer()
  const path = trustPath(userId, name)
  const { error } = await supabase.storage.from(TRUST_BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: true })
  if (error) throw error
  return path
}
