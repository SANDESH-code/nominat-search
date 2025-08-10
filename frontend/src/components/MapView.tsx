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

interface NominatimResult {
  place_id: number;
  licence: string;
  osm_type: string;
  osm_id: number;
  boundingbox: string[];
  lat: string;
  lon: string;
  display_name: string;
  class: string;
  type: string;
  importance: number;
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
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [currentUserLocation, setCurrentUserLocation] = useState<{lat: number, lng: number} | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const locationMarkerRef = useRef<maplibregl.Marker | null>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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

  const fetchSuggestions = async (query: string) => {
    if (query.length < 1) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=10&addressdetails=1&countrycodes=in`;
      const response = await fetch(url);
      const data = await response.json();
      
      const filteredSuggestions = data.filter((item: NominatimResult) => {
        const displayName = item.display_name.toLowerCase();
        const queryLower = query.toLowerCase();
        const queryWords = queryLower.split(' ').filter(word => word.length > 0);
        
        return queryWords.every(word => displayName.includes(word));
      }).sort((a: NominatimResult, b: NominatimResult) => {
        const aName = a.display_name.toLowerCase();
        const bName = b.display_name.toLowerCase();
        const queryLower = query.toLowerCase();
        
        const aStartsWithQuery = aName.startsWith(queryLower);
        const bStartsWithQuery = bName.startsWith(queryLower);
        
        if (aStartsWithQuery && !bStartsWithQuery) return -1;
        if (!aStartsWithQuery && bStartsWithQuery) return 1;
        
        return a.importance - b.importance;
      });
      
      setSuggestions(filteredSuggestions.slice(0, 8));
      setShowSuggestions(filteredSuggestions.length > 0);
    } catch (error) {
      console.error('Error fetching suggestions:', error);
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setShowSuggestions(false);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (value.trim()) {
      searchTimeoutRef.current = setTimeout(() => {
        fetchSuggestions(value);
      }, 200);
    } else {
      setSuggestions([]);
    }
  };

  const handleSuggestionClick = (suggestion: NominatimResult) => {
    setSearch(suggestion.display_name);
    setShowSuggestions(false);
    setSuggestions([]);

    const lat = parseFloat(suggestion.lat);
    const lng = parseFloat(suggestion.lon);
    
    setLat(suggestion.lat);
    setLng(suggestion.lon);

    if (mapRef.current) {
      mapRef.current.flyTo({ center: [lng, lat], zoom: 12 });
    }
    updateLocationMarker(lat, lng);
  };

  useEffect(() => {
    setLoading(false);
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
        setCurrentUserLocation({ lat: latitude, lng: longitude });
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
    let searchLat = lat;
    let searchLng = lng;
    let searchDistance = distance || '5';

    if (!searchLat || !searchLng) {
      if (currentUserLocation) {
        searchLat = currentUserLocation.lat.toString();
        searchLng = currentUserLocation.lng.toString();
        if (mapRef.current) {
          mapRef.current.flyTo({ center: [currentUserLocation.lng, currentUserLocation.lat], zoom: 12 });
        }
        updateLocationMarker(currentUserLocation.lat, currentUserLocation.lng);
      } else {
        alert('Please enter a location or allow location access');
        return;
      }
    }

    setLoading(true);
    const url = `http://localhost:8000/atms/?lat=${searchLat}&lng=${searchLng}&distance=${searchDistance}`;
    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        setAtmFeatures(data.features);
        setFilteredATMs(data.features);
        setLoading(false);
      })
      .catch((error) => {
        console.error('Error fetching ATMs:', error);
        setLoading(false);
      });
  };

  const handleReset = () => {
    setLoading(true);
    setSearch('');
    setLat('');
    setLng('');
    setDistance('5');
    fetch('http://localhost:8000/atms/')
      .then((res) => res.json())
      .then((data) => {
        setAtmFeatures(data.features);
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
        <div className="search-container">
          <input
            type="text"
            placeholder="Search location (e.g. Mumbai, India)"
            value={search}
            onChange={e => handleSearchChange(e.target.value)}
            onFocus={() => setShowSuggestions(suggestions.length > 0)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            style={{ flex: 1 }}
          />
        </div>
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
        {showSuggestions && suggestions.length > 0 && (
          <div className="suggestions-overlay">
            {suggestions.map((suggestion) => (
              <div
                key={suggestion.place_id}
                className="suggestion-item"
                onClick={() => handleSuggestionClick(suggestion)}
                onMouseDown={(e) => e.preventDefault()}
              >
                <div className="suggestion-content">
                  <div className="suggestion-name">{suggestion.display_name.split(',')[0]}</div>
                  <div className="suggestion-details">
                    {suggestion.display_name.split(',').slice(1, 3).join(',')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="zoom-controls">
        <button onClick={zoomIn}>＋</button>
        <button onClick={zoomOut}>−</button>
      </div>
    </div>
  );
};

export default MapView; 