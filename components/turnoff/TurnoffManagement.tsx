"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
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
  Calendar,
  Clock,
  Download,
  User,
  MapPin,
  Eye,
  Zap,
} from "lucide-react";
import { useReactTable, getCoreRowModel, getPaginationRowModel, ColumnDef, flexRender } from "@tanstack/react-table";
import { toast } from "react-toastify";
import { axiosInstance } from "@/lib/axiosInstance";
import { io } from "socket.io-client";
import { getSocketUrl } from "@/lib/utils";
import { encryptId } from "@/lib/crypto";
import { Modal } from "@/components/ui/Modal";
import moment from "moment";
import { TableTooltip, ButtonTooltip } from "@/lib/Tooltip";
import { TurnoffDoc } from "@/schemas/turnoff";

// Modals
import { AddTurnoffModal } from "./AddTurnoffModal";
import { EditTurnoffModal } from "./EditTurnoffModal";
import { DeleteTurnoffModal } from "./DeleteTurnoffModal";
import { ViewTurnoffModal } from "./ViewTurnoffModal";

const ROWS_PER_PAGE = 10;

const getStatusBadgeStyle = (statusName?: string) => {
  if (!statusName) {
    return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700";
  }
  const name = statusName.toLowerCase();
  if (name.includes("ສຳເລັດ") || name.includes("ແລ້ວ") || name.includes("complete") || name.includes("success")) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50";
  }
  if (name.includes("ຍົກເລີກ") || name.includes("cancel")) {
    return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50";
  }
  if (name.includes("ກຳລັງດຳເນີນງານ") || name.includes("ກຳລັງ") || name.includes("process") || name.includes("progress")) {
    return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50";
  }
  if (name.includes("ລໍຖ້າ") || name.includes("pending")) {
    return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50";
  }
  return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700";
};

