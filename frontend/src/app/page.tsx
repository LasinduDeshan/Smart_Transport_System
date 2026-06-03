"use client";

import React, { useEffect, useState, useRef } from "react";
import { Map, MapControls, MapMarker, MapRoute } from "@/components/ui/map";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { MapPin, Navigation, Play, Pause, RefreshCw, Layers, ShieldCheck, Activity } from "lucide-react";

interface RouteStopDto {
  stopId: string;
  name: string;
  sequence: number;
  latitude?: number;
  longitude?: number;
}

interface RouteDto {
  id: string;
  routeNumber: string;
  name: string;
  stops: RouteStopDto[];
}

interface BusLocation {
  busId: string;
  latitude: number;
  longitude: number;
  timestamp: string;
}

const STOP_COORDINATES: Record<string, [number, number]> = {
  "Pettah": [79.8488, 6.9372],
  "Town Hall": [79.8617, 6.9189],
  "Nugegoda": [79.8927, 6.8748],
  "Maharagama": [79.9234, 6.8519],
};

const GATEWAY_URL = "http://localhost:5000";

export default function Dashboard() {
  const [routes, setRoutes] = useState<RouteDto[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>("");
  const [activeRoute, setActiveRoute] = useState<RouteDto | null>(null);
  const [actualRouteCoordinates, setActualRouteCoordinates] = useState<[number, number][]>([]);
  
  const [busId, setBusId] = useState<string>("BUS001");
  const [currentLocation, setCurrentLocation] = useState<BusLocation | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationIndex, setSimulationIndex] = useState<number>(0);
  const [systemLogs, setSystemLogs] = useState<string[]>([]);
  
  const simulationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pollingTimerRef = useRef<NodeJS.Timeout | null>(null);

  const fetchRoutes = async () => {
    try {
      addLog("Fetching routes from API Gateway...");
      const res = await fetch(`${GATEWAY_URL}/api/routes`);
      if (res.ok) {
        const data = await res.json();
        setRoutes(data);
        addLog(`Successfully loaded ${data.length} routes.`);
        if (data.length > 0) {
          setSelectedRouteId(data[0].id);
        }
      } else {
        addLog("Failed to fetch routes: Server responded with error.");
      }
    } catch (err) {
      addLog(`Failed to connect to API Gateway: ${(err as Error).message}`);
    }
  };

  const addLog = (message: string) => {
    const time = new Date().toLocaleTimeString();
    setSystemLogs((prev) => [`[${time}] ${message}`, ...prev.slice(0, 19)]);
  };

  useEffect(() => {
    fetchRoutes();
  }, []);

  useEffect(() => {
    if (!selectedRouteId) return;
    const route = routes.find((r) => r.id === selectedRouteId);
    if (route) {
      const mappedStops = route.stops.map((stop) => {
        const coords = STOP_COORDINATES[stop.name] || [
          79.8612 + (Math.random() - 0.5) * 0.05,
          6.9271 + (Math.random() - 0.5) * 0.05,
        ];
        return {
          ...stop,
          longitude: coords[0],
          latitude: coords[1],
        };
      });
      setActiveRoute({ ...route, stops: mappedStops });
      addLog(`Selected Route ${route.routeNumber} - ${route.name}`);
      setSimulationIndex(0);
    }
  }, [selectedRouteId, routes]);

  useEffect(() => {
    if (!activeRoute || activeRoute.stops.length < 2) {
      setActualRouteCoordinates([]);
      return;
    }

    const fetchActualRoute = async () => {
      try {
        const coordsString = activeRoute.stops
          .filter((s) => s.longitude !== undefined && s.latitude !== undefined)
          .map((s) => `${s.longitude},${s.latitude}`)
          .join(";");

        if (!coordsString) return;

        addLog("Fetching actual road route from OSRM API...");
        const res = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${coordsString}?overview=full&geometries=geojson`
        );

        if (res.ok) {
          const data = await res.json();
          if (data.routes && data.routes.length > 0) {
            const routeCoords = data.routes[0].geometry.coordinates as [number, number][];
            setActualRouteCoordinates(routeCoords);
            addLog("Successfully loaded actual road route geometry.");
          } else {
            addLog("OSRM: No route geometry found. Using straight lines.");
            const straightCoords = activeRoute.stops
              .filter((s) => s.longitude !== undefined && s.latitude !== undefined)
              .map((s) => [s.longitude!, s.latitude!] as [number, number]);
            setActualRouteCoordinates(straightCoords);
          }
        } else {
          addLog("OSRM: Failed to fetch route, using straight lines.");
          const straightCoords = activeRoute.stops
            .filter((s) => s.longitude !== undefined && s.latitude !== undefined)
            .map((s) => [s.longitude!, s.latitude!] as [number, number]);
          setActualRouteCoordinates(straightCoords);
        }
      } catch (err) {
        addLog(`OSRM Error: ${(err as Error).message}. Using straight lines.`);
        const straightCoords = activeRoute.stops
          .filter((s) => s.longitude !== undefined && s.latitude !== undefined)
          .map((s) => [s.longitude!, s.latitude!] as [number, number]);
        setActualRouteCoordinates(straightCoords);
      }
    };

    fetchActualRoute();
  }, [activeRoute]);

  useEffect(() => {
    if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);

    pollingTimerRef.current = setInterval(async () => {
      if (!busId) return;
      try {
        const res = await fetch(`${GATEWAY_URL}/api/tracking/${busId}/current`);
        if (res.ok) {
          const data = await res.json();
          setCurrentLocation(data);
        }
      } catch (err) {
        // Suppress polling connection logs to avoid clutter
      }
    }, 2000);

    return () => {
      if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
    };
  }, [busId]);

  const postSimulatedCoordinate = async (lat: number, lng: number) => {
    try {
      const payload = {
        busId: busId,
        latitude: lat,
        longitude: lng
      };
      
      const res = await fetch(`${GATEWAY_URL}/api/tracking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        addLog(`Simulator: Posted location update for ${busId} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
      } else {
        addLog("Simulator: Failed to post update to tracking service.");
      }
    } catch (err) {
      addLog(`Simulator Error: ${(err as Error).message}`);
    }
  };

  const handleToggleSimulation = () => {
    if (isSimulating) {
      if (simulationTimerRef.current) clearInterval(simulationTimerRef.current);
      setIsSimulating(false);
      addLog("Simulation paused.");
    } else {
      const pathCoords = actualRouteCoordinates.length > 0 
        ? actualRouteCoordinates 
        : activeRoute?.stops.map(s => [s.longitude!, s.latitude!] as [number, number]) || [];

      if (pathCoords.length === 0) {
        addLog("Simulation Error: No route coordinates available.");
        return;
      }

      setIsSimulating(true);
      addLog("Simulation started along the road route.");
      
      let currentIndex = simulationIndex >= pathCoords.length ? 0 : simulationIndex;
      const point = pathCoords[currentIndex];
      postSimulatedCoordinate(point[1], point[0]);

      simulationTimerRef.current = setInterval(() => {
        currentIndex = (currentIndex + 1) % pathCoords.length;
        setSimulationIndex(currentIndex);
        const nextPoint = pathCoords[currentIndex];
        postSimulatedCoordinate(nextPoint[1], nextPoint[0]);
      }, 3000);
    }
  };

  const getClosestStopIndex = (currentLat: number, currentLng: number) => {
    if (!activeRoute) return -1;
    let minDistance = Infinity;
    let closestIndex = -1;
    activeRoute.stops.forEach((stop, index) => {
      if (stop.latitude && stop.longitude) {
        const dist = Math.pow(stop.latitude - currentLat, 2) + Math.pow(stop.longitude - currentLng, 2);
        if (dist < minDistance) {
          minDistance = dist;
          closestIndex = index;
        }
      }
    });
    return closestIndex;
  };

  const closestStopIndex = currentLocation 
    ? getClosestStopIndex(currentLocation.latitude, currentLocation.longitude)
    : -1;

  useEffect(() => {
    return () => {
      if (simulationTimerRef.current) clearInterval(simulationTimerRef.current);
      if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
    };
  }, []);

  const mapRouteCoordinates = activeRoute?.stops
    .filter((s) => s.longitude !== undefined && s.latitude !== undefined)
    .map((s) => [s.longitude!, s.latitude!] as [number, number]) || [];

  const defaultCenter = [79.8612, 6.9271] as [number, number];
  const mapCenter = currentLocation
    ? ([currentLocation.longitude, currentLocation.latitude] as [number, number])
    : mapRouteCoordinates.length > 0
    ? mapRouteCoordinates[Math.floor(mapRouteCoordinates.length / 2)]
    : defaultCenter;

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="flex items-center justify-between px-6 py-4 border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <Navigation className="h-6 w-6 text-emerald-500 animate-pulse" />
          <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent">
            Smart Transport System Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
            <Activity className="h-3 w-3 animate-pulse" />
            Gateway Live
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold">
            <ShieldCheck className="h-3 w-3" />
            Services Connected
          </div>
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
        <div className="lg:col-span-4 flex flex-col gap-6">
          <Card className="border-slate-900 bg-slate-900/50 backdrop-blur-sm shadow-xl">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-semibold text-slate-200">Route Selector</CardTitle>
              <CardDescription className="text-slate-400">Choose a transit route to display and monitor.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Select Route</label>
                <Select
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                  className="bg-slate-950 border-slate-800 text-slate-100 hover:border-slate-700"
                >
                  {routes.length === 0 ? (
                    <option value="">No routes found</option>
                  ) : (
                    routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.routeNumber} - {r.name}
                      </option>
                    ))
                  )}
                </Select>
              </div>

              {activeRoute && (
                <div className="mt-2 p-4 rounded-lg bg-slate-950/60 border border-slate-900">
                  <h4 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
                    <Layers className="h-4 w-4 text-emerald-500" />
                    Stops Sequence ({activeRoute.stops.length} Stops)
                  </h4>
                  <div className="relative border-l border-slate-800 pl-4 ml-2 space-y-4">
                    {activeRoute.stops.map((stop, index) => (
                      <div key={stop.stopId} className="relative">
                        <div className={`absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-slate-950 ${index === closestStopIndex ? 'bg-emerald-400 animate-ping' : 'bg-slate-700'}`} />
                        <p className={`text-xs font-semibold ${index === closestStopIndex ? 'text-emerald-400 font-bold' : 'text-slate-400'}`}>
                          {index + 1}. {stop.name}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-900 bg-slate-900/50 backdrop-blur-sm shadow-xl">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-semibold text-slate-200">GPS Location Simulator</CardTitle>
              <CardDescription className="text-slate-400">Trigger live GPS tracking telemetry.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex gap-4">
                <div className="flex-1 flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Bus Identifier</label>
                  <Input
                    value={busId}
                    onChange={(e) => setBusId(e.target.value)}
                    placeholder="e.g. BUS001"
                    className="bg-slate-950 border-slate-800 text-slate-100 placeholder-slate-600 focus-visible:ring-emerald-500"
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    onClick={handleToggleSimulation}
                    variant={isSimulating ? "destructive" : "default"}
                    className={`w-full cursor-pointer h-10 font-bold transition-all ${!isSimulating ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400' : ''}`}
                  >
                    {isSimulating ? (
                      <span className="flex items-center gap-2">
                        <Pause className="h-4 w-4 fill-current" /> Pause Sim
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Play className="h-4 w-4 fill-current" /> Start Sim
                      </span>
                    )}
                  </Button>
                </div>
              </div>

              {currentLocation && (
                <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/10 flex flex-col gap-2">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Live Redis State (Fast Read)</h4>
                  <div className="grid grid-cols-2 gap-4 mt-1">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Latitude</p>
                      <p className="text-sm font-mono font-bold text-slate-200">{currentLocation.latitude.toFixed(5)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">Longitude</p>
                      <p className="text-sm font-mono font-bold text-slate-200">{currentLocation.longitude.toFixed(5)}</p>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-500 font-mono mt-1">
                    Last update: {new Date(currentLocation.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-900 bg-slate-900/50 backdrop-blur-sm shadow-xl flex-1 min-h-[200px] flex flex-col overflow-hidden">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <CardTitle className="text-sm font-semibold text-slate-200">System Logs</CardTitle>
                <CardDescription className="text-[10px] text-slate-400">Live system events and telemetry.</CardDescription>
              </div>
              <Button size="icon" variant="ghost" onClick={fetchRoutes} className="h-7 w-7 text-slate-400 hover:text-slate-200 cursor-pointer">
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="flex-1 p-0 overflow-y-auto font-mono text-[10px] bg-slate-950 border-t border-slate-900 text-slate-400 p-4 leading-relaxed space-y-1.5 h-[180px]">
              {systemLogs.length === 0 ? (
                <p className="text-slate-600">No events logged yet.</p>
              ) : (
                systemLogs.map((log, i) => (
                  <p key={i} className={log.includes("Posted") ? "text-emerald-400/90" : log.includes("Error") || log.includes("Failed") ? "text-red-400" : ""}>
                    {log}
                  </p>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-8 h-[600px] lg:h-auto min-h-[500px] flex flex-col">
          <Card className="flex-1 border-slate-900 bg-slate-900/50 backdrop-blur-sm shadow-xl overflow-hidden p-0 relative flex flex-col">
            <div className="absolute top-4 left-4 z-10 p-2.5 rounded-lg bg-slate-950/80 backdrop-blur-md border border-slate-900 shadow-lg pointer-events-none flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <MapPin className="h-4 w-4 text-emerald-500" />
                Live Transit Map
              </div>
              <div className="flex items-center gap-4 text-[10px] text-slate-400 mt-0.5">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Active Bus</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Route Stop</span>
              </div>
            </div>

            <Map center={mapCenter} zoom={currentLocation ? 13 : 11} className="w-full h-full">
              <MapControls />
              
              {actualRouteCoordinates.length > 0 ? (
                <MapRoute coordinates={actualRouteCoordinates} color="#10b981" width={5} />
              ) : mapRouteCoordinates.length > 0 ? (
                <MapRoute coordinates={mapRouteCoordinates} color="#10b981" width={5} />
              ) : null}

              {activeRoute?.stops.map((stop) => (
                stop.longitude !== undefined && stop.latitude !== undefined && (
                  <MapMarker
                    key={stop.stopId}
                    coordinate={[stop.longitude!, stop.latitude!]}
                    color="#10b981"
                    popupText={`Stop: ${stop.name} (Seq ${stop.sequence})`}
                  />
                )
              ))}

              {currentLocation && (
                <MapMarker
                  coordinate={[currentLocation.longitude, currentLocation.latitude]}
                  color="#3b82f6"
                  popupText={`Bus: ${currentLocation.busId}<br/>Lat: ${currentLocation.latitude.toFixed(4)}<br/>Lng: ${currentLocation.longitude.toFixed(4)}`}
                />
              )}
            </Map>
          </Card>
        </div>
      </main>
    </div>
  );
}
