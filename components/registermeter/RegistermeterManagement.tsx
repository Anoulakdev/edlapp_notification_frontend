"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Filter,
  FileText,
  Eye,
  ArrowRight,
  Forward,
  FileCheck,
  AlertTriangle,
} from "lucide-react";
import { useReactTable, getCoreRowModel, getPaginationRowModel, ColumnDef, flexRender } from "@tanstack/react-table";
import { toast } from "react-toastify";
import { axiosInstance } from "@/lib/axiosInstance";
import { io } from "socket.io-client";
import { getSocketUrl } from "@/lib/utils";
import moment from "moment";
import { ButtonTooltip } from "@/lib/Tooltip";
import { RegisterMeter } from "@/schemas/registermeter";

// Modals
import { AddRegistermeterModal } from "./AddRegistermeterModal";
import { EditRegistermeterModal } from "./EditRegistermeterModal";
import { DeleteRegistermeterModal } from "./DeleteRegistermeterModal";
import { ViewRegistermeterModal } from "./ViewRegistermeterModal";
import { ForwardRegistermeterModal } from "./ForwardRegistermeterModal";
import { RejectRegistermeterModal } from "./RejectRegistermeterModal";
import { RegistermeterPdfModal } from "./RegistermeterPdfModal";

function ForwardActionDropdown({
  doc,
  openForward,
  openReject,
}: {
  doc: RegisterMeter;
  openForward: (doc: RegisterMeter, mode: "create" | "update") => void;
  openReject: (doc: RegisterMeter) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });

  const toggleOpen = () => {
    if (!isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom + 6,
        left: Math.max(12, rect.right - 256),
      });
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleScroll = () => {
      setIsOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [isOpen]);

  return (
    <div className="relative shrink-0">
      <ButtonTooltip text="ເລືອກດຳເນີນການ">
        <button
          ref={buttonRef}
          type="button"
          onClick={toggleOpen}
          className={`group relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-medium transition-all duration-200 cursor-pointer ${
            isOpen
              ? "bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30 scale-105"
              : "bg-indigo-500/10 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 hover:bg-gradient-to-r hover:from-indigo-600 hover:to-violet-600 hover:text-white hover:shadow-md hover:shadow-indigo-500/25 active:scale-95"
          }`}
        >
          <Forward
            className={`w-3.5 h-3.5 transition-transform duration-200 ${
              isOpen ? "translate-x-0.5" : "group-hover:translate-x-0.5"
            }`}
          />
          <ChevronDown
            className={`w-3 h-3 transition-transform duration-200 ${
              isOpen ? "rotate-180 opacity-100" : "opacity-60 group-hover:opacity-100"
            }`}
          />
        </button>
      </ButtonTooltip>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed z-[9999] w-64 p-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-2xl shadow-[0_20px_50px_-10px_rgba(0,0,0,0.15)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] border border-slate-200/80 dark:border-white/10 animate-in fade-in zoom-in-95 duration-150"
            style={{
              fontFamily: "'Noto Sans Lao', sans-serif",
              top: menuPos.top,
              left: menuPos.left,
            }}
          >
            {/* Forward Option */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                openForward(doc, "create");
              }}
              className="w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all duration-200 group hover:bg-gradient-to-r hover:from-indigo-50 hover:to-violet-50/50 dark:hover:from-indigo-950/40 dark:hover:to-violet-950/20 cursor-pointer active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25 group-hover:scale-105 group-hover:shadow-indigo-500/40 transition-all shrink-0">
                  <Forward className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors">
                    ຮັບເລື່ອງ &amp; ສົ່ງຕໍ່
                  </div>
                  <div className="text-[10px] text-slate-400 dark:text-slate-500">
                    ສົ່ງຕໍ່ໃຫ້ສາຂາ/ເມືອງ
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>

            <div className="my-1.5 border-t border-slate-100 dark:border-slate-800/80" />

            {/* Reject Option */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                openReject(doc);
              }}
              className="w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all duration-200 group hover:bg-gradient-to-r hover:from-rose-50 hover:to-orange-50/50 dark:hover:from-rose-950/40 dark:hover:to-orange-950/20 cursor-pointer active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-rose-500 text-white flex items-center justify-center shadow-md shadow-rose-500/25 group-hover:scale-105 group-hover:shadow-rose-500/40 transition-all shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                    ເອກະສານບໍ່ຄົບ
                  </div>
                  <div className="text-[10px] text-rose-500/80 dark:text-rose-400/70">
                    ສົ່ງເລື່ອງກັບຄືນແກ້ໄຂ
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-rose-500 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}

