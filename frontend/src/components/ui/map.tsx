"use client";

import * as React from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { cn } from "@/lib/utils";

const MapContext = React.createContext<{
  map: maplibregl.Map | null;
  mapContainer: HTMLDivElement | null;
}>({ map: null, mapContainer: null });

export interface MapProps extends React.HTMLAttributes<HTMLDivElement> {
  center?: [number, number]; // [lng, lat]
  zoom?: number;
  styleUrl?: string;
  children?: React.ReactNode;
}

export function Map({
  center = [79.8612, 6.9271], // Default to Colombo, Sri Lanka
  zoom = 12,
  styleUrl = "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json",
  children,
  className,
  ...props
}: MapProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [map, setMap] = React.useState<maplibregl.Map | null>(null);
  const [container, setContainer] = React.useState<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!containerRef.current) return;

    setContainer(containerRef.current);

    const mapInstance = new maplibregl.Map({
      container: containerRef.current,
      style: styleUrl,
      center: center,
      zoom: zoom,
      attributionControl: false,
    });

    mapInstance.on("load", () => {
      setMap(mapInstance);
    });

    return () => {
      mapInstance.remove();
    };
  }, [styleUrl]);

  React.useEffect(() => {
    if (!map) return;
    map.setCenter(center);
  }, [map, center[0], center[1]]);

  React.useEffect(() => {
    if (!map) return;
    map.setZoom(zoom);
  }, [map, zoom]);

  return (
    <div ref={containerRef} className={cn("relative w-full h-full min-h-[300px]", className)} {...props}>
      {map && (
        <MapContext.Provider value={{ map, mapContainer: containerRef.current }}>
          {children}
        </MapContext.Provider>
      )}
    </div>
  );
}

export function MapControls() {
  const { map } = React.useContext(MapContext);

  React.useEffect(() => {
    if (!map) return;

    const nav = new maplibregl.NavigationControl({
      showCompass: true,
      showZoom: true,
    });

    map.addControl(nav, "top-right");

    return () => {
      try {
        map.removeControl(nav);
      } catch (e) {
        // Map might have already been removed
      }
    };
  }, [map]);

  return null;
}

export interface MapMarkerProps {
  coordinate: [number, number]; // [lng, lat]
  color?: string;
  popupText?: string;
}

export function MapMarker({ coordinate, color = "#3b82f6", popupText }: MapMarkerProps) {
  const { map } = React.useContext(MapContext);
  const markerRef = React.useRef<maplibregl.Marker | null>(null);

  React.useEffect(() => {
    if (!map) return;

    const el = document.createElement("div");
    el.className = "w-6 h-6 rounded-full flex items-center justify-center border-2 border-white shadow-lg cursor-pointer transition-transform hover:scale-110";
    el.style.backgroundColor = color;
    
    const innerDot = document.createElement("div");
    innerDot.className = "w-2 h-2 rounded-full bg-white animate-pulse";
    el.appendChild(innerDot);

    const marker = new maplibregl.Marker({ element: el })
      .setLngLat(coordinate)
      .addTo(map);

    if (popupText) {
      const popup = new maplibregl.Popup({ offset: 25 })
        .setHTML(`<div class="p-2 font-semibold text-slate-800 text-xs">${popupText}</div>`);
      marker.setPopup(popup);
    }

    markerRef.current = marker;

    return () => {
      try {
        marker.remove();
      } catch (e) {
        // Map might have already been removed
      }
    };
  }, [map, color, popupText]);

  React.useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setLngLat(coordinate);
    }
  }, [coordinate[0], coordinate[1]]);

  return null;
}

export interface MapRouteProps {
  coordinates: [number, number][]; // Array of [lng, lat]
  color?: string;
  width?: number;
}

export function MapRoute({ coordinates, color = "#10b981", width = 4 }: MapRouteProps) {
  const { map } = React.useContext(MapContext);
  const layerIdRef = React.useRef<string>(`route-layer-${Math.random().toString(36).substring(2, 9)}`);
  const sourceIdRef = React.useRef<string>(`route-source-${Math.random().toString(36).substring(2, 9)}`);

  React.useEffect(() => {
    if (!map || coordinates.length === 0) return;

    const layerId = layerIdRef.current;
    const sourceId = sourceIdRef.current;

    const geojson: GeoJSON.Feature = {
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: coordinates,
      },
    };

    map.addSource(sourceId, {
      type: "geojson",
      data: geojson,
    });

    map.addLayer({
      id: layerId,
      type: "line",
      source: sourceId,
      layout: {
        "line-join": "round",
        "line-cap": "round",
      },
      paint: {
        "line-color": color,
        "line-width": width,
      },
    });

    return () => {
      try {
        if (map.getLayer(layerId)) map.removeLayer(layerId);
        if (map.getSource(sourceId)) map.removeSource(sourceId);
      } catch (e) {
        // Map might have already been removed
      }
    };
  }, [map]);

  React.useEffect(() => {
    if (!map || coordinates.length === 0) return;

    const source = map.getSource(sourceIdRef.current) as maplibregl.GeoJSONSource;
    if (source) {
      const geojson: GeoJSON.Feature = {
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: coordinates,
        },
      };
      source.setData(geojson);
    }
  }, [map, coordinates]);

  return null;
}
