// Haptic feedback utility — iOS Taptic Engine first.
// All calls are silent no-ops on Android; Android vibration can be layered
// in later via the Vibration API or react-native-haptic-feedback.
import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

const ios = Platform.OS === "ios";

export const haptic = {
  // Positive outcome: task completed, item saved, sign-in succeeded
  success: () => ios && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),

  // Destructive action: delete, irreversible change
  warning: () => ios && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),

  // Primary button press, FAB, modal open
  medium: () => ios && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),

  // Secondary button, card tap, uncomplete, minor action
  light: () => ios && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),

  // Picker-style selection: segment control, unit pill, tag filter, calendar nav
  selection: () => ios && Haptics.selectionAsync(),
};
