import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './MapView.css';

const MapView: React.FC = () => {
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // ✅ Initialize the map
    mapRef.current = new maplibregl.Map({
      container: mapContainerRef.current,
      style: 'https://demotiles.maplibre.org/style.json',
      center: [0, 0],
      zoom: 2,
    });

    // ✅ Center on user location and add marker (no popup)
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition((pos) => {
        const { latitude, longitude } = pos.coords;

        if (mapRef.current) {
          mapRef.current.flyTo({ center: [longitude, latitude], zoom: 8 });

          // 🟢 Marker only (no popup)
          new maplibregl.Marker()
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

  // Zoom controls
  const zoomIn = () => {
    if (mapRef.current) mapRef.current.zoomIn();
  };

  const zoomOut = () => {
    if (mapRef.current) mapRef.current.zoomOut();
  };

  return (
    <div className="map-wrapper">
      {/* Search Bar (UI Only) */}
      <div className="map-search">
        <input type="text" placeholder="Search location..." />
      </div>

      {/* Map container */}
      <div ref={mapContainerRef} className="map-container">
        <p style={{ textAlign: 'center', paddingTop: '20px' }}>Loading map...</p>
      </div>

      {/* Zoom Buttons */}
      <div className="zoom-controls">
        <button onClick={zoomIn}>＋</button>
        <button onClick={zoomOut}>−</button>
      </div>
    </div>
  );
};

export default MapView;
