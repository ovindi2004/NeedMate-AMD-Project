import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { LocationMapView } from '@/components/LocationMapView';
import type {
  LocationMapViewHandle,
  MapCoordinate,
} from '@/components/LocationMapView.types';
import { useAuth } from '@/context/AuthContext';
import { showAlert } from '@/utils/alert';
import {
  formatCoordinates,
  formatReadableAddress,
  setPickedLocation,
} from '@/utils/locationSelection';

const DEFAULT_COORDINATE: MapCoordinate = {
  latitude: 6.9271,
  longitude: 79.8612,
};

const parseParamNumber = (value?: string | string[]): number | null => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
};

export default function LocationPickerScreen() {
  const { user, loading: authLoading } = useAuth();
  const params = useLocalSearchParams<{
    lat?: string;
    lng?: string;
    address?: string;
  }>();

  const initialCoordinate = useMemo<MapCoordinate>(() => {
    const lat = parseParamNumber(params.lat);
    const lng = parseParamNumber(params.lng);
    if (
      lat !== null &&
      lng !== null &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return { latitude: lat, longitude: lng };
    }
    return DEFAULT_COORDINATE;
  }, [params.lat, params.lng]);

  const hasInitialCoordinates = useMemo(() => {
    const lat = parseParamNumber(params.lat);
    const lng = parseParamNumber(params.lng);
    return lat !== null && lng !== null;
  }, [params.lat, params.lng]);

  const initialAddressParam = Array.isArray(params.address)
    ? params.address[0]
    : params.address;

  const mapRef = useRef<LocationMapViewHandle | null>(null);
  const geocodeSeqRef = useRef(0);

  const [markerCoordinate, setMarkerCoordinate] =
    useState<MapCoordinate>(initialCoordinate);
  const [selectedAddress, setSelectedAddress] = useState<string>(
    initialAddressParam?.trim() ||
      (hasInitialCoordinates
        ? formatCoordinates(
            initialCoordinate.latitude,
            initialCoordinate.longitude
          )
        : '')
  );
  const [hasPermission, setHasPermission] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [gpsDisabled, setGpsDisabled] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);

  const reverseGeocodeCoordinate = useCallback(
    async (coordinate: MapCoordinate) => {
      const requestSeq = ++geocodeSeqRef.current;
      setGeocoding(true);
      setStatusError(null);

      try {
        if (Platform.OS === 'android') {
          const perm = await Location.getForegroundPermissionsAsync();
          if (perm.status !== 'granted') {
            if (requestSeq !== geocodeSeqRef.current) return;
            setSelectedAddress(
              formatCoordinates(coordinate.latitude, coordinate.longitude)
            );
            setStatusError(
              'Location permission is required on Android for street address lookup. Using coordinates.'
            );
            return;
          }
        }

        const results = await Location.reverseGeocodeAsync({
          latitude: coordinate.latitude,
          longitude: coordinate.longitude,
        });

        if (requestSeq !== geocodeSeqRef.current) return;

        const formatted = formatReadableAddress(
          results[0],
          coordinate.latitude,
          coordinate.longitude
        );
        setSelectedAddress(formatted);
      } catch {
        if (requestSeq !== geocodeSeqRef.current) return;
        setSelectedAddress(
          formatCoordinates(coordinate.latitude, coordinate.longitude)
        );
        setStatusError(
          'Could not fetch street address for this pin. Coordinates will be used.'
        );
      } finally {
        if (requestSeq === geocodeSeqRef.current) {
          setGeocoding(false);
        }
      }
    },
    []
  );

  const locateCurrentPosition = useCallback(
    async (showFailureAlerts = true) => {
      setLocating(true);
      setStatusError(null);
      setGpsDisabled(false);

      try {
        if (Platform.OS !== 'web') {
          const servicesEnabled = await Location.hasServicesEnabledAsync();
          if (!servicesEnabled) {
            setGpsDisabled(true);
            const msg =
              'GPS / Location services are turned off. Please enable GPS in your device settings or tap the map manually.';
            setStatusError(msg);
            if (showFailureAlerts) {
              showAlert('GPS Disabled', msg);
            }
            return;
          }
        }

        const permission = await Location.requestForegroundPermissionsAsync();
        setCanAskAgain(permission.canAskAgain);

        if (permission.status !== 'granted') {
          setHasPermission(false);
          setPermissionDenied(true);
          const msg = permission.canAskAgain
            ? 'Location permission was denied. Allow location access or tap the map to choose manually.'
            : 'Location permission is permanently denied. Enable it in device settings or tap the map manually.';
          setStatusError(msg);
          if (showFailureAlerts) {
            showAlert('Permission Denied', msg);
          }
          return;
        }

        setHasPermission(true);
        setPermissionDenied(false);

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        const nextCoord: MapCoordinate = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        setMarkerCoordinate(nextCoord);
        mapRef.current?.animateToCoordinate(nextCoord);
        await reverseGeocodeCoordinate(nextCoord);
      } catch (error: any) {
        const msg =
          error?.message ||
          'Unable to get your current location. Please try again or pick a location on the map.';
        setStatusError(msg);
        if (showFailureAlerts) {
          showAlert('Location Error', msg);
        }
      } finally {
        setLocating(false);
      }
    },
    [reverseGeocodeCoordinate]
  );

  useEffect(() => {
    if (authLoading || !user) return;

    const initLocation = async () => {
      if (hasInitialCoordinates) {
        // Still check foreground permission quietly so Android reverse geocoding works on drag/tap.
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status === 'granted') {
          setHasPermission(true);
        }
        if (!initialAddressParam?.trim()) {
          await reverseGeocodeCoordinate(initialCoordinate);
        }
        return;
      }

      await locateCurrentPosition(false);
    };

    void initLocation();
  }, [
    authLoading,
    hasInitialCoordinates,
    initialAddressParam,
    initialCoordinate,
    locateCurrentPosition,
    reverseGeocodeCoordinate,
    user,
  ]);

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  const handleSelectCoordinate = (coordinate: MapCoordinate) => {
    setMarkerCoordinate(coordinate);
    void reverseGeocodeCoordinate(coordinate);
  };

  const handleConfirm = () => {
    const finalAddress =
      selectedAddress.trim() ||
      formatCoordinates(markerCoordinate.latitude, markerCoordinate.longitude);

    setPickedLocation({
      address: finalAddress,
      latitude: markerCoordinate.latitude,
      longitude: markerCoordinate.longitude,
    });
    router.back();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>NeedMate</Text>
      </View>

      <View style={styles.titleBlock}>
        <Text style={styles.title}>Choose Location 📍</Text>
        <Text style={styles.subtitle}>
          Tap anywhere on the map or drag the pin to pick your location.
        </Text>
      </View>

      {(statusError || permissionDenied || gpsDisabled) && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>
            {statusError || 'Unable to access device location.'}
          </Text>
          {permissionDenied && !canAskAgain && Platform.OS !== 'web' && (
            <TouchableOpacity
              style={styles.settingsButton}
              onPress={() => void Linking.openSettings()}
            >
              <Text style={styles.settingsButtonText}>Open Settings</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={styles.mapWrapper}>
        <LocationMapView
          ref={mapRef}
          initialRegion={{
            latitude: initialCoordinate.latitude,
            longitude: initialCoordinate.longitude,
            latitudeDelta: 0.015,
            longitudeDelta: 0.015,
          }}
          markerCoordinate={markerCoordinate}
          onSelectCoordinate={handleSelectCoordinate}
          showsUserLocation={hasPermission}
        />
      </View>

      <View style={styles.bottomCard}>
        <Text style={styles.addressLabel}>Selected Address</Text>

        {geocoding ? (
          <View style={styles.addressLoadingRow}>
            <ActivityIndicator size="small" color="#5146E5" />
            <Text style={styles.addressLoadingText}>
              Fetching readable address...
            </Text>
          </View>
        ) : (
          <Text style={styles.addressText}>
            {selectedAddress ||
              'Tap the map or use your current location to select an address.'}
          </Text>
        )}

        <Text style={styles.coordsText}>
          Coordinates:{' '}
          {formatCoordinates(
            markerCoordinate.latitude,
            markerCoordinate.longitude
          )}
        </Text>

        <TouchableOpacity
          style={[styles.currentLocationButton, locating && styles.disabledButton]}
          onPress={() => void locateCurrentPosition(true)}
          disabled={locating}
        >
          {locating ? (
            <ActivityIndicator color="#5146E5" />
          ) : (
            <Text style={styles.currentLocationText}>
              📍 Use My Current Location
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.confirmButton,
            (geocoding || locating) && styles.disabledButton,
          ]}
          onPress={handleConfirm}
          disabled={geocoding || locating}
        >
          <Text style={styles.confirmText}>Confirm Location ✓</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FF',
  },
  header: {
    paddingHorizontal: 22,
    paddingTop: 55,
    paddingBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backButton: {
    color: '#5146E5',
    fontSize: 16,
    fontWeight: 'bold',
  },
  logo: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#5146E5',
  },
  titleBlock: {
    paddingHorizontal: 22,
    paddingBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#20244A',
  },
  subtitle: {
    fontSize: 13,
    color: '#777',
    marginTop: 4,
  },
  errorBanner: {
    backgroundColor: '#FEF3C7',
    marginHorizontal: 18,
    marginBottom: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  errorText: {
    color: '#92400E',
    fontSize: 13,
    lineHeight: 18,
  },
  settingsButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: '#5146E5',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  settingsButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  mapWrapper: {
    flex: 1,
    marginHorizontal: 18,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E1E3EF',
    backgroundColor: '#FFFFFF',
  },
  bottomCard: {
    backgroundColor: '#FFFFFF',
    margin: 18,
    padding: 18,
    borderRadius: 18,
    elevation: 3,
  },
  addressLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#5146E5',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  addressLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 6,
  },
  addressLoadingText: {
    color: '#666',
    fontSize: 14,
  },
  addressText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#20244A',
    lineHeight: 21,
  },
  coordsText: {
    fontSize: 12,
    color: '#777',
    marginTop: 6,
    marginBottom: 14,
  },
  currentLocationButton: {
    backgroundColor: '#EEEDFF',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  currentLocationText: {
    color: '#5146E5',
    fontSize: 14,
    fontWeight: 'bold',
  },
  confirmButton: {
    backgroundColor: '#5146E5',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  disabledButton: {
    opacity: 0.6,
  },
});
