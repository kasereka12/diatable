import i18n from './i18n'
import { showToast } from '@/ui/Toast'

/**
 * A button's action failed and the screen has nothing more specific to say:
 * the user is always told ("L'action n'a pas abouti. Réessayez."), never
 * left with nothing happening.
 */
export function toastActionFailed(): void {
  showToast({ text: i18n.t('common.action_failed') })
}
