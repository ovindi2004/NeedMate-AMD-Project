
import { Stack } from 'expo-router';
import { AuthProvider } from '@/context/AuthContext';
import { NotificationProvider } from '@/context/NotificationContext';

export const unstable_settings = {
  anchor: 'index',
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <Stack
          screenOptions={{
            headerShown: false,
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="home" options={{ animation: 'none' }} />
          <Stack.Screen name="create-request" />
          <Stack.Screen name="available-requests" options={{ animation: 'none' }} />
          <Stack.Screen name="my-requests" options={{ animation: 'none' }} />
          <Stack.Screen name="edit-request" />
          <Stack.Screen name="accepted-requests" />
          <Stack.Screen name="location-picker" />
          <Stack.Screen name="contact-details" />
          <Stack.Screen name="chat" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="profile" options={{ animation: 'none' }} />
        </Stack>
      </NotificationProvider>
    </AuthProvider>
  );
}
