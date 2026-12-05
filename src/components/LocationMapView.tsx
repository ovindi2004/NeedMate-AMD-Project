import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, {
  Marker,
  PROVIDER_GOOGLE,
  type MapPressEvent,
  type MarkerDragStartEndEvent,
} from 'react-native-maps';

import type {
  LocationMapViewHandle,
  LocationMapViewProps,
} from './LocationMapView.types';

export const LocationMapView = forwardRef<
  LocationMapViewHandle,
  LocationMapViewProps
>(function LocationMapView(
  {
    initialRegion,
    markerCoordinate,
    onSelectCoordinate,
    showsUserLocation = false,
  },
  ref
) {
  const mapRef = useRef<MapView | null>(null);

  useImperativeHandle(ref, () => ({
    animateToCoordinate: (coordinate) => {
      mapRef.current?.animateToRegion(
        {
          latitude: coordinate.latitude,
          longitude: coordinate.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
        450
      );
    },
  }));

  const handleMapPress = (event: MapPressEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    onSelectCoordinate({ latitude, longitude });
  };

  const handleMarkerDragEnd = (event: MarkerDragStartEndEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    onSelectCoordinate({ latitude, longitude });
  };

  return (
    <MapView
      ref={mapRef}
      style={styles.map}
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
      initialRegion={initialRegion}
      onPress={handleMapPress}
      showsUserLocation={showsUserLocation}
      showsMyLocationButton={false}
    >
      <Marker
        coordinate={markerCoordinate}
        draggable
        onDragEnd={handleMarkerDragEnd}
        pinColor="#5146E5"
        title="Selected Location"
        description="Drag pin or tap map to adjust"
      />
    </MapView>
  );
});

const styles = StyleSheet.create({
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});
