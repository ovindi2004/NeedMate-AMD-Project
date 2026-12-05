import { Alert, Platform } from 'react-native';

export const showAlert = (
  title: string,
  message: string,
  onPressOk?: () => void
) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    onPressOk?.();
    return;
  }

  Alert.alert(
    title,
    message,
    onPressOk ? [{ text: 'OK', onPress: onPressOk }] : undefined
  );
};

export const showConfirm = (
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>,
  confirmText = 'Confirm',
  destructive = false
) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) {
      void onConfirm();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: confirmText,
      style: destructive ? 'destructive' : 'default',
      onPress: () => {
        void onConfirm();
      },
    },
  ]);
};
