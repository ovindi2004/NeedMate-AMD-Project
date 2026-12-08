import React, { forwardRef, useImperativeHandle } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { formatCoordinates } from '@/utils/locationSelection';
import type {
  LocationMapViewHandle,
  LocationMapViewProps,
} from './LocationMapView.types';

export const LocationMapView = forwardRef<
  LocationMapViewHandle,
  LocationMapViewProps
>(function LocationMapView({ markerCoordinate }, ref) {
  useImperativeHandle(ref, () => ({
    animateToCoordinate: () => {},
  }));

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name="map-outline" size={42} color="#5146E5" />
      </View>
      <Text style={styles.title}>Interactive Map Preview (Mobile)</Text>
      <Text style={styles.description}>
        Interactive Google Maps pins are supported on Android and iOS. On web,
        you can still tap &quot;Use My Current Location&quot; below to fill your
        current coordinates.
      </Text>
      <View style={styles.coordBadge}>
        <Text style={styles.coordText}>
          Pin: {formatCoordinates(markerCoordinate.latitude, markerCoordinate.longitude)}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEEDFF',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  iconWrap: {
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#20244A',
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: '#555A75',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 420,
  },
  coordBadge: {
    marginTop: 16,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D8D6F8',
  },
  coordText: {
    color: '#5146E5',
    fontWeight: '600',
    fontSize: 13,
  },
});
