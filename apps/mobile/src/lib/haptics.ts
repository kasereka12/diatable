import * as Haptics from 'expo-haptics'

// Light touch feedback. Never throws: some devices or simulators have no
// haptic engine, and a missing vibration must not break the action.

/** A tap that added or changed something (add to cart, toggle). */
export function tapFeedback() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
}

/** Something succeeded (order sent, review saved). */
export function successFeedback() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
}
