import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { DeliveryRoute, LocationNode } from '../types/rescuegrid';
import { severityMarkerColor } from './StatusText';

interface EocMapProps {
  locations: LocationNode[];
  routes: DeliveryRoute[];
  heightClass?: string;
  selectedZoneId?: string | null;
  onSelectLocation?: (loc: LocationNode) => void;
}

export function EocMap({
  locations,
  routes,
  heightClass = 'h-[440px]',
  selectedZoneId,
  onSelectLocation,
}: EocMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [tileStyle, setTileStyle] = useState<'dark' | 'osm'>('dark');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [16.5062, 80.648],
      zoom: 12,
      zoomControl: true,
      attributionControl: true,
    });

    const tile = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; CARTO',
        maxZoom: 19,
      },
    ).addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tile;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url =
      tileStyle === 'dark'
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    const attribution =
      tileStyle === 'dark'
        ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; CARTO'
        : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

    tileLayerRef.current = L.tileLayer(url, { attribution, maxZoom: 19 }).addTo(map);
  }, [tileStyle]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];

    // Draw delivery routes first so markers sit above lines
    for (const route of routes) {
      if (route.alternativeGeometry && route.alternativeGeometry.length > 1) {
        L.polyline(route.alternativeGeometry, {
          color: '#F59E0B',
          weight: 2,
          dashArray: '6 6',
          opacity: 0.65,
        })
          .bindPopup(
            `<div style="font-size:12px;line-height:1.4">
              <strong>Direct Corridor (Avoided)</strong><br/>
              ${route.originName} &rarr; ${route.destinationName}<br/>
              Avoids: ${route.avoidedClosures.join(', ') || 'Reported closure'}
            </div>`,
          )
          .addTo(group);
      }

      if (route.geometry.length > 1) {
        const isRerouted = route.verificationStatus === 'Rerouted Around Reported Closure';
        L.polyline(route.geometry, {
          color: isRerouted ? '#14B8A6' : '#38BDF8',
          weight: 3.5,
          opacity: 0.9,
        })
          .bindPopup(
            `<div style="font-size:12px;line-height:1.45">
              <strong>Proposed Delivery Route</strong><br/>
              ${route.originName} &rarr; ${route.destinationName}<br/>
              Distance: <b>${route.distanceKm} km</b> &middot; ETA: <b>${route.durationMinutes} min</b><br/>
              Source: ${route.routeSource}<br/>
              Status: ${route.verificationStatus}<br/>
              <span style="color:#94A3B8;font-size:11px">${route.safetyDisclaimer}</span>
            </div>`,
          )
          .addTo(group);
      }
    }

    // Draw locations
    for (const loc of locations) {
      boundsPoints.push([loc.lat, loc.lng]);
      const isSelected = selectedZoneId === loc.id;

      if (loc.category === 'affected_zone') {
        const color = severityMarkerColor(loc.riskLevel);
        // Outer risk halo
        L.circle([loc.lat, loc.lng], {
          radius: Math.max(450, Math.min(1300, loc.population * 0.45)),
          color,
          weight: isSelected ? 2.5 : 1.2,
          fillColor: color,
          fillOpacity: isSelected ? 0.28 : 0.16,
        }).addTo(group);

        const marker = L.circleMarker([loc.lat, loc.lng], {
          radius: isSelected ? 9 : 7,
          color: '#060B16',
          weight: 2,
          fillColor: color,
          fillOpacity: 1,
        });

        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:190px">
            <div style="font-weight:600;color:#F8FAFC">${loc.name}</div>
            <div style="color:${color};font-weight:600;margin:2px 0">Priority #${loc.priorityRank} &middot; ${loc.riskLevel} Risk (${loc.riskScore}/100)</div>
            <div>Population: <b>${loc.population.toLocaleString()}</b></div>
            <div>Road Status: ${loc.roadStatus}</div>
            <div style="color:#94A3B8;margin-top:4px;font-size:11px">${loc.notes} (${loc.verificationStatus})</div>
          </div>`,
        );

        marker.on('click', () => {
          onSelectLocation?.(loc);
        });
        marker.addTo(group);
      } else if (loc.category === 'blocked_road') {
        const icon = L.divIcon({
          className: 'rescuegrid-blocked-marker',
          html: `<div style="width:22px;height:22px;background:#7F1D1D;border:2px solid #EF4444;color:#FCA5A5;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;border-radius:4px;">X</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        const marker = L.marker([loc.lat, loc.lng], { icon });
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:190px">
            <div style="font-weight:600;color:#FCA5A5">Reported Road Closure</div>
            <div style="font-weight:600;color:#F8FAFC">${loc.name}</div>
            <div style="color:#FBBF24;font-size:11px;margin:2px 0">${loc.verificationStatus}</div>
            <div style="color:#94A3B8;font-size:11px">${loc.notes}</div>
          </div>`,
        );
        marker.on('click', () => onSelectLocation?.(loc));
        marker.addTo(group);
      } else if (loc.category === 'warehouse' || loc.category === 'distribution_center') {
        const icon = L.divIcon({
          className: 'rescuegrid-hub-marker',
          html: `<div style="width:22px;height:22px;background:#1E3A8A;border:2px solid #38BDF8;color:#E0F2FE;font-weight:700;font-size:11px;display:flex;align-items:center;justify-content:center;border-radius:4px;">W</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        const marker = L.marker([loc.lat, loc.lng], { icon });
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45">
            <div style="font-weight:600;color:#38BDF8">${loc.category === 'warehouse' ? 'Supply Warehouse' : 'Distribution Center'}</div>
            <div style="font-weight:600;color:#F8FAFC">${loc.name}</div>
            <div style="color:#94A3B8;font-size:11px">${loc.notes}</div>
          </div>`,
        );
        marker.on('click', () => onSelectLocation?.(loc));
        marker.addTo(group);
      } else if (loc.category === 'shelter') {
        const icon = L.divIcon({
          className: 'rescuegrid-shelter-marker',
          html: `<div style="width:20px;height:20px;background:#115E59;border:2px solid #14B8A6;color:#CCFBF1;font-weight:700;font-size:11px;display:flex;align-items:center;justify-content:center;border-radius:4px;">S</div>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });
        const marker = L.marker([loc.lat, loc.lng], { icon });
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45">
            <div style="font-weight:600;color:#2DD4BF">Emergency Shelter</div>
            <div style="font-weight:600;color:#F8FAFC">${loc.name}</div>
            <div>Occupants (Sim): <b>${loc.population}</b></div>
            <div style="color:#94A3B8;font-size:11px">${loc.notes}</div>
          </div>`,
        );
        marker.on('click', () => onSelectLocation?.(loc));
        marker.addTo(group);
      }
    }

    if (boundsPoints.length > 0) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 13 });
    }
  }, [locations, routes, selectedZoneId, onSelectLocation]);

  return (
    <div className="border border-slate-700/60 bg-[var(--eoc-inset)] rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-700/60 bg-[var(--eoc-sidebar)]">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500" />
            Affected Zone
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center w-4 h-4 text-[10px] font-mono font-semibold bg-blue-900 border border-sky-400 text-sky-100 rounded-sm">
              W
            </span>
            Warehouse / Hub
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center w-4 h-4 text-[10px] font-mono font-semibold bg-teal-900 border border-teal-400 text-teal-100 rounded-sm">
              S
            </span>
            Shelter
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center w-4 h-4 text-[10px] font-mono font-semibold bg-red-950 border border-red-500 text-red-300 rounded-sm">
              X
            </span>
            Reported Closure
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-4 h-0.5 bg-teal-400" />
            Proposed Route
          </span>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-[var(--eoc-inset)] border border-slate-700/70 rounded-md">
          <button
            type="button"
            onClick={() => setTileStyle('dark')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              tileStyle === 'dark'
                ? 'bg-slate-800 text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Tactical Dark
          </button>
          <button
            type="button"
            onClick={() => setTileStyle('osm')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              tileStyle === 'osm'
                ? 'bg-slate-800 text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            OSM Standard
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className={`w-full ${heightClass} bg-[#0B1D2B] bg-[linear-gradient(to_right,rgba(56,189,248,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(56,189,248,0.07)_1px,transparent_1px)] bg-[size:36px_36px] ring-1 ring-inset ring-sky-400/20 shadow-[inset_0_0_48px_rgba(14,165,233,0.1)] [&_.leaflet-tile-pane]:brightness-125 [&_.leaflet-tile-pane]:contrast-110 [&_.leaflet-tile-pane]:saturate-115`}
      />
    </div>
  );
}
