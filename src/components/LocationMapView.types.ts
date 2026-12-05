export interface MapCoordinate {
  latitude: number;
  longitude: number;
}

export interface MapRegion extends MapCoordinate {
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface LocationMapViewHandle {
  animateToCoordinate: (coordinate: MapCoordinate) => void;
}

export interface LocationMapViewProps {
  initialRegion: MapRegion;
  markerCoordinate: MapCoordinate;
  onSelectCoordinate: (coordinate: MapCoordinate) => void;
  showsUserLocation?: boolean;
}