export function TurnoffManagement() {
  const router = useRouter();
  const [docs, setDocs] = useState<TurnoffDoc[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Search States
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showFilters, setShowFilters] = useState(false);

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
  const [selectedProvinceId, setSelectedProvinceId] = useState("");
  const [selectedDistrictId, setSelectedDistrictId] = useState("");
  const [voltages, setVoltages] = useState<{ id: number; name: string }[]>([]);
  const [selectedVoltageId, setSelectedVoltageId] = useState("");
  const [filterMyDocs, setFilterMyDocs] = useState(false);
  const [turnoffStatuses, setTurnoffStatuses] = useState<{ id: number; name: string }[]>([]);
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);

  // User Role & Province States for role-based filters
  const [currentUserRoleId, setCurrentUserRoleId] = useState<number | null>(null);
  const [currentUserProvinceId, setCurrentUserProvinceId] = useState<number | null>(null);

  const effectiveProvinceId = useMemo(() => {
    if (currentUserRoleId === 5) {
      return currentUserProvinceId ? String(currentUserProvinceId) : "";
    }
    return selectedProvinceId;
  }, [currentUserRoleId, currentUserProvinceId, selectedProvinceId]);

  // Modals States
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<TurnoffDoc | null>(null);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  // Fetch Current Logged-in User Profile on mount
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const res = await axiosInstance.get("/auth/me");
        setCurrentUserId(res.data?.id || null);
        setCurrentUserRoleId(res.data?.roleId || null);
        setCurrentUserProvinceId(res.data?.provinceId || null);
      } catch (err) {
        console.error("Failed to load user profile:", err);
      }
    };
    fetchCurrentUser();
  }, []);

  // Fetch Provinces on mount
  useEffect(() => {
    const fetchProvinces = async () => {
      try {
        const res = await axiosInstance.get("/provinces/selectprovince");
        setProvinces(res.data || []);
      } catch (err) {
        console.error("Failed to load provinces:", err);
      }
    };
    fetchProvinces();
  }, []);

  // Fetch Voltages on mount
  useEffect(() => {
    const fetchVoltages = async () => {
      try {
        const res = await axiosInstance.get("/voltages/selectvoltage");
        setVoltages(res.data || []);
      } catch (err) {
        console.error("Failed to load voltages:", err);
      }
    };
    fetchVoltages();
  }, []);

  // Fetch Turnoff Statuses on mount
  useEffect(() => {
    const fetchTurnoffStatuses = async () => {
      try {
        const res = await axiosInstance.get("/turnoffstatus/selectturnoffstatus");
        setTurnoffStatuses(Array.isArray(res.data) ? res.data : res.data?.data || []);
      } catch (err) {
        console.error("Failed to load turnoff statuses:", err);
      }
    };
    fetchTurnoffStatuses();
  }, []);

  // Load districts when effectiveProvinceId changes
  useEffect(() => {
    if (!effectiveProvinceId || provinces.length === 0) {
      setDistricts([]);
      setSelectedDistrictId("");
      return;
    }

    const fetchDistricts = async () => {
      try {
        const selectedProv = provinces.find((p) => p.id === Number(effectiveProvinceId));
        if (!selectedProv) return;

        const res = await axiosInstance.get(`/districts/selectdistrict?provinceCode=${selectedProv.province_code}`);
        setDistricts(res.data || []);
      } catch (err) {
        console.error("Failed to load districts:", err);
      }
    };
    fetchDistricts();
  }, [effectiveProvinceId, provinces]);

  // Document View Modal States
  const [viewOpen, setViewOpen] = useState(false);
  const [viewDoc, setViewDoc] = useState<TurnoffDoc | null>(null);

  const openViewFile = async (doc: TurnoffDoc) => {
    setViewDoc(doc);
    setViewOpen(true);
    try {
      const res = await axiosInstance.get(`/turnoffdocs/${doc.id}`);
      if (res.data) {
        setViewDoc(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch turnoff doc details:", err);
    }
  };

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  // Load outage documents from backend
  const fetchDocs = useCallback(async (
    searchVal = "",
    start = "",
    end = "",
    provId = "",
    distId = "",
    voltId = "",
    myDocsOnly = false,
    page = 1,
    limit = ROWS_PER_PAGE
  ) => {
    try {
      setLoading(true);
      const res = await axiosInstance.get("/turnoffdocs", {
        params: {
          search: searchVal.trim() || undefined,
          startDate: start || undefined,
          endDate: end || undefined,
          provinceId: provId || undefined,
          districtId: distId || undefined,
          voltageId: voltId || undefined,
          filterMyDocs: myDocsOnly || undefined,
          page,
          limit,
        },
      });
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
      console.error("Failed to load outage documents:", err);
      toast.error("ບໍ່ສາມາດໂຫຼດຂໍ້ມູນເອກະສານແຈ້ງການມອດໄຟໄດ້");
    } finally {
      setLoading(false);
    }
  }, []);

  const prevFiltersRef = useRef({
    debouncedSearch,
    startDate,
    endDate,
    effectiveProvinceId,
    selectedDistrictId,
    selectedVoltageId,
    filterMyDocs,
  });

  // Fetch documents when filter state or pagination changes
  useEffect(() => {
    const prev = prevFiltersRef.current;
    const filtersChanged =
      prev.debouncedSearch !== debouncedSearch ||
      prev.startDate !== startDate ||
      prev.endDate !== endDate ||
      prev.effectiveProvinceId !== effectiveProvinceId ||
      prev.selectedDistrictId !== selectedDistrictId ||
      prev.selectedVoltageId !== selectedVoltageId ||
      prev.filterMyDocs !== filterMyDocs;

    prevFiltersRef.current = {
      debouncedSearch,
      startDate,
      endDate,
      effectiveProvinceId,
      selectedDistrictId,
      selectedVoltageId,
      filterMyDocs,
    };

    if (filtersChanged && pagination.pageIndex !== 0) {
      setPagination((p) => ({ ...p, pageIndex: 0 }));
      return;
    }

    fetchDocs(
      debouncedSearch,
      startDate,
      endDate,
      effectiveProvinceId,
      selectedDistrictId,
      selectedVoltageId,
      filterMyDocs,
      pagination.pageIndex + 1,
      pagination.pageSize
    );
  }, [
    debouncedSearch,
    startDate,
    endDate,
    effectiveProvinceId,
    selectedDistrictId,
    selectedVoltageId,
    filterMyDocs,
    pagination.pageIndex,
    pagination.pageSize,
    fetchDocs,
  ]);

  // Keep track of latest filter values and pagination in a ref to avoid reconnecting SSE on every keystroke/filter change
  const filterRef = useRef({
    debouncedSearch,
    startDate,
    endDate,
    effectiveProvinceId,
    selectedDistrictId,
    selectedVoltageId,
    filterMyDocs,
    pageIndex: pagination.pageIndex,
    pageSize: pagination.pageSize,
  });
  useEffect(() => {
    filterRef.current = {
      debouncedSearch,
      startDate,
      endDate,
      effectiveProvinceId,
      selectedDistrictId,
      selectedVoltageId,
      filterMyDocs,
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize,
    };
  }, [
    debouncedSearch,
    startDate,
    endDate,
    effectiveProvinceId,
    selectedDistrictId,
    selectedVoltageId,
    filterMyDocs,
    pagination.pageIndex,
    pagination.pageSize,
  ]);

  // Real-time Socket.io Connection
  useEffect(() => {
    const socketUrl = getSocketUrl();

    const socket = io(`${socketUrl}/turnoffdoc`, {
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      console.log("Turnoffdoc Socket.io connected successfully:", socket.id);
    });

    socket.on("turnoffdocUpdated", (data: { action: string }) => {
      if (data.action === "refresh") {
        const {
          debouncedSearch: s,
          startDate: sd,
          endDate: ed,
          effectiveProvinceId: ep,
          selectedDistrictId: sdId,
          selectedVoltageId: svId,
          filterMyDocs: md,
          pageIndex: pi,
          pageSize: ps,
        } = filterRef.current;
        fetchDocs(s, sd, ed, ep, sdId, svId, md, pi + 1, ps);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [fetchDocs]);

  // Reset Filters handler
  const handleClearFilters = () => {
    setSearch("");
    setStartDate("");
    setEndDate("");
    setSelectedProvinceId("");
    setSelectedDistrictId("");
    setSelectedVoltageId("");
    setFilterMyDocs(false);
  };

  // Handlers
  const openAdd = () => setAddOpen(true);

  const openEdit = (doc: TurnoffDoc) => {
    setSelectedDoc(doc);
    setEditOpen(true);
  };

  const openAssignVillages = useCallback((doc: TurnoffDoc) => {
    const encrypted = encryptId(doc.id);
    router.push(`/turnoffassign?id=${encrypted}`);
  }, [router]);

  const openDelete = (doc: TurnoffDoc) => {
    setSelectedDoc(doc);
    setDeleteOpen(true);
  };

  const handleDelete = async () => {
    if (!selectedDoc) return;
    try {
      await axiosInstance.delete(`/turnoffdocs/${selectedDoc.id}`);
      setDeleteOpen(false);
      toast.success("ລົບເອກະສານແຈ້ງການມອດໄຟສຳເລັດ");
      fetchDocs(
        debouncedSearch,
        startDate,
        endDate,
        effectiveProvinceId,
        selectedDistrictId,
        selectedVoltageId,
        filterMyDocs,
        pagination.pageIndex + 1,
        pagination.pageSize
      );
    } catch (err) {
      console.error("Failed to delete outage document:", err);
      toast.error("ເກີດຂໍ້ຜິດພາດໃນການລົບເອກະສານ");
    }
  };

  const handleStatusChange = useCallback(
    async (docId: number, statusId: number) => {
      try {
        setUpdatingStatusId(docId);
        await axiosInstance.put(`/turnoffdocs/updatestatus/${docId}`, {
          turnoffStatusId: Number(statusId),
        });
        toast.success("ອັບເດດສະຖານະສຳເລັດ");
        setDocs((prevDocs) =>
          prevDocs.map((doc) =>
            doc.id === docId
              ? {
                  ...doc,
                  turnoffStatusId: Number(statusId),
                  turnoffStatus:
                    turnoffStatuses.find((s) => s.id === Number(statusId)) || doc.turnoffStatus,
                }
              : doc
          )
        );
      } catch (err: any) {
        console.error("Failed to update status:", err);
        toast.error(err.response?.data?.message || "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດສະຖານະ");
      } finally {
        setUpdatingStatusId(null);
      }
    },
    [turnoffStatuses]
  );

  // Columns definition
  const columns = useMemo<ColumnDef<TurnoffDoc>[]>(
    () => [
      {
        accessorKey: "id",
        header: "ເລກທີ",
        cell: ({ getValue }) => (
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {getValue() as any}
          </span>
        ),
      },
      {
        accessorKey: "turnoffStatusId",
        header: "ສະຖານະ",
        cell: ({ row }) => {
          const doc = row.original;
          const currentStatus = turnoffStatuses.find(
            (s) => s.id === (doc.turnoffStatusId || doc.turnoffStatus?.id)
          );
          const statusName = currentStatus?.name || doc.turnoffStatus?.name || "";
          const style = getStatusBadgeStyle(statusName);
          const canManageStatus = [2, 3, 4, 5, 6].includes(currentUserRoleId || 0);

          return (
            <div className="relative inline-flex items-center min-w-[130px]">
              <select
                value={doc.turnoffStatusId ?? doc.turnoffStatus?.id ?? ""}
                onChange={(e) => handleStatusChange(doc.id, Number(e.target.value))}
                disabled={!canManageStatus || updatingStatusId === doc.id}
                className={`w-full appearance-none pl-3 pr-7 py-1.5 rounded-xl text-xs font-semibold outline-none transition-all cursor-pointer border ${style} ${
                  !canManageStatus || updatingStatusId === doc.id
                    ? "opacity-60 cursor-not-allowed"
                    : "hover:opacity-90"
                }`}
                style={{ fontFamily: "'Noto Sans Lao', sans-serif" }}
              >
                <option value="" disabled>
                  -- ເລືອກສະຖານະ --
                </option>
                {turnoffStatuses.map((st) => (
                  <option
                    key={st.id}
                    value={st.id}
                    className="text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 font-normal"
                  >
                    {st.name}
                  </option>
                ))}
              </select>
              <div className="absolute right-2.5 pointer-events-none text-slate-400">
                {updatingStatusId === doc.id ? (
                  <div className="w-3.5 h-3.5 border-2 border-brand/30 border-t-brand rounded-full animate-spin" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "title",
        header: "ຫົວຂໍ້",
        cell: ({ row }) => {
          const doc = row.original;
          return (
            <div className="flex flex-col gap-1 min-w-[200px] w-auto py-1">
              <TableTooltip text={doc.title}>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-250 break-all whitespace-normal">
                  {doc.title}
                </div>
              </TableTooltip>
            </div>
          );
        },
      },
      {
        id: "dateRange",
        header: "ວັນທີ",
        cell: ({ row }) => {
          const doc = row.original;
          const formattedStart = moment(doc.startDate).format("DD/MM/YYYY");
          const formattedEnd = moment(doc.endDate).format("DD/MM/YYYY");
          const isSame = formattedStart === formattedEnd;
          return (
            <span className="text-xs font-medium text-slate-600 dark:text-slate-350 flex items-center gap-1.5 whitespace-nowrap">
              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
              {isSame ? formattedStart : `${formattedStart} - ${formattedEnd}`}
            </span>
          );
        },
      },
      {
        id: "time",
        header: "ເວລາ",
        cell: ({ row }) => {
          const doc = row.original;
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-brand/10 text-brand dark:bg-brand/20 whitespace-nowrap">
              <Clock className="w-3 h-3 shrink-0" />
              {doc.startTime} - {doc.endTime}
            </span>
          );
        },
      },
      {
        id: "voltage",
        header: "ແຮງດັນ",
        cell: ({ row }) => {
          const doc = row.original;
          return doc.voltage?.name ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300 whitespace-nowrap">
              <Zap className="w-3 h-3 shrink-0" />
              {doc.voltage.name}
            </span>
          ) : (
            <span className="text-xs text-slate-400 font-medium">-</span>
          );
        },
      },
      {
        id: "province",
        header: "ແຂວງ",
        cell: ({ row }) => {
          const doc = row.original;
          return (
            <span className="text-sm text-slate-600 dark:text-slate-350 whitespace-nowrap">
              {doc.province?.province_name || "-"}
            </span>
          );
        },
      },
      {
        id: "district",
        header: "ເມືອງ",
        cell: ({ row }) => {
          const doc = row.original;
          return (
            <span className="text-sm text-slate-600 dark:text-slate-350 whitespace-nowrap">
              {doc.district?.district_name || "-"}
            </span>
          );
        },
      },
      {
        id: "creator",
        header: "ຜູ້ສ້າງ",
        cell: ({ row }) => {
          const doc = row.original;
          const firstName = doc.createdBy?.employee?.first_name || "";
          const lastName = doc.createdBy?.employee?.last_name || "";
          const name = `${firstName} ${lastName}`.trim() || doc.createdBy?.username || "-";
          return (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1 whitespace-nowrap">
              <User className="w-3 h-3 text-slate-400 shrink-0" />
              {name}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: "#",
        cell: ({ row }) => {
          const doc = row.original;
          const isCreator = currentUserId !== null && (Number(currentUserId) === Number(doc.createdById) || Number(currentUserId) === Number(doc.createdBy?.id));
          const canManage = isCreator || currentUserRoleId === 2;
          const isPast = moment().isAfter(moment(`${doc.endDate} ${doc.endTime}`, "YYYY-MM-DD HH:mm"));
          const isDeleteDisabled = !canManage || isPast;

          return (
            <div className="flex items-center gap-1.5 shrink-0">
              {doc.turnoffFile && (
                <ButtonTooltip text="ເບິ່ງເອກະສານ">
                  <button
                    onClick={() => openViewFile(doc)}
                    className="p-2 rounded-xl text-blue-500 bg-blue-500/10 hover:bg-blue-500/20 transition-colors shrink-0"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </ButtonTooltip>
              )}
              <ButtonTooltip text={!canManage ? "ບໍ່ມີສິດກຳນົດບ້ານ" : isPast ? "ກາຍເວລາສິ້ນສຸດ" : "ກຳນົດບ້ານ"}>
                <button
                  onClick={() => openAssignVillages(doc)}
                  disabled={!canManage || isPast}
                  className={`p-2 rounded-xl transition-colors shrink-0 ${(!canManage || isPast)
                    ? "text-slate-400 bg-slate-100 dark:bg-slate-800/50 cursor-not-allowed opacity-50"
                    : doc.provinceId
                      ? "text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/20"
                      : "text-indigo-500 bg-indigo-500/10 hover:bg-indigo-500/20"
                    }`}
                >
                  <MapPin className="w-4 h-4" />
                </button>
              </ButtonTooltip>
              <ButtonTooltip text={canManage ? "ແກ້ໄຂ" : "ບໍ່ມີສິດແກ້ໄຂ"}>
                <button
                  onClick={() => openEdit(doc)}
                  disabled={!canManage}
                  className={`p-2 rounded-xl transition-colors shrink-0 ${!canManage
                    ? "text-slate-400 bg-slate-100 dark:bg-slate-800/50 cursor-not-allowed opacity-50"
                    : "text-amber-500 bg-amber-500/10 hover:bg-amber-500/20"
                    }`}
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </ButtonTooltip>
              <ButtonTooltip text={!canManage ? "ບໍ່ມີສິດລົບ" : isPast ? "ກາຍເວລາສິ້ນສຸດ" : "ລົບ"}>
                <button
                  onClick={() => openDelete(doc)}
                  disabled={isDeleteDisabled}
                  className={`p-2 rounded-xl transition-colors shrink-0 ${isDeleteDisabled
                    ? "text-slate-400 bg-slate-100 dark:bg-slate-800/50 cursor-not-allowed opacity-50"
                    : "text-red-500 bg-red-500/10 hover:bg-red-500/20"
                    }`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </ButtonTooltip>
            </div>
          );
        },
      },
    ],
    [
      currentUserId,
      currentUserRoleId,
      turnoffStatuses,
      updatingStatusId,
      handleStatusChange,
      openAssignVillages,
    ]
  );

  const filteredDocs = useMemo(() => {
    return docs;
  }, [docs]);

  const table = useReactTable({
    data: filteredDocs,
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

  return (
    <div className="max-w-screen-2xl mx-auto px-4 md:px-6 py-8" style={{ fontFamily: "'Noto Sans Lao', sans-serif" }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-8">
        <div>
          <h1
            className="text-3xl font-bold mb-1"
            style={{ color: "rgb(var(--text-primary))", fontFamily: "var(--font-display)" }}
          >
            ແຈ້ງການມອດໄຟ

          </h1>
        </div>
        {[2, 3, 4, 5, 6].includes(currentUserRoleId || 0) && (
          <div className="sm:ml-auto flex items-center">
            <button
              onClick={openAdd}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand hover:opacity-90 transition-opacity"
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
            <span className="text-xs text-slate-500">
              {table.getFilteredRowModel().rows.length} ລາຍການ
            </span>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm transition-all"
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
            className="flex flex-col sm:flex-row gap-4 px-4 sm:px-6 py-4 border-b text-sm items-end"
            style={{ borderColor: "rgb(var(--border))", background: "rgb(var(--bg))" }}
          >
            <div className="w-full sm:w-48 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-500 uppercase">ວັນທີເລີ່ມຕົ້ນ</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-theme-bg border-theme outline-none text-xs"
                style={{ fontFamily: "'Noto Sans Lao', sans-serif" }}
              />
            </div>
            <div className="w-full sm:w-48 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-500 uppercase">ວັນທີສິ້ນສຸດ</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-theme-bg border-theme outline-none text-xs"
                style={{ fontFamily: "'Noto Sans Lao', sans-serif" }}
              />
            </div>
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
                    <option value="">ເລືອກແຂວງ</option>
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
            {currentUserRoleId !== 6 && (
              <div className="w-full sm:w-48 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-500 uppercase">ເມືອງ</label>
                <div className="relative w-full">
                  <select
                    value={selectedDistrictId}
                    disabled={!effectiveProvinceId}
                    onChange={(e) => setSelectedDistrictId(e.target.value)}
                    className="w-full pl-3 pr-8 py-2 rounded-xl border outline-none text-xs appearance-none cursor-pointer"
                    style={{ fontFamily: "'Noto Sans Lao', sans-serif", background: "rgb(var(--card))", color: "rgb(var(--text-primary))", borderColor: "rgb(var(--border))" }}
                  >
                    <option value="">ເລືອກເມືອງ</option>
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
            <div className="w-full sm:w-48 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-500 uppercase">ແຮງດັນ</label>
              <div className="relative w-full">
                <select
                  value={selectedVoltageId}
                  onChange={(e) => setSelectedVoltageId(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 rounded-xl border outline-none text-xs appearance-none cursor-pointer"
                  style={{ fontFamily: "'Noto Sans Lao', sans-serif", background: "rgb(var(--card))", color: "rgb(var(--text-primary))", borderColor: "rgb(var(--border))" }}
                >
                  <option value="">ເລືອກແຮງດັນ</option>
                  {voltages.map((v) => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                  <ChevronDown className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
            <div className="flex items-center pb-2.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filterMyDocs}
                  onChange={(e) => setFilterMyDocs(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-350 dark:border-slate-700 bg-transparent focus:ring-brand cursor-pointer"
                  style={{ accentColor: "rgb(var(--brand))" }}
                />
                <span className="text-xs font-semibold text-slate-500 uppercase">ສະເພາະເອກະສານຂອງຂ້ອຍ</span>
              </label>
            </div>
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

        {/* Table layout */}
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[800px] lg:min-w-full">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} style={{ background: "rgb(var(--bg))" }}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-400"
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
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
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 bg-slate-100 dark:bg-slate-900 rounded-2xl flex items-center justify-center">
                        <FileText className="w-6 h-6 text-slate-350" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">ບໍ່ພົບຂໍ້ມູນເອກະສານ</p>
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

        {/* Pagination layout */}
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

      {/* MODALS */}
      <AddTurnoffModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onRefresh={() =>
          fetchDocs(
            debouncedSearch,
            startDate,
            endDate,
            effectiveProvinceId,
            selectedDistrictId,
            selectedVoltageId,
            filterMyDocs,
            pagination.pageIndex + 1,
            pagination.pageSize
          )
        }
      />

      <EditTurnoffModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        selectedDoc={selectedDoc}
        onRefresh={() =>
          fetchDocs(
            debouncedSearch,
            startDate,
            endDate,
            effectiveProvinceId,
            selectedDistrictId,
            selectedVoltageId,
            filterMyDocs,
            pagination.pageIndex + 1,
            pagination.pageSize
          )
        }
      />

      <DeleteTurnoffModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDelete={handleDelete}
        selectedDoc={selectedDoc}
      />

      <ViewTurnoffModal
        open={viewOpen}
        onClose={() => { setViewOpen(false); setViewDoc(null); }}
        selectedDoc={viewDoc}
      />
    </div>
  );
}
