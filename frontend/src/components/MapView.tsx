import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './MapView.css';

interface ATMFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: Record<string, any>;
}

const MapView: React.FC = () => {
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [distance, setDistance] = useState('5');
  const [search, setSearch] = useState('');
  const [atmFeatures, setAtmFeatures] = useState<ATMFeature[]>([]);
  const [filteredATMs, setFilteredATMs] = useState<ATMFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const locationMarkerRef = useRef<maplibregl.Marker | null>(null);

  function getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  useEffect(() => {
    setLoading(true);
    let url = 'http://localhost:8000/atms/';
    if (lat && lng && distance) {
      url += `?lat=${lat}&lng=${lng}&distance=${distance}`;
    }
    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        setAtmFeatures(data.features);
        setFilteredATMs(data.features);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    mapRef.current = new maplibregl.Map({
      container: mapContainerRef.current,
      style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      center: [0, 0],
      zoom: 2,
    });
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition((pos) => {
        const { latitude, longitude } = pos.coords;
        if (mapRef.current) {
          mapRef.current.flyTo({ center: [longitude, latitude], zoom: 8 });
          new maplibregl.Marker({ color: '#1976d2', scale: 1.3 })
            .setLngLat([longitude, latitude])
            .addTo(mapRef.current);
        }
      });
    }
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];
    filteredATMs.forEach((feature) => {
      const [lon, lat] = feature.geometry.coordinates;
      const marker = new maplibregl.Marker({ color: '#1976d2', scale: 1.1 })
        .setLngLat([lon, lat])
        .setPopup(
          new maplibregl.Popup({ offset: 25 }).setText(
            feature.properties?.name || 'ATM'
          )
        )
        .addTo(mapRef.current!);
      markersRef.current.push(marker);
    });
  }, [filteredATMs]);

  const updateLocationMarker = (lat: number, lng: number) => {
    if (!mapRef.current) return;
    if (locationMarkerRef.current) {
      locationMarkerRef.current.remove();
      locationMarkerRef.current = null;
    }
    locationMarkerRef.current = new maplibregl.Marker({ color: '#43a047', scale: 1.5 })
      .setLngLat([lng, lat])
      .addTo(mapRef.current);
  };

  const zoomIn = () => { if (mapRef.current) mapRef.current.zoomIn(); };
  const zoomOut = () => { if (mapRef.current) mapRef.current.zoomOut(); };

  const handleLocationSearch = async () => {
    if (!search.trim()) return;
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(search)}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.length > 0) {
      const { lat: foundLat, lon: foundLon } = data[0];
      if (mapRef.current) {
        mapRef.current.flyTo({ center: [parseFloat(foundLon), parseFloat(foundLat)], zoom: 12 });
      }
      setLat(foundLat);
      setLng(foundLon);
      updateLocationMarker(parseFloat(foundLat), parseFloat(foundLon));
    } else {
      alert('Location not found');
    }
  };

  const handleSearchATMs = () => {
    if (!lat || !lng || !distance) return;
    setLoading(true);
    const url = `http://localhost:8000/atms/?lat=${lat}&lng=${lng}&distance=${distance}`;
    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        setFilteredATMs(data.features);
        setLoading(false);
      });
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [parseFloat(lng), parseFloat(lat)], zoom: 12 });
    }
    updateLocationMarker(parseFloat(lat), parseFloat(lng));
  };

  const handleReset = () => {
    setLoading(true);
    fetch('http://localhost:8000/atms/')
      .then((res) => res.json())
      .then((data) => {
        setFilteredATMs(data.features);
        setLoading(false);
      });
    if (locationMarkerRef.current) {
      locationMarkerRef.current.remove();
      locationMarkerRef.current = null;
    }
  };

  return (
    <div className="map-wrapper">
      <div className="map-header">
        <input
          type="text"
          placeholder="Search location (e.g. Mumbai, India)"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: 1 }}
        />
        <button onClick={handleLocationSearch}>Search</button>
        <label>Lat</label>
        <input
          type="number"
          placeholder="Latitude"
          value={lat}
          onChange={e => setLat(e.target.value)}
        />
        <label>Lng</label>
        <input
          type="number"
          placeholder="Longitude"
          value={lng}
          onChange={e => setLng(e.target.value)}
        />
        <label>Dist (km)</label>
        <input
          type="number"
          placeholder="Distance"
          value={distance}
          onChange={e => setDistance(e.target.value)}
        />
        <button onClick={handleSearchATMs}>Search ATMs</button>
        <button className="reset-btn" onClick={handleReset}>Reset</button>
      </div>
      <div ref={mapContainerRef} className="map-container">
        {loading ? (
          <div className="loading-message">Loading ATMs...</div>
        ) : filteredATMs.length === 0 ? (
          <div className="no-results-message">No ATMs found for this location/distance.</div>
        ) : null}
      </div>
      <div className="zoom-controls">
        <button onClick={zoomIn}>＋</button>
        <button onClick={zoomOut}>−</button>
      </div>
    </div>
  );
};

export default MapView; 