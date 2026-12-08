import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ChatImageMessageProps {
  uri: string;
  isSent: boolean;
}

export function ChatImageMessage({ uri, isSent }: ChatImageMessageProps) {
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const handleRetry = () => {
    setHasError(false);
    setLoading(true);
    setRetryCount((prev) => prev + 1);
  };

  if (hasError) {
    return (
      <View
        style={[
          styles.errorContainer,
          isSent ? styles.sentErrorContainer : styles.receivedErrorContainer,
        ]}
      >
        <Ionicons
          name="alert-circle-outline"
          size={24}
          color={isSent ? '#FFFFFF' : '#E04B59'}
        />
        <Text
          style={[
            styles.errorText,
            isSent ? styles.sentErrorText : styles.receivedErrorText,
          ]}
        >
          Unable to load image
        </Text>
        <TouchableOpacity
          style={[
            styles.retryButton,
            isSent ? styles.sentRetryButton : styles.receivedRetryButton,
          ]}
          onPress={handleRetry}
        >
          <Text
            style={[
              styles.retryText,
              isSent ? styles.sentRetryText : styles.receivedRetryText,
            ]}
          >
            Tap to Retry
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Image
        key={`${uri}-${retryCount}`}
        source={{ uri }}
        style={styles.image}
        resizeMode="cover"
        onLoadStart={() => {
          setLoading(true);
          setHasError(false);
        }}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setHasError(true);
        }}
      />

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator
            size="small"
            color={isSent ? '#FFFFFF' : '#5146E5'}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: 220,
    height: 220,
    borderRadius: 12,
    marginTop: 4,
    overflow: 'hidden',
    backgroundColor: '#E1E3EF',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(32, 36, 74, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    width: 220,
    height: 140,
    borderRadius: 12,
    marginTop: 4,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  sentErrorContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  receivedErrorContainer: {
    backgroundColor: '#F5F7FF',
  },
  errorIcon: {
    fontSize: 24,
    marginBottom: 6,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  sentErrorText: {
    color: '#FFFFFF',
  },
  receivedErrorText: {
    color: '#20244A',
  },
  retryButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  sentRetryButton: {
    backgroundColor: '#FFFFFF',
  },
  receivedRetryButton: {
    backgroundColor: '#5146E5',
  },
  retryText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  sentRetryText: {
    color: '#5146E5',
  },
  receivedRetryText: {
    color: '#FFFFFF',
  },
});
