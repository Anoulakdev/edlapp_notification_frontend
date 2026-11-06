"use client";

import { useState, useEffect, useRef } from "react";
import { Modal } from "@/components/ui/Modal";
import {
  AlertTriangle,
  FileText,
  MapPin,
  User,
  Clock,
  Phone,
  UserCheck,
  Wrench,
  Send,
  Inbox,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Volume2,
  Activity,
  MessageSquare,
} from "lucide-react";
import { loadLeaflet, ASSET_BASE_URL } from "@/lib/utils";
import { ProblemDoc } from "@/schemas/problemdoc";
import { axiosInstance } from "@/lib/axiosInstance";
import { toast } from "react-toastify";
import moment from "moment";

const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const transitPoints = [
  { name: "Paksan", lat: 18.385800, lng: 103.658500 },
  { name: "Thakhek", lat: 17.411500, lng: 104.806000 },
  { name: "Seno", lat: 16.698000, lng: 104.996000 }
];

const getWaypoints = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const minLat = Math.min(lat1, lat2);
  const maxLat = Math.max(lat1, lat2);
  const dist = getDistance(lat1, lng1, lat2, lng2);
  if (dist < 100) return [];

  const intermediate = transitPoints.filter(p => p.lat > minLat && p.lat < maxLat);
  if (lat1 > lat2) {
    intermediate.sort((a, b) => b.lat - a.lat);
  } else {
    intermediate.sort((a, b) => a.lat - b.lat);
  }
  return intermediate;
};

interface ViewProblemdocModalProps {
  open: boolean;
  onClose: () => void;
  selectedDoc: ProblemDoc | null;
}