const ROWS_PER_PAGE = 10;

export function RegistermeterManagement() {
  const router = useRouter();
  const [docs, setDocs] = useState<RegisterMeter[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Search States
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Filter lists
  const [meterStatuses, setMeterStatuses] = useState<{ id: number; callcenter: string }[]>([]);
  const [sourceTypes, setSourceTypes] = useState<{ id: number; name: string }[]>([]);
  const [selectedStatusId, setSelectedStatusId] = useState("");
  const [selectedSourceTypeId, setSelectedSourceTypeId] = useState("");

  // Pagination State
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: ROWS_PER_PAGE,
  });
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Dropdown States for location filters
  const [provinces, setProvinces] = useState<{ id: number; province_name: string; province_code: string }[]>([]);
  const [districts, setDistricts] = useState<{ id: number; district_name: string; district_code: string }[]>([]);
  const [villages, setVillages] = useState<{ id: number; village_name: string }[]>([]);
  const [selectedProvinceId, setSelectedProvinceId] = useState("");
  const [selectedDistrictId, setSelectedDistrictId] = useState("");
  const [selectedVillageId, setSelectedVillageId] = useState("");
  const [filterMyDocs, setFilterMyDocs] = useState(false);

  // User Role & Province States for role-based filters
  const [currentUserRoleId, setCurrentUserRoleId] = useState<number | null>(null);
  const [currentUserProvinceId, setCurrentUserProvinceId] = useState<number | null>(null);
  const [currentUserDistrictId, setCurrentUserDistrictId] = useState<number | null>(null);

  const effectiveProvinceId = useMemo(() => {
    if (currentUserRoleId === 5 || currentUserRoleId === 6) {
      return currentUserProvinceId ? String(currentUserProvinceId) : "";
    }
    return selectedProvinceId;
  }, [currentUserRoleId, currentUserProvinceId, selectedProvinceId]);

  const effectiveDistrictId = useMemo(() => {
    if (currentUserRoleId === 6) {
      return currentUserDistrictId ? String(currentUserDistrictId) : "";
    }
    return selectedDistrictId;
  }, [currentUserRoleId, currentUserDistrictId, selectedDistrictId]);

  // Modals States
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [forwardOpen, setForwardOpen] = useState(false);
  const [forwardMode, setForwardMode] = useState<"create" | "update">("create");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);

  const [selectedDoc, setSelectedDoc] = useState<RegisterMeter | null>(null);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  // Fetch Current Logged-in User Profile on mount
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const res = await axiosInstance.get("/auth/me");
        setCurrentUserId(res.data?.id || null);
        setCurrentUserRoleId(res.data?.roleId || null);
        setCurrentUserProvinceId(res.data?.provinceId || null);
        setCurrentUserDistrictId(res.data?.districtId || null);
      } catch (err) {
        console.error("Failed to load user profile:", err);
      }
    };
    fetchCurrentUser();
  }, []);

  // Fetch Dropdown Initial Lists
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [provRes, statusRes, sTypesRes] = await Promise.all([
          axiosInstance.get("/provinces/selectprovince"),
          axiosInstance.get("/meterstatues/selectstatus"),
          axiosInstance.get("/sourcetypes/selectsource")
        ]);
        setProvinces(provRes.data || []);
        setMeterStatuses(statusRes.data || []);
        setSourceTypes(Array.isArray(sTypesRes.data) ? sTypesRes.data : sTypesRes.data?.data || []);
      } catch (err) {
        console.error("Failed to load initial dropdowns:", err);
      }
    };
    fetchInitialData();
  }, []);

  // Load districts when effectiveProvinceId changes
  useEffect(() => {
    if (!effectiveProvinceId || provinces.length === 0) {
      setDistricts([]);
      setSelectedDistrictId("");
      setVillages([]);
      setSelectedVillageId("");
      return;
    }

    const fetchDistricts = async () => {
      try {
        const selectedProv = provinces.find((p) => p.id === Number(effectiveProvinceId));
        if (!selectedProv) return;

        const res = await axiosInstance.get(`/districts/selectdistrict?provinceCode=${selectedProv.province_code}`);
        setDistricts(res.data || []);
        setSelectedDistrictId("");
        setVillages([]);
        setSelectedVillageId("");
      } catch (err) {
        console.error("Failed to load districts:", err);
      }
    };
    fetchDistricts();
  }, [effectiveProvinceId, provinces]);

  // Load villages when effectiveDistrictId changes
  useEffect(() => {
    if (!effectiveDistrictId || districts.length === 0) {
      setVillages([]);
      setSelectedVillageId("");
      return;
    }

    const fetchVillages = async () => {
      try {
        const selectedDist = districts.find((d) => d.id === Number(effectiveDistrictId));
        if (!selectedDist) return;

        const res = await axiosInstance.get(`/villages/selectvillage?districtCode=${selectedDist.district_code}`);
        setVillages(res.data || []);
        setSelectedVillageId("");
      } catch (err) {
        console.error("Failed to load villages:", err);
      }
    };
    fetchVillages();
  }, [effectiveDistrictId, districts]);

  const openViewFile = (doc: RegisterMeter) => {
    setSelectedDoc(doc);
    setViewOpen(true);
  };

  const openPdfFile = (doc: RegisterMeter) => {
    setSelectedDoc(doc);
    setPdfOpen(true);
  };

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  // Load register meter documents from backend
  const fetchDocs = useCallback(async (
    searchVal = "",
    provId = "",
    distId = "",
    villId = "",
    statusId = "",
    sTypeId = "",
    myDocsOnly = false,
    page = 1,
    limit = ROWS_PER_PAGE
  ) => {
    try {
      setLoading(true);
      const isCustomer = currentUserRoleId === 7;
      const url = isCustomer ? "/registermeters/edlapp" : "/registermeters";
      const params: Record<string, any> = {
        search: searchVal.trim() || undefined,
        provinceId: provId || undefined,
        districtId: distId || undefined,
        villageId: villId || undefined,
        meterStatusId: statusId || undefined,
        sourcetypeId: sTypeId || undefined,
        page,
        limit,
      };

      if (isCustomer) {
        params.userAppId = currentUserId || undefined;
      } else {
        params.filterMyDocs = myDocsOnly || undefined;
      }

      const res = await axiosInstance.get(url, { params });
      if (res.data?.data && Array.isArray(res.data.data)) {
        setDocs(res.data.data);
        setTotalCount(res.data.total ?? 0);
        setTotalPages(res.data.totalPages ?? 1);
      } else if (Array.isArray(res.data)) {
        setDocs(res.data);
        setTotalCount(res.data.length);
        setTotalPages(Math.ceil(res.data.length / limit) || 1);
      } else {
        setDocs([]);
        setTotalCount(0);
        setTotalPages(1);
      }
    } catch (err) {
      console.error("Failed to load register meter documents:", err);
      toast.error("ບໍ່ສາມາດໂຫຼດຂໍ້ມູນຂໍໝໍ້ນັບໄຟໄດ້");
    } finally {
      setLoading(false);
    }
  }, [currentUserRoleId, currentUserId]);

  const prevFiltersRef = useRef({
    debouncedSearch,
    effectiveProvinceId,
    effectiveDistrictId,
    selectedVillageId,
    selectedStatusId,
    selectedSourceTypeId,
    filterMyDocs,
  });

  // Fetch documents when filter state or pagination changes
  useEffect(() => {
    if (currentUserRoleId === null) return;

    const prev = prevFiltersRef.current;
    const filtersChanged =
      prev.debouncedSearch !== debouncedSearch ||
      prev.effectiveProvinceId !== effectiveProvinceId ||
      prev.effectiveDistrictId !== effectiveDistrictId ||
      prev.selectedVillageId !== selectedVillageId ||
      prev.selectedStatusId !== selectedStatusId ||
      prev.selectedSourceTypeId !== selectedSourceTypeId ||
      prev.filterMyDocs !== filterMyDocs;

    prevFiltersRef.current = {
      debouncedSearch,
      effectiveProvinceId,
      effectiveDistrictId,
      selectedVillageId,
      selectedStatusId,
      selectedSourceTypeId,
      filterMyDocs,
    };

    if (filtersChanged && pagination.pageIndex !== 0) {
      setPagination((p) => ({ ...p, pageIndex: 0 }));
      return;
    }

    fetchDocs(
      debouncedSearch,
      effectiveProvinceId,
      effectiveDistrictId,
      selectedVillageId,
      selectedStatusId,
      selectedSourceTypeId,
      filterMyDocs,
      pagination.pageIndex + 1,
      pagination.pageSize
    );
  }, [
    debouncedSearch,
    effectiveProvinceId,
    effectiveDistrictId,
    selectedVillageId,
    selectedStatusId,
    selectedSourceTypeId,
    filterMyDocs,
    pagination.pageIndex,
    pagination.pageSize,
    fetchDocs,
    currentUserRoleId,
  ]);

  // Ref for latest filters to SSE refresh
  const filterRef = useRef({
    debouncedSearch,
    effectiveProvinceId,
    effectiveDistrictId,
    selectedVillageId,
    selectedStatusId,
    selectedSourceTypeId,
    filterMyDocs,
    pageIndex: pagination.pageIndex,
    pageSize: pagination.pageSize,
  });
  useEffect(() => {
    filterRef.current = {
      debouncedSearch,
      effectiveProvinceId,
      effectiveDistrictId,
      selectedVillageId,
      selectedStatusId,
      selectedSourceTypeId,
      filterMyDocs,
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize,
    };
  }, [
    debouncedSearch,
    effectiveProvinceId,
    effectiveDistrictId,
    selectedVillageId,
    selectedStatusId,
    selectedSourceTypeId,
    filterMyDocs,
    pagination.pageIndex,
    pagination.pageSize,
  ]);

  const fetchDocsRef = useRef(fetchDocs);
  useEffect(() => {
    fetchDocsRef.current = fetchDocs;
  }, [fetchDocs]);

  // Real-time Socket.io Connection
  useEffect(() => {
    const socketUrl = getSocketUrl();

    const socket = io(`${socketUrl}/registermeter`, {
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      console.log("Registermeter Socket.io connected successfully:", socket.id);
    });

    socket.on("registermeterUpdated", (data: { action: string }) => {
      if (data.action === "refresh") {
        const filters = filterRef.current;
        fetchDocsRef.current(
          filters.debouncedSearch,
          filters.effectiveProvinceId,
          filters.effectiveDistrictId,
          filters.selectedVillageId,
          filters.selectedStatusId,
          filters.selectedSourceTypeId,
          filters.filterMyDocs,
          filters.pageIndex + 1,
          filters.pageSize
        );
      }
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Reset Filters handler
  const handleClearFilters = () => {
    setSearch("");
    setSelectedProvinceId("");
    setSelectedDistrictId("");
    setSelectedVillageId("");
    setSelectedStatusId("");
    setSelectedSourceTypeId("");
    setFilterMyDocs(false);
  };

  // Handlers
  const openAdd = () => setAddOpen(true);

  const openEdit = (doc: RegisterMeter) => {
    setSelectedDoc(doc);
    setEditOpen(true);
  };

  const openDelete = (doc: RegisterMeter) => {
    setSelectedDoc(doc);
    setDeleteOpen(true);
  };

  const openForward = (doc: RegisterMeter, mode: "create" | "update") => {
    setSelectedDoc(doc);
    setForwardMode(mode);
    setForwardOpen(true);
  };

  const openReject = (doc: RegisterMeter) => {
    setSelectedDoc(doc);
    setRejectOpen(true);
  };

  // Stable refresh callback
  const handleRefresh = useCallback(() => {
    fetchDocs(
      debouncedSearch,
      effectiveProvinceId,
      effectiveDistrictId,
      selectedVillageId,
      selectedStatusId,
      selectedSourceTypeId,
      filterMyDocs,
      pagination.pageIndex + 1,
      pagination.pageSize
    );
  }, [
    fetchDocs,
    debouncedSearch,
    effectiveProvinceId,
    effectiveDistrictId,
    selectedVillageId,
    selectedStatusId,
    selectedSourceTypeId,
    filterMyDocs,
    pagination.pageIndex,
    pagination.pageSize,
  ]);

  const handleDelete = async () => {
    if (!selectedDoc) return;
    try {
      await axiosInstance.delete(`/registermeters/${selectedDoc.id}`);
      setDeleteOpen(false);
      toast.success("ລົບຂໍ້ມູນຂໍໝໍ້ນັບໄຟສຳເລັດ");
      handleRefresh();
    } catch (err) {
      console.error("Failed to delete register meter:", err);
      toast.error("ເກີດຂໍ້ຜິດພາດໃນການລົບຂໍ້ມູນ");
    }
  };

  // Columns definition
  const columns = useMemo<ColumnDef<RegisterMeter>[]>(
    () => [
      {
        accessorKey: "id",
        header: "ເລກທີ",
        cell: ({ getValue }) => (
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono">
            {getValue() as any}
          </span>
        ),
      },
      {
        accessorKey: "createdAt",
        header: "ວັນທີແຈ້ງ",
        cell: ({ row }) => (
          <div className="flex flex-col text-xs text-slate-650 dark:text-slate-350">
            <span className="font-semibold">{moment(row.original.createdAt).format("DD/MM/YYYY")}</span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500">
              {moment(row.original.createdAt).format("HH:mm:ss")}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "fullName",
        header: "ຊື່ຜູ້ຂໍໝໍ້ນັບໄຟ",
        cell: ({ row }) => (
          <div className="text-sm font-semibold whitespace-nowrap" style={{ color: "rgb(var(--text-primary))" }}>
            {row.original.fullName}
          </div>
        ),
      },
      {
        accessorKey: "phone",
        header: "ເບີໂທ",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-slate-650 dark:text-slate-350 font-mono">
            {row.original.phone}
          </span>
        ),
      },
      {
        accessorKey: "accountNear",
        header: "ເລກບັນຊີໃກ້ຄຽງ",
        cell: ({ row }) => (
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 font-mono">
            {row.original.accountNear}
          </span>
        ),
      },
      {
        id: "province",
        header: "ແຂວງ",
        cell: ({ row }) => (
          <span className="text-sm text-slate-600 dark:text-slate-350 whitespace-nowrap">
            {row.original.province?.province_name || "-"}
          </span>
        ),
      },
      {
        id: "district",
        header: "ເມືອງ",
        cell: ({ row }) => (
          <span className="text-sm text-slate-600 dark:text-slate-350 whitespace-nowrap">
            {row.original.district?.district_name || "-"}
          </span>
        ),
      },
      {
        id: "village",
        header: "ບ້ານ",
        cell: ({ row }) => (
          <span className="text-sm text-slate-600 dark:text-slate-350 whitespace-nowrap">
            {row.original.village?.village_name || "-"}
          </span>
        ),
      },
      {
        id: "sourcetype",
        header: "ຊ່ອງທາງຮັບແຈ້ງ",
        cell: ({ row }) => {
          const doc = row.original;
          let badgeClass = "bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-300";
          if (doc.sourcetypeId === 1) {
            badgeClass = "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
          } else if (doc.sourcetypeId === 2) {
            badgeClass = "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
          }
          return (
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs whitespace-nowrap font-semibold ${badgeClass}`}>
              {doc.sourcetype?.name || "-"}
            </span>
          );
        },
      },
      {
        id: "status",
        header: "ສະຖານະ",
        cell: ({ row }) => {
          const doc = row.original;
          let badgeClass = "bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-300";
          if (doc.meterStatusId === 1) {
            badgeClass = "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
          } else if (doc.meterStatusId === 2) {
            badgeClass = "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
          } else if (doc.meterStatusId === 3) {
            badgeClass = "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300";
          } else if (doc.meterStatusId === 4) {
            badgeClass = "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
          }
          return (
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs whitespace-nowrap font-semibold ${badgeClass}`}>
              {doc.meterStatus?.callcenter || `ສະຖານະ ${doc.meterStatusId}`}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: "#",
        cell: ({ row }) => {
          const doc = row.original;
          const isCreator = currentUserId !== null && Number(currentUserId) === Number(doc.createdById);
          const hasUserAccept = !!doc.userAcceptMeters;
          const canForward = [2, 3].includes(currentUserRoleId || 0);
          const isRole6 = currentUserRoleId === 6;
          const isRole4 = currentUserRoleId === 4;

          return (
            <div className="flex items-center gap-1.5 shrink-0">
              {/* PDF Preview Button - placed in front of view button */}
              <ButtonTooltip text="ເບິ່ງຂໍ້ມູນ(PDF)">
                <button
                  onClick={() => openPdfFile(doc)}
                  className="p-2 rounded-xl text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 transition-colors shrink-0"
                >
                  <FileText className="w-4 h-4" />
                </button>
              </ButtonTooltip>

              <ButtonTooltip text="ເບິ່ງຂໍ້ມູນ">
                <button
                  onClick={() => openViewFile(doc)}
                  className="p-2 rounded-xl text-blue-500 bg-blue-500/10 hover:bg-blue-500/20 transition-colors shrink-0"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </ButtonTooltip>

              {/* Accept & forward / Incomplete doc select for Roles 2, 3 */}
              {canForward && !hasUserAccept && doc.meterStatusId === 1 && (
                <ForwardActionDropdown
                  doc={doc}
                  openForward={openForward}
                  openReject={openReject}
                />
              )}

              {/* Accept document action for Role 6 */}
              {isRole6 && hasUserAccept && !doc.userAcceptMeters?.userProvinceId && doc.meterStatusId === 2 && (
                <ButtonTooltip text="ຮັບເອກະສານ">
                  <button
                    onClick={() => openForward(doc, "update")}
                    className="p-2 rounded-xl text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/20 transition-colors shrink-0"
                  >
                    <FileCheck className="w-4 h-4" />
                  </button>
                </ButtonTooltip>
              )}

              {/* Edit & Delete actions for Role 4 */}
              {isRole4 && (
                <>
                  <ButtonTooltip text={isCreator ? "ແກ້ໄຂ" : "ບໍ່ມີສິດແກ້ໄຂ"}>
                    <button
                      onClick={() => openEdit(doc)}
                      disabled={!isCreator}
                      className={`p-2 rounded-xl transition-colors shrink-0 ${
                        !isCreator
                          ? "text-slate-400 bg-slate-100 dark:bg-slate-800/50 cursor-not-allowed opacity-50"
                          : "text-amber-500 bg-amber-500/10 hover:bg-amber-500/20"
                      }`}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </ButtonTooltip>

                  <ButtonTooltip text={isCreator ? "ລົບ" : "ບໍ່ມີສິດລົບ"}>
                    <button
                      onClick={() => openDelete(doc)}
                      disabled={!isCreator}
                      className={`p-2 rounded-xl transition-colors shrink-0 ${
                        !isCreator
                          ? "text-slate-400 bg-slate-100 dark:bg-slate-800/50 cursor-not-allowed opacity-50"
                          : "text-red-500 bg-red-500/10 hover:bg-red-500/20"
                      }`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </ButtonTooltip>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [currentUserId, currentUserRoleId]
  );

  const table = useReactTable({
    data: docs,
    columns,
    pageCount: totalPages,
    state: {
      pagination,
    },
    onPaginationChange: setPagination,
    manualPagination: true,
    getCoreRowModel: getCoreRowModel(),
    autoResetPageIndex: false,
  });

  const generatePagination = () => {
    const currentPage = pagination.pageIndex;
    const pageCount = totalPages;
    const pages = [];

    if (pageCount <= 5) {
      for (let i = 0; i < pageCount; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 2) {
        pages.push(0, 1, 2, 3, "...", pageCount - 1);
      } else if (currentPage >= pageCount - 3) {
        pages.push(0, "...", pageCount - 4, pageCount - 3, pageCount - 2, pageCount - 1);
      } else {
        pages.push(0, "...", currentPage - 1, currentPage, currentPage + 1, "...", pageCount - 1);
      }
    }
    return pages;
  };

  const isCustomer = currentUserRoleId === 5 || currentUserRoleId === 6;

  return (
    <div className="max-w-screen-2xl mx-auto px-4 md:px-6 py-8" style={{ fontFamily: "'Noto Sans Lao', sans-serif" }}>
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-8">
        <div>
          <h1
            className="text-3xl font-bold mb-1"
            style={{ color: "rgb(var(--text-primary))", fontFamily: "var(--font-display)" }}
          >
            ຂໍໝໍ້ນັບໄຟໃໝ່
          </h1>
        </div>
        {currentUserRoleId === 4 && (
          <div className="sm:ml-auto flex items-center">
            <button
              onClick={openAdd}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand hover:opacity-90 transition-all duration-300 shadow-sm shadow-blue-500/10 cursor-pointer"
              style={{ background: "rgb(var(--brand))" }}
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              ເພີ່ມຂໍ້ມູນ
            </button>
          </div>
        )}
      </div>

      {/* Table Card Container */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{ background: "rgb(var(--card))", border: "1px solid rgb(var(--border))" }}
      >
        {/* Toolbar */}
        <div
          className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 sm:px-6 py-4 border-b"
          style={{ borderColor: "rgb(var(--border))" }}
        >
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="ຄົ້ນຫາ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl text-sm outline-none transition-all"
              style={{
                fontFamily: "inherit",
                background: "rgb(var(--bg))",
                border: "1px solid rgb(var(--border))",
                color: "rgb(var(--text-primary))",
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = "rgb(var(--brand))")}
              onBlur={(e) => (e.currentTarget.style.borderColor = "rgb(var(--border))")}
            />
          </div>

          <div className="flex items-center gap-2 sm:ml-auto">
            <span className="text-xs text-slate-505">
              {table.getFilteredRowModel().rows.length} ລາຍການ
            </span>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm transition-all cursor-pointer"
              style={{
                fontFamily: "inherit",
                background: showFilters ? "rgb(var(--brand))" : "rgb(var(--bg))",
                border: showFilters ? "1px solid rgb(var(--brand))" : "1px solid rgb(var(--border))",
                color: showFilters ? "white" : "rgb(var(--text-secondary))",
              }}
            >
              <Filter className="w-3.5 h-3.5" />
              Filter
            </button>
          </div>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div
            className="flex flex-col sm:flex-row flex-wrap gap-4 px-4 sm:px-6 py-4 border-b text-sm items-end animate-in fade-in slide-in-from-top-2"
            style={{ borderColor: "rgb(var(--border))", background: "rgb(var(--bg))" }}
          >
            {/* Province Filter */}
            {currentUserRoleId !== 5 && currentUserRoleId !== 6 && (
              <div className="w-full sm:w-48 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-500 uppercase">ແຂວງ</label>
                <div className="relative w-full">
                  <select
                    value={selectedProvinceId}
                    onChange={(e) => setSelectedProvinceId(e.target.value)}
                    className="w-full pl-3 pr-8 py-2 rounded-xl border outline-none text-xs appearance-none cursor-pointer"
                    style={{ fontFamily: "'Noto Sans Lao', sans-serif", background: "rgb(var(--card))", color: "rgb(var(--text-primary))", borderColor: "rgb(var(--border))" }}
                  >
                    <option value="">ທັງໝົດ</option>
                    {provinces.map((p) => (
                      <option key={p.id} value={p.id}>{p.province_name}</option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                    <ChevronDown className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            )}

            {/* District Filter */}
            {currentUserRoleId !== 6 && (
              <div className="w-full sm:w-48 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-500 uppercase">ເມືອງ</label>
                <div className="relative w-full">
                  <select
                    value={selectedDistrictId}
                    disabled={!effectiveProvinceId}
                    onChange={(e) => setSelectedDistrictId(e.target.value)}
                    className="w-full pl-3 pr-8 py-2 rounded-xl border outline-none text-xs appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ fontFamily: "'Noto Sans Lao', sans-serif", background: "rgb(var(--card))", color: "rgb(var(--text-primary))", borderColor: "rgb(var(--border))" }}
                  >
                    <option value="">ທັງໝົດ</option>
                    {districts.map((d) => (
                      <option key={d.id} value={d.id}>{d.district_name}</option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                    <ChevronDown className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            )}

            {/* Village Filter */}
            <div className="w-full sm:w-48 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-500 uppercase">ບ້ານ</label>
              <div className="relative w-full">
                <select
                  value={selectedVillageId}
                  disabled={!effectiveDistrictId}
                  onChange={(e) => setSelectedVillageId(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 rounded-xl border outline-none text-xs appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ fontFamily: "'Noto Sans Lao', sans-serif", background: "rgb(var(--card))", color: "rgb(var(--text-primary))", borderColor: "rgb(var(--border))" }}
                >
                  <option value="">ທັງໝົດ</option>
                  {villages.map((v) => (
                    <option key={v.id} value={v.id}>{v.village_name}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                  <ChevronDown className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>

            {/* Status Filter */}
            <div className="w-full sm:w-48 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-500 uppercase">ສະຖານະ</label>
              <div className="relative w-full">
                <select
                  value={selectedStatusId}
                  onChange={(e) => setSelectedStatusId(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 rounded-xl border outline-none text-xs appearance-none cursor-pointer"
                  style={{ fontFamily: "'Noto Sans Lao', sans-serif", background: "rgb(var(--card))", color: "rgb(var(--text-primary))", borderColor: "rgb(var(--border))" }}
                >
                  <option value="">ທັງໝົດ</option>
                  {meterStatuses.map((s) => (
                    <option key={s.id} value={s.id}>{s.callcenter || `ສະຖານະ ${s.id}`}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                  <ChevronDown className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>

            {/* SourceType Filter */}
            <div className="w-full sm:w-48 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-500 uppercase">ຊ່ອງທາງຮັບແຈ້ງ</label>
              <div className="relative w-full">
                <select
                  value={selectedSourceTypeId}
                  onChange={(e) => setSelectedSourceTypeId(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 rounded-xl border outline-none text-xs appearance-none cursor-pointer"
                  style={{ fontFamily: "'Noto Sans Lao', sans-serif", background: "rgb(var(--card))", color: "rgb(var(--text-primary))", borderColor: "rgb(var(--border))" }}
                >
                  <option value="">ທັງໝົດ</option>
                  {sourceTypes.map((st) => (
                    <option key={st.id} value={st.id}>{st.name}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                  <ChevronDown className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>

            {/* My Docs Toggle */}
            {!isCustomer && (
              <div className="flex items-center pb-2.5 select-none">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    id="filterMyDocs"
                    checked={filterMyDocs}
                    onChange={(e) => setFilterMyDocs(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-350 dark:border-slate-700 bg-transparent focus:ring-brand cursor-pointer"
                    style={{ accentColor: "rgb(var(--brand))" }}
                  />
                  <span className="text-xs font-semibold text-slate-500 uppercase">ສະເພາະເອກະສານຂອງຂ້ອຍ</span>
                </label>
              </div>
            )}

            <div className="sm:ml-auto flex items-center pb-2.5">
              <button
                onClick={handleClearFilters}
                className="text-xs font-medium text-slate-500 hover:underline"
              >
                Clear Filters
              </button>
            </div>
          </div>
        )}

        {/* Table Layout */}
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[800px] lg:min-w-full">
            <thead>
              <tr style={{ background: "rgb(var(--bg))" }}>
                {table.getHeaderGroups().map((headerGroup) =>
                  headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-400"
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-10 h-10 border-4 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                      <p className="text-sm font-semibold text-slate-500">ກຳລັງໂຫຼດຂໍ້ມູນ...</p>
                    </div>
                  </td>
                </tr>
              ) : docs.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 bg-slate-100 dark:bg-slate-900 rounded-2xl flex items-center justify-center">
                        <FileText className="w-6 h-6 text-slate-350" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">ບໍ່ພົບຂໍ້ມູນຂໍໝໍ້ນັບໄຟ</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-t hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors"
                    style={{ borderColor: "rgb(var(--border))" }}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-6 py-4">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Layout */}
        {totalPages > 1 && (
          <div
            className="flex items-center justify-between px-4 sm:px-6 py-4 border-t"
            style={{ borderColor: "rgb(var(--border))" }}
          >
            <span className="text-xs text-slate-500">
              Page {pagination.pageIndex + 1} of {totalPages} ({totalCount} ລາຍການ)
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                className="w-8 h-8 flex items-center justify-center rounded-lg border bg-theme-bg border-theme text-slate-500 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {generatePagination().map((page, idx) => {
                if (page === "...") {
                  return (
                    <span key={`ellipsis-${idx}`} className="px-2 text-xs font-semibold text-slate-400">
                      ...
                    </span>
                  );
                }
                const i = page as number;
                return (
                  <button
                    key={i}
                    onClick={() => table.setPageIndex(i)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all"
                    style={{
                      background: pagination.pageIndex === i ? "rgb(var(--brand))" : "transparent",
                      border: "1px solid rgb(var(--border))",
                      color: pagination.pageIndex === i ? "white" : "rgb(var(--text-secondary))",
                    }}
                  >
                    {i + 1}
                  </button>
                );
              })}
              <button
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                className="w-8 h-8 flex items-center justify-center rounded-lg border bg-theme-bg border-theme text-slate-500 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals Containers */}
      <AddRegistermeterModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onRefresh={handleRefresh}
      />

      <EditRegistermeterModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        selectedDoc={selectedDoc}
        onRefresh={handleRefresh}
      />

      <DeleteRegistermeterModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDelete={handleDelete}
        selectedDoc={selectedDoc}
      />

      <ViewRegistermeterModal
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        selectedDoc={selectedDoc}
      />

      <ForwardRegistermeterModal
        open={forwardOpen}
        onClose={() => setForwardOpen(false)}
        selectedDoc={selectedDoc}
        mode={forwardMode}
        onRefresh={handleRefresh}
      />

      <RejectRegistermeterModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        selectedDoc={selectedDoc}
        onRefresh={handleRefresh}
      />

      <RegistermeterPdfModal
        open={pdfOpen}
        onClose={() => setPdfOpen(false)}
        selectedDoc={selectedDoc}
      />
    </div>
  );
}
