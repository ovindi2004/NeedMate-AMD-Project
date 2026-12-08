import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { CustomButton } from '@/components/CustomButton';
import { LocationMapView } from '@/components/LocationMapView';
import type {
  LocationMapViewHandle,
  MapCoordinate,
} from '@/components/LocationMapView.types';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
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
  const { colors } = useNeedMateTheme();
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

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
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

  const handleSearchLocation = async () => {
    const query = searchQuery.trim();
    if (!query || searching) return;

    try {
      setSearching(true);
      setStatusError(null);

      if (Platform.OS === 'android') {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) {
          showAlert(
            'Permission Required',
            'Location permission is required on Android to search addresses.'
          );
          return;
        }
      }

      const results = await Location.geocodeAsync(query);
      if (!results.length) {
        showAlert(
          'Not Found',
          'Could not find that location. Try a more specific address or tap on the map.'
        );
        return;
      }

      const nextCoord: MapCoordinate = {
        latitude: results[0].latitude,
        longitude: results[0].longitude,
      };
      setMarkerCoordinate(nextCoord);
      mapRef.current?.animateToCoordinate(nextCoord);
      await reverseGeocodeCoordinate(nextCoord);
    } catch {
      showAlert(
        'Search Unavailable',
        'Address search is unavailable right now. Tap the map or drag the pin instead.'
      );
    } finally {
      setSearching(false);
    }
  };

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
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.headerBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          Choose Location
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Search Location Bar */}
      <View
        style={[
          styles.searchRow,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Ionicons
          name="search"
          size={18}
          color={colors.textSecondary}
          style={styles.searchIcon}
        />
        <TextInput
          style={[styles.searchInput, { color: colors.textPrimary }]}
          placeholder="Search location..."
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          onSubmitEditing={() => void handleSearchLocation()}
        />
        <TouchableOpacity
          style={[styles.searchBtn, { backgroundColor: colors.primary }]}
          onPress={() => void handleSearchLocation()}
          disabled={searching}
        >
          {searching ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.searchBtnText}>Search</Text>
          )}
        </TouchableOpacity>
      </View>

      {(statusError || permissionDenied || gpsDisabled) && (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: colors.warningSoft, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.errorText, { color: colors.textPrimary }]}>
            {statusError || 'Unable to access device location.'}
          </Text>
          {permissionDenied && !canAskAgain && Platform.OS !== 'web' && (
            <TouchableOpacity
              style={[
                styles.settingsButton,
                { backgroundColor: colors.primary },
              ]}
              onPress={() => void Linking.openSettings()}
            >
              <Text style={styles.settingsButtonText}>Open Settings</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={[styles.mapWrapper, { borderColor: colors.border }]}>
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
        <TouchableOpacity
          style={[
            styles.floatingLocateBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
            locating && styles.disabledButton,
          ]}
          onPress={() => void locateCurrentPosition(true)}
          disabled={locating}
          accessibilityLabel="Use my current location"
        >
          {locating ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <Ionicons name="locate" size={22} color={colors.secondary} />
          )}
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.bottomCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.statusRow}>
          <View style={styles.selectedLabelRow}>
            <Ionicons name="location" size={16} color={colors.primary} />
            <Text style={[styles.addressLabel, { color: colors.textPrimary }]}>
              Selected Location
            </Text>
          </View>
          <View style={styles.gpsRow}>
            <Ionicons
              name={hasPermission ? 'ellipse' : 'ellipse-outline'}
              size={10}
              color={hasPermission ? colors.success : colors.textSecondary}
            />
            <Text
              style={[
                styles.gpsIndicator,
                { color: hasPermission ? colors.success : colors.textSecondary },
              ]}
            >
              {hasPermission ? 'GPS Ready' : 'Manual Pin'}
            </Text>
          </View>
        </View>

        {geocoding ? (
          <View style={styles.addressLoadingRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              Fetching readable address...
            </Text>
          </View>
        ) : (
          <Text style={[styles.addressText, { color: colors.textPrimary }]}>
            {selectedAddress ||
              'Tap the map or use your current location to select an address.'}
          </Text>
        )}

        <Text style={[styles.coordsText, { color: colors.textSecondary }]}>
          Coordinates:{' '}
          {formatCoordinates(
            markerCoordinate.latitude,
            markerCoordinate.longitude
          )}
        </Text>

        <CustomButton
          title="Confirm Location"
          onPress={handleConfirm}
          disabled={geocoding || locating}
          variant="primary"
          style={styles.confirmBtn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    paddingTop: 52,
    paddingBottom: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 24,
    borderWidth: 1,
    gap: 8,
  },
  searchIcon: {
    marginLeft: 2,
  },
  floatingLocateBtn: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#092B4C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  selectedLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  gpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  confirmBtn: {
    marginTop: 12,
    borderRadius: 28,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  searchBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  searchBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  errorBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 17,
  },
  settingsButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  settingsButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  mapWrapper: {
    flex: 1,
    marginHorizontal: 16,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
  },
  bottomCard: {
    margin: 16,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    elevation: 4,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  addressLabel: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  gpsIndicator: {
    fontSize: 11,
    fontWeight: '700',
  },
  addressLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 6,
  },
  addressText: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  coordsText: {
    fontSize: 12,
    marginTop: 4,
    marginBottom: 12,
  },
  currentLocationButton: {
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  currentLocationText: {
    fontSize: 14,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.6,
  },
});