export function ViewProblemdocModal({ open, onClose, selectedDoc }: ViewProblemdocModalProps) {
  const viewMapRef = useRef<any>(null);
  const userMarkerRef = useRef<any>(null);
  const routePolylineRef = useRef<any>(null);
  const userLocRef = useRef<{ lat: number; lng: number } | null>(null);

  const [hasUserLoc, setHasUserLoc] = useState(false);
  const [hasRoute, setHasRoute] = useState(false);

  const [docDetail, setDocDetail] = useState<ProblemDoc | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeTab, setActiveTab] = useState<"document" | "repair">("document");

  // Reset view map state on close
  useEffect(() => {
    if (!open) {
      setHasUserLoc(false);
      setHasRoute(false);
      userLocRef.current = null;
      userMarkerRef.current = null;
      routePolylineRef.current = null;
      setActiveTab("document");
    }
  }, [open]);

  // Invalidate size when activeTab changes back to "document"
  useEffect(() => {
    if (activeTab === "document" && viewMapRef.current) {
      setTimeout(() => {
        if (viewMapRef.current) {
          viewMapRef.current.invalidateSize();
        }
      }, 100);
    }
  }, [activeTab]);

  // Fetch details from findone API when open
  useEffect(() => {
    if (open && selectedDoc?.id) {
      const fetchDetail = async () => {
        setLoadingDetail(true);
        try {
          const res = await axiosInstance.get(`/problemdocs/${selectedDoc.id}`);
          setDocDetail(res.data);
        } catch (err) {
          console.error("Failed to load problem doc details:", err);
          toast.error("ບໍ່ສາມາດໂຫຼດຂໍ້ມູນລະອຽດໄດ້");
        } finally {
          setLoadingDetail(false);
        }
      };
      fetchDetail();
    } else {
      setDocDetail(null);
      setLoadingDetail(false);
    }
  }, [open, selectedDoc?.id]);

  const displayDoc = docDetail || selectedDoc;

  const viewUrl = displayDoc?.problemImg
    ? `${ASSET_BASE_URL}/upload/problem/${displayDoc.problemImg}`
    : "";
  const viewTitle = displayDoc?.fullName || "";

  const handleCenterTarget = () => {
    if (viewMapRef.current && selectedDoc?.lat && selectedDoc?.lng) {
      viewMapRef.current.setView([parseFloat(String(selectedDoc.lat)), parseFloat(String(selectedDoc.lng))], 16);
    }
  };

  const handleCenterUser = () => {
    if (viewMapRef.current && userLocRef.current) {
      viewMapRef.current.setView([userLocRef.current.lat, userLocRef.current.lng], 16);
    }
  };

  const handleFitRoute = () => {
    if (viewMapRef.current && routePolylineRef.current) {
      viewMapRef.current.fitBounds(routePolylineRef.current.getBounds(), { padding: [50, 50] });
    }
  };

  // Load Leaflet and initialize map on view details open
  useEffect(() => {
    let mapInstance: any = null;
    let watchId: number | null = null;
    let mapActive = true;

    if (open && selectedDoc?.lat && selectedDoc?.lng) {
      const initialLat = parseFloat(String(selectedDoc.lat));
      const initialLng = parseFloat(String(selectedDoc.lng));

      if (!isNaN(initialLat) && !isNaN(initialLng)) {
        loadLeaflet().then((L) => {
          if (!mapActive) return;
          const container = document.getElementById("view-map-container");
          if (!container) return;

          if (viewMapRef.current) {
            try {
              viewMapRef.current.remove();
            } catch (_) { }
            viewMapRef.current = null;
          }

          if ((container as any)._leaflet_id) {
            delete (container as any)._leaflet_id;
          }

          mapInstance = L.map("view-map-container").setView([initialLat, initialLng], 16);
          viewMapRef.current = mapInstance;

          L.tileLayer("https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
            maxZoom: 20,
            subdomains: ["mt0", "mt1", "mt2", "mt3"],
            attribution: '&copy; <a href="https://www.google.com/maps">Google Maps</a>',
          }).addTo(mapInstance);

          const DefaultIcon = L.icon({
            iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
            shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
            iconSize: [25, 41],
            iconAnchor: [12, 41],
            popupAnchor: [1, -34],
            shadowSize: [41, 41]
          });

          const targetMarker = L.marker([initialLat, initialLng], {
            icon: DefaultIcon
          }).addTo(mapInstance);
          const safeFullName = String(selectedDoc.fullName || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
          targetMarker.bindPopup(`<b>ຈຸດແຈ້ງບັນຫາ: ${safeFullName}</b>`).openPopup();

          // Get user's current location and calculate route in real-time
          let lastRoutedLoc: { lat: number; lng: number } | null = null;
          let activeRouteController: AbortController | null = null;

          if (navigator.geolocation) {
            const startWatching = (highAccuracy: boolean) => {
              watchId = navigator.geolocation.watchPosition(
                (position) => {
                  const currentLat = position.coords.latitude;
                  const currentLng = position.coords.longitude;

                  userLocRef.current = { lat: currentLat, lng: currentLng };
                  setHasUserLoc(true);

                  const UserIcon = L.divIcon({
                    className: "custom-user-icon",
                    html: `
                      <div class="relative flex h-4 w-4">
                        <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                        <span class="relative inline-flex rounded-full h-4 w-4 bg-blue-500 border-2 border-white shadow-md"></span>
                      </div>
                    `,
                    iconSize: [16, 16],
                    iconAnchor: [8, 8]
                  });

                  if (userMarkerRef.current) {
                    userMarkerRef.current.setLatLng([currentLat, currentLng]);
                  } else {
                    userMarkerRef.current = L.marker([currentLat, currentLng], { icon: UserIcon }).addTo(mapInstance);
                    userMarkerRef.current.bindPopup("<b>ຕຳແໜ່ງປັດຈຸບັນຂອງທ່ານ</b>");
                  }

                  // Skip re-requesting OSRM route if user moved less than ~15 meters
                  if (lastRoutedLoc) {
                    const dLat = (currentLat - lastRoutedLoc.lat) * 111320;
                    const dLng =
                      (currentLng - lastRoutedLoc.lng) *
                      111320 *
                      Math.cos((currentLat * Math.PI) / 180);
                    const movedMeters = Math.hypot(dLat, dLng);
                    if (movedMeters < 15) {
                      return;
                    }
                  }
                  lastRoutedLoc = { lat: currentLat, lng: currentLng };

                  if (activeRouteController) {
                    activeRouteController.abort();
                  }

                  const waypoints = getWaypoints(currentLat, currentLng, initialLat, initialLng);
                  const waypointStrings = waypoints.map(w => `${w.lng},${w.lat}`).join(";");

                  const routeUrl = waypointStrings
                    ? `https://router.project-osrm.org/route/v1/driving/${currentLng},${currentLat};${waypointStrings};${initialLng},${initialLat}?overview=full&geometries=geojson`
                    : `https://router.project-osrm.org/route/v1/driving/${currentLng},${currentLat};${initialLng},${initialLat}?overview=full&geometries=geojson`;

                  const controller = new AbortController();
                  activeRouteController = controller;
                  const timeoutId = setTimeout(() => controller.abort(), 4000);

                  fetch(routeUrl, { signal: controller.signal })
                    .then((res) => {
                      clearTimeout(timeoutId);
                      if (!res.ok) throw new Error(`OSRM status ${res.status}`);
                      return res.json();
                    })
                    .then((data) => {
                      if (!mapActive) return;
                      if (data.routes && data.routes[0]) {
                        const coords = data.routes[0].geometry.coordinates;
                        const latLngs = coords.map((coord: any) => [coord[1], coord[0]]);

                        if (routePolylineRef.current) {
                          mapInstance.removeLayer(routePolylineRef.current);
                        }

                        routePolylineRef.current = L.polyline(latLngs, {
                          color: "#3b82f6",
                          weight: 5,
                          opacity: 0.8,
                          lineJoin: "round"
                        }).addTo(mapInstance);

                        setHasRoute(true);
                      }
                    })
                    .catch(() => {
                      clearTimeout(timeoutId);
                      // Graceful fallback to direct dashed line if OSRM is blocked or unavailable
                      if (!mapActive) return;
                      if (routePolylineRef.current) {
                        mapInstance.removeLayer(routePolylineRef.current);
                      }
                      routePolylineRef.current = L.polyline(
                        [
                          [currentLat, currentLng],
                          [initialLat, initialLng],
                        ],
                        {
                          color: "#3b82f6",
                          weight: 4,
                          opacity: 0.7,
                          dashArray: "8, 8",
                          lineJoin: "round",
                        }
                      ).addTo(mapInstance);
                      setHasRoute(true);
                    });
                },
                (error) => {
                  console.warn(`Geolocation error (highAccuracy=${highAccuracy}, code=${error.code}):`, error.message);
                  if (highAccuracy && (error.code === error.TIMEOUT || error.code === error.POSITION_UNAVAILABLE)) {
                    if (watchId !== null) {
                      navigator.geolocation.clearWatch(watchId);
                    }
                    startWatching(false);
                  }
                },
                {
                  enableHighAccuracy: highAccuracy,
                  timeout: highAccuracy ? 8000 : 15000,
                  maximumAge: 30000,
                }
              );
            };
            startWatching(true);
          }

          setTimeout(() => {
            if (mapInstance && mapActive) {
              mapInstance.invalidateSize();
            }
          }, 250);
        }).catch((err) => {
          console.error("Failed to load Leaflet for view map:", err);
        });
      }
    }

    return () => {
      mapActive = false;
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }
      if (viewMapRef.current) {
        try {
          viewMapRef.current.remove();
        } catch (_) { }
        viewMapRef.current = null;
      }
    };
  }, [open, selectedDoc?.id, selectedDoc?.lat, selectedDoc?.lng, selectedDoc?.fullName]);

  const getStatusBadgeClass = (statusId?: number | null) => {
    if (statusId === 1) {
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
    } else if (statusId === 2) {
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
    } else if (statusId === 3) {
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
    } else if (statusId === 4) {
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300";
    } else if (statusId === 5) {
      return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300";
    }
    return "bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-300";
  };

  const modalTitle = (
    <div className="flex items-center justify-between w-full pr-4">
      <span className="text-lg font-bold text-slate-800 dark:text-slate-200">ເບິ່ງຂໍ້ມູນ: ແຈ້ງບັນຫາ</span>
      {displayDoc?.problemstatus?.callcenter && (
        <span className={`inline-flex items-center px-3 py-1 rounded-full text-lg font-bold ${getStatusBadgeClass(displayDoc.problemstatusId)}`}>
          {displayDoc.problemstatus.callcenter}
        </span>
      )}
    </div>
  );

  return (
    <Modal open={open} onClose={onClose} title={modalTitle} size="2xl">
      <div className="flex flex-col h-auto max-h-[80vh] lg:h-[75vh] lg:max-h-[75vh] overflow-y-auto lg:overflow-hidden pr-1 lg:pr-0 scrollbar-thin" style={{ fontFamily: "'Noto Sans Lao', sans-serif" }}>

        {/* Tabs selectors */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 mb-4 shrink-0">
          <button
            onClick={() => setActiveTab("document")}
            className={`py-2 px-4 text-base font-bold border-b-2 transition-all ${activeTab === "document"
              ? "border-blue-500 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
              }`}
          >
            ຂໍ້ມູນເອກະສານ
          </button>
          <button
            onClick={() => setActiveTab("repair")}
            className={`py-2 px-4 text-base font-bold border-b-2 transition-all ${activeTab === "repair"
              ? "border-blue-500 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
              }`}
          >
            ຂໍ້ມູນການສ້ອມແປງ
          </button>
        </div>

        {/* Tab 1: Document Details */}
        <div className={activeTab === "document" ? "flex-1 flex flex-col lg:grid lg:grid-cols-12 gap-6 overflow-visible lg:overflow-hidden" : "hidden"}>
          {/* Left Side: Data info */}
          <div className="w-full lg:col-span-5 flex flex-col gap-5 overflow-y-visible lg:overflow-y-auto pr-0 lg:pr-2 scrollbar-thin">
            {/* Title & Description */}
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">ຊື່ ແລະ ນາມສະກຸນ</span>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 leading-snug break-all">
                    {displayDoc?.fullName}
                  </h3>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">ເບີໂທລະສັບ</span>
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-350">{displayDoc?.tel}</span>
                </div>
              </div>

              {displayDoc?.description && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">ລາຍລະອຽດບັນຫາ</span>
                  <p className="text-xs text-slate-650 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/30 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/80 whitespace-pre-line leading-relaxed">
                    {displayDoc.description}
                  </p>
                </div>
              )}
            </div>

            {/* Classification Panel - 2 items on the same row */}
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-xs text-slate-400 font-medium">ປະເພດບັນຫາ</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">
                    {displayDoc?.problemtype?.name || "-"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 min-w-0 border-l border-slate-200 dark:border-slate-800 pl-3">
                <FileText className="w-5 h-5 text-blue-500 shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-xs text-slate-400 font-medium">ຊ່ອງທາງຮັບແຈ້ງ</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">
                    {displayDoc?.sourcetype?.name || "-"}
                  </span>
                </div>
              </div>
            </div>

            {/* Location Panel */}
            <div className="flex flex-col gap-3">
              <h4 className="text-sm font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                ເຂດພື້ນທີ່ແຈ້ງບັນຫາ
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col">
                  <span className="text-xs text-slate-400 mb-0.5">ແຂວງ</span>
                  <span className="text-sm font-bold text-slate-750 dark:text-slate-300">
                    {displayDoc?.province?.province_name || "-"}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col">
                  <span className="text-xs text-slate-400 mb-0.5">ເມືອງ</span>
                  <span className="text-sm font-bold text-slate-750 dark:text-slate-300">
                    {displayDoc?.district?.district_name || "-"}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col col-span-2">
                  <span className="text-xs text-slate-400 mb-0.5">ບ້ານ</span>
                  <span className="text-sm font-bold text-slate-750 dark:text-slate-300">
                    {displayDoc?.village?.village_name || "-"}
                  </span>
                </div>
                {displayDoc?.lat !== undefined && displayDoc?.lat !== null && (
                  <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col">
                    <span className="text-xs text-slate-400 mb-0.5">Latitude (ເສັ້ນຂະໜານ)</span>
                    <span className="text-sm font-bold text-slate-750 dark:text-slate-300">
                      {displayDoc.lat}
                    </span>
                  </div>
                )}
                {displayDoc?.lng !== undefined && displayDoc?.lng !== null && (
                  <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col">
                    <span className="text-xs text-slate-400 mb-0.5">Longitude (ເສັ້ນແວງ)</span>
                    <span className="text-sm font-bold text-slate-750 dark:text-slate-300">
                      {displayDoc.lng}
                    </span>
                  </div>
                )}
              </div>
              <h4 className="text-sm font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                ສູນສ້ອມແປງເມືອງ
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col col-span-2">
                  <span className="text-sm font-bold text-slate-750 dark:text-slate-300">
                    {displayDoc?.branch?.name || "-"}, {displayDoc?.repairDistrict?.name || "-"}
                  </span>
                </div>
              </div>
            </div>

            {/* Creator Information */}
            <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                <User className="w-5 h-5 text-slate-400" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs text-slate-400">ຜູ້ສ້າງເອກະສານ</span>
                <span className="text-sm font-semibold text-slate-750 dark:text-slate-350 truncate">
                  {loadingDetail && !docDetail ? (
                    <span className="text-slate-450 italic">ກຳລັງໂຫຼດ...</span>
                  ) : (
                    displayDoc?.createdName || (displayDoc?.createdBy?.employee
                      ? `${displayDoc.createdBy.employee.first_name} ${displayDoc.createdBy.employee.last_name}`
                      : displayDoc?.createdBy?.username || "-")
                  )}
                </span>
                {displayDoc?.createdTel && (
                  <span className="text-xs text-slate-455 dark:text-slate-500">
                    ເບີໂທ: {displayDoc.createdTel}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Side: Map & File Preview */}
          <div className="w-full lg:col-span-7 h-auto lg:h-full flex flex-col gap-4 overflow-visible lg:overflow-hidden">
            {/* Top: Map */}
            <div className="h-[280px] lg:h-auto lg:flex-[1.5] lg:min-h-[250px] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-900/40 relative shrink-0 lg:shrink">
              {selectedDoc?.lat && selectedDoc?.lng ? (
                <>
                  <div id="view-map-container" className="w-full h-full z-10" />

                  {/* Floating Action Controls */}
                  <div className="absolute bottom-4 right-4 z-[1000] flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleCenterTarget}
                      className="p-2.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-750 dark:text-slate-250 rounded-full shadow-lg border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center"
                      title="ຈຸດເກີດເຫດ"
                    >
                      <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </button>
                    {/* Fit Route Bounds Button */}
                    {hasRoute && (
                      <button
                        type="button"
                        onClick={handleFitRoute}
                        className="p-2.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-750 dark:text-slate-250 rounded-full shadow-lg border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center"
                        title="ຂະຫຍາຍໃຫ້ເຫັນເສັ້ນທາງທັງໝົດ"
                      >
                        <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L16 4m0 13V4m0 0L9 7" />
                        </svg>
                      </button>
                    )}
                    {/* Center on User Location Button */}
                    {hasUserLoc && (
                      <button
                        type="button"
                        onClick={handleCenterUser}
                        className="p-2.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-750 dark:text-slate-250 rounded-full shadow-lg border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center"
                        title="ຕຳແໜ່ງປັດຈຸບັນ"
                      >
                        <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2m0 14v2m9-9h-2M5 12H3m14 0a5 5 0 11-10 0 5 5 0 0110 0z" />
                          <circle cx="12" cy="12" r="2" fill="currentColor" />
                        </svg>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                  <MapPin className="w-10 h-10" />
                  <span className="text-sm">ບໍ່ມີຂໍ້ມູນຕຳແໜ່ງເທິງແຜນທີ່</span>
                </div>
              )}
            </div>

            {/* Bottom: File Preview */}
            <div className="h-[220px] lg:h-auto lg:flex-1 lg:min-h-[150px] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-900/40 flex flex-col shrink-0 lg:shrink">
              {viewUrl ? (
                <div className="w-full h-full overflow-auto flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-900">
                  <img
                    src={viewUrl}
                    alt={viewTitle}
                    className="max-w-full h-auto max-h-full object-contain rounded-lg shadow-sm"
                  />
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                  <FileText className="w-10 h-10" />
                  <span className="text-sm">ບໍ່ພົບຮູບພາບ</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tab 2: Repair Info */}
        <div className={activeTab === "repair" ? "flex-1 flex flex-col lg:grid lg:grid-cols-12 gap-5 overflow-visible lg:overflow-hidden" : "hidden"}>
          {displayDoc?.problemAssigns ? (
            <>
              {/* Left Side: Assignment & Action details */}
              <div className="w-full lg:col-span-6 flex flex-col gap-3.5 overflow-y-visible lg:overflow-y-auto pr-0 lg:pr-2 scrollbar-thin">

                {/* 1. Workflow & Assignment Timeline */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3.5">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800/80">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                        <Activity className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                          ຂະບວນການດຳເນີນງານ
                        </h4>
                        <p className="text-[10px] text-slate-400">ປະຫວັດການມອບ-ຮັບ ແລະ ແກ້ໄຂວຽກ</p>
                      </div>
                    </div>

                    {displayDoc.problemAssigns.userActiveId ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        ແກ້ໄຂສຳເລັດ
                      </span>
                    ) : displayDoc.problemAssigns.userReceiverId ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/40">
                        <Clock className="w-3.5 h-3.5 text-blue-500" />
                        ກຳລັງແກ້ໄຂ
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40">
                        <Send className="w-3.5 h-3.5 text-indigo-500" />
                        ມອບວຽກແລ້ວ
                      </span>
                    )}
                  </div>

                  {/* Connected Timeline */}
                  <div className="relative pl-6 space-y-3.5 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-200 dark:before:bg-slate-800">
                    {/* Step 1: ຜູ້ມອບວຽກ */}
                    <div className="relative">
                      <div className="absolute -left-6 top-1 w-6 h-6 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border-2 border-indigo-500 flex items-center justify-center shrink-0 shadow-xs">
                        <Send className="w-2.5 h-2.5" />
                      </div>
                      <div className="bg-slate-50/70 dark:bg-slate-950/40 hover:bg-slate-50 dark:hover:bg-slate-900/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/80 transition-colors space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 rounded">
                              ຜູ້ມອບວຽກ
                            </span>
                            <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                              {displayDoc.problemAssigns.userSend?.employee
                                ? `${displayDoc.problemAssigns.userSend.employee.first_name} ${displayDoc.problemAssigns.userSend.employee.last_name}`
                                : "-"}
                            </span>
                            {displayDoc.problemAssigns.userSend?.employee?.emp_code && (
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                ({displayDoc.problemAssigns.userSend.employee.emp_code})
                              </span>
                            )}
                          </div>
                          {displayDoc.problemAssigns.userSend?.employee?.tel && (
                            <a
                              href={`tel:${displayDoc.problemAssigns.userSend.employee.tel}`}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 transition-colors"
                            >
                              <Phone className="w-3 h-3 text-indigo-500" />
                              <span>{displayDoc.problemAssigns.userSend.employee.tel}</span>
                            </a>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                          <div className="flex items-center gap-1 text-slate-500">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>ເວລາມອບ: </span>
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {displayDoc.problemAssigns.sendAt
                                ? moment(displayDoc.problemAssigns.sendAt).format("DD/MM/YYYY HH:mm:ss")
                                : moment(displayDoc.problemAssigns.createdAt).format("DD/MM/YYYY HH:mm:ss")}
                            </span>
                          </div>
                          {displayDoc.problemAssigns.sendTime !== undefined && displayDoc.problemAssigns.sendTime !== null && (
                            <span className="font-medium text-indigo-600 dark:text-indigo-400 text-[10px]">
                              ໃຊ້ເວລາ {displayDoc.problemAssigns.sendTime} ນາທີ
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Step 2: ຜູ້ຮັບວຽກ (if present) */}
                    {Boolean(displayDoc.problemAssigns.userReceiverId) && (
                      <div className="relative">
                        <div className="absolute -left-6 top-1 w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border-2 border-blue-500 flex items-center justify-center shrink-0 shadow-xs">
                          <Inbox className="w-2.5 h-2.5" />
                        </div>
                        <div className="bg-slate-50/70 dark:bg-slate-950/40 hover:bg-slate-50 dark:hover:bg-slate-900/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/80 transition-colors space-y-1.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded">
                                ຜູ້ຮັບວຽກ
                              </span>
                              <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                                {displayDoc.problemAssigns.userReceiver?.employee
                                  ? `${displayDoc.problemAssigns.userReceiver.employee.first_name} ${displayDoc.problemAssigns.userReceiver.employee.last_name}`
                                  : "-"}
                              </span>
                              {displayDoc.problemAssigns.userReceiver?.employee?.emp_code && (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                  ({displayDoc.problemAssigns.userReceiver.employee.emp_code})
                                </span>
                              )}
                            </div>
                            {displayDoc.problemAssigns.userReceiver?.employee?.tel && (
                              <a
                                href={`tel:${displayDoc.problemAssigns.userReceiver.employee.tel}`}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-blue-600 transition-colors"
                              >
                                <Phone className="w-3 h-3 text-blue-500" />
                                <span>{displayDoc.problemAssigns.userReceiver.employee.tel}</span>
                              </a>
                            )}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                            <div className="flex items-center gap-1 text-slate-500">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>ເວລາຮັບ: </span>
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {displayDoc.problemAssigns.receiveAt
                                  ? moment(displayDoc.problemAssigns.receiveAt).format("DD/MM/YYYY HH:mm:ss")
                                  : moment(displayDoc.problemAssigns.createdAt).format("DD/MM/YYYY HH:mm:ss")}
                              </span>
                            </div>
                            {displayDoc.problemAssigns.receiveTime !== undefined && displayDoc.problemAssigns.receiveTime !== null && (
                              <span className="font-medium text-blue-600 dark:text-blue-400 text-[10px]">
                                ໃຊ້ເວລາ {displayDoc.problemAssigns.receiveTime} ນາທີ
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Step 3: ຜູ້ແກ້ໄຂວຽກ (if present) */}
                    {Boolean(displayDoc.problemAssigns.userActiveId) && (
                      <div className="relative">
                        <div className="absolute -left-6 top-1 w-6 h-6 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border-2 border-emerald-500 flex items-center justify-center shrink-0 shadow-xs">
                          <CheckCircle2 className="w-3 h-3" />
                        </div>
                        <div className="bg-slate-50/70 dark:bg-slate-950/40 hover:bg-slate-50 dark:hover:bg-slate-900/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/80 transition-colors space-y-1.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">
                                ຜູ້ແກ້ໄຂວຽກ
                              </span>
                              <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                                {displayDoc.problemAssigns.userActive?.employee
                                  ? `${displayDoc.problemAssigns.userActive.employee.first_name} ${displayDoc.problemAssigns.userActive.employee.last_name}`
                                  : "-"}
                              </span>
                              {displayDoc.problemAssigns.userActive?.employee?.emp_code && (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                  ({displayDoc.problemAssigns.userActive.employee.emp_code})
                                </span>
                              )}
                            </div>
                            {displayDoc.problemAssigns.userActive?.employee?.tel && (
                              <a
                                href={`tel:${displayDoc.problemAssigns.userActive.employee.tel}`}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-emerald-600 transition-colors"
                              >
                                <Phone className="w-3 h-3 text-emerald-500" />
                                <span>{displayDoc.problemAssigns.userActive.employee.tel}</span>
                              </a>
                            )}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                            <div className="flex items-center gap-1 text-slate-500">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>ເວລາແກ້ໄຂ: </span>
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {displayDoc.problemAssigns.activeAt
                                  ? moment(displayDoc.problemAssigns.activeAt).format("DD/MM/YYYY HH:mm:ss")
                                  : moment(displayDoc.problemAssigns.updatedAt).format("DD/MM/YYYY HH:mm:ss")}
                              </span>
                            </div>
                            {displayDoc.problemAssigns.activeTime !== undefined && displayDoc.problemAssigns.activeTime !== null && (
                              <span className="font-medium text-emerald-600 dark:text-emerald-400 text-[10px]">
                                ໃຊ້ເວລາ {displayDoc.problemAssigns.activeTime} ນາທີ
                              </span>
                            )}
                          </div>
                          {(displayDoc.problemAssigns.typeRepair?.name ||
                            displayDoc.problemAssigns.voltage?.name ||
                            displayDoc.problemAssigns.carRepair) && (
                              <div className="flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-slate-200/50 dark:border-slate-800/50 text-[10px]">
                                {displayDoc.problemAssigns.typeRepair?.name && (
                                  <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/50 dark:border-blue-900/40 font-medium">
                                    ປະເພດສ້ອມແປງ: {displayDoc.problemAssigns.typeRepair.name}
                                  </span>
                                )}
                                {displayDoc.problemAssigns.voltage?.name && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/50 dark:border-amber-900/40 font-medium">
                                    ແຮງດັນ: {displayDoc.problemAssigns.voltage.name}
                                  </span>
                                )}
                                {displayDoc.problemAssigns.carRepair && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-900/40 font-medium">
                                    ນຳໃຊ້ລົດອູ່ສ້ອມແປງ
                                  </span>
                                )}
                              </div>
                            )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. ລາຍງານການແກ້ໄຂ (Comment / Note) */}
                {displayDoc.problemAssigns.commentText && (
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                      <MessageSquare className="w-4 h-4 text-blue-500" />
                      <span className="uppercase tracking-wide">ລາຍງານການແກ້ໄຂ</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800/80 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed font-normal">
                      {displayDoc.problemAssigns.commentText}
                    </div>
                  </div>
                )}

                {/* 3. ອຸປະກອນທີ່ນຳໃຊ້ໃນການສ້ອມແປງ (Equipments Used) */}
                {displayDoc.problemAssigns.problemEquipments &&
                  displayDoc.problemAssigns.problemEquipments.length > 0 && (
                    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                          <Wrench className="w-4 h-4 text-amber-500" />
                          <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                            ອຸປະກອນທີ່ນຳໃຊ້ໃນການສ້ອມແປງ
                          </h4>
                        </div>
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                          {displayDoc.problemAssigns.problemEquipments.length} ລາຍການ
                        </span>
                      </div>

                      <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                        {displayDoc.problemAssigns.problemEquipments.map((pe, idx) => (
                          <div
                            key={pe.id || idx}
                            className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3 hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span className="w-5 h-5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-[10px] font-bold shrink-0">
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-xs text-slate-800 dark:text-slate-200 truncate">
                                  {pe.equipment?.name || "ອຸປະກອນ"}
                                </div>
                                {pe.comment && (
                                  <div className="text-[10px] text-slate-400 mt-0.5">
                                    <span className="text-slate-500 dark:text-slate-400 italic truncate max-w-[220px]">
                                      ໝາຍເຫດ: {pe.comment}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="shrink-0">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-bold text-xs border border-amber-200/50 dark:border-amber-900/40 tabular-nums">
                                {pe.amount} {pe.equipment?.unit || "ອັນ"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              {/* Right Side: Media Previews */}
              <div className="w-full lg:col-span-6 flex flex-col gap-3.5 overflow-visible lg:overflow-hidden h-full">
                {/* Photo Preview Card */}
                <div className="flex-1 min-h-[300px] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900/80 shadow-xs flex flex-col">
                  {/* Card Header */}
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-blue-500" />
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                        ຮູບພາບການສ້ອມແປງ
                      </span>
                    </div>
                    {displayDoc.problemAssigns.commentImg && (
                      <a
                        href={`${ASSET_BASE_URL}/upload/comment/${displayDoc.problemAssigns.commentImg}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <span>ເບິ່ງຂະໜາດເຕັມ</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {/* Image Container */}
                  <div className="flex-1 w-full h-full min-h-[220px] p-3 flex items-center justify-center bg-slate-50/30 dark:bg-slate-950/20 overflow-auto">
                    {displayDoc.problemAssigns.commentImg ? (
                      <img
                        src={`${ASSET_BASE_URL}/upload/comment/${displayDoc.problemAssigns.commentImg}`}
                        alt="ຮູບພາບການສ້ອມແປງ"
                        className="max-w-full h-auto max-h-[380px] object-contain rounded-xl shadow-xs"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-400 gap-2 py-12">
                        <ImageIcon className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                        <span className="text-xs font-medium">ບໍ່ມີຮູບພາບປະກອບການສ້ອມແປງ</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Audio Player Card (if present) */}
                {displayDoc.problemAssigns.commentAudio && (
                  <div className="p-3.5 border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900/80 shadow-xs flex flex-col gap-2 shrink-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Volume2 className="w-4 h-4 text-indigo-500" />
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                          ສຽງບັນທຶກການແກ້ໄຂ
                        </span>
                      </div>
                      <span className="text-[10px] font-medium text-slate-400 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        ໄຟລ໌ສຽງ
                      </span>
                    </div>
                    <audio
                      src={`${ASSET_BASE_URL}/upload/audio/${displayDoc.problemAssigns.commentAudio}`}
                      controls
                      className="w-full h-9 rounded-lg"
                    />
                  </div>
                )}
              </div>
            </>
          ) : (
            // Tab 2: Empty state placeholder
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2.5 py-16 w-full col-span-12">
              <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center text-slate-400 mb-1">
                <AlertTriangle className="w-6 h-6 text-amber-500/80" />
              </div>
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">ຍັງບໍ່ມີຂໍ້ມູນການສ້ອມແປງ</span>
              <span className="text-xs text-slate-400 text-center max-w-sm">
                ເອກະສານນີ້ຍັງບໍ່ທັນໄດ້ຖືກມອບໝາຍ ຫຼື ດຳເນີນການສ້ອມແປງໃນລະບົບ
              </span>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
