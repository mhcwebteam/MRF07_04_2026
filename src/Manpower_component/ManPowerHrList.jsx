import React, { useState, useMemo, useEffect } from 'react';
import axios from 'axios';
import { useLocation, useNavigate } from "react-router-dom";
import Swal from 'sweetalert2';
import * as XLSX from "xlsx";
import {
  Search, Filter, Download, History, UserCheck, Building, Users,
  Calendar, MessageSquare, X, ChevronRight, ChevronDown, ArrowUpRight,
  Clock, CheckCircle, AlertCircle, XCircle, RefreshCw, FileText,
  User, MapPin, Briefcase, Eye, Edit3, Plus, TrendingUp, Activity,
  Maximize, Minimize
} from 'lucide-react';
import { MenuItem, Select } from '@mui/material';
import { API_BASE_URL } from "../Config";

const ManPowerHrList = () => {
  const [searchText, setSearchText] = useState('');
  const [data, setData] = useState([]);
  const [rows, setRows] = useState([]);
  const [errors, setErrors] = useState({});
  const [historyData, setHistoryData] = useState([]);
  const [modalChildCaseId, setModalChildCaseId] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const location = useLocation();
  const navigate = useNavigate();
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [historyFullscreen, setHistoryFullscreen] = useState(false);
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [userToken] = useState(() => JSON.parse(localStorage.getItem('userInfo')) || {});
  const statusOptions = ['', 'WIP', 'Joined', 'Transfer', 'Reverted'];
  const [desgList, setDesgList] = useState([]);
  const [plantCodes, setPlantCodes] = useState([]);
  const [empDepartDesign, setempData] = useState([]);
  const [mhcemps, setMHCEmployees] = useState([]);
  const [modlData, setModlData] = useState(null);
  const [loading, setLoading] = useState(false);

  const [filters, setFilters] = useState({
    status: "", EMPID: "", Current_Plant: "", Plant: "",
    current_designation: "", Design: "", Transfer_Date: "",
    updated_by: "", updated_date: "", Remarks: "",
  });

  const [historyFilters, setHistoryFilters] = useState({ status: "", Plant: "", Design: "" });

  const getInitialFormState = () => ({
    status: '', prevPlant: '', EMPID: '', currPlant: '', designation: '',
    transferDate: '', currentDate: '', joinDate: "", depat: "", comments: '', extendedDate: ''
  });

  const [form, setForm] = useState(getInitialFormState());

  const getStatusColor = (status) => {
    const colors = {
      'WIP': 'bg-amber-100 text-amber-800 border-amber-200',
      'Joined': 'bg-emerald-100 text-emerald-800 border-emerald-200',
      'Transfer': 'bg-blue-100 text-blue-800 border-blue-200',
      'Reverted': 'bg-red-100 text-red-800 border-red-200'
    };
    return colors[status] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getStatusIcon = (status) => {
    const icons = {
      'WIP': <Clock className="w-3 h-3" />,
      'Joined': <CheckCircle className="w-3 h-3" />,
      'Transfer': <ArrowUpRight className="w-3 h-3" />,
      'Reverted': <XCircle className="w-3 h-3" />
    };
    return icons[status] || <AlertCircle className="w-3 h-3" />;
  };

  const getFieldClass = (fieldName, hasError = false, value = "") => {
    const baseClass = `w-full px-3 py-2 text-sm border rounded-lg transition-all duration-200 ease-in-out
      focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500
      placeholder:text-gray-400 hover:border-blue-300 bg-white`;
    if (hasError) return `${baseClass} border-red-400 bg-red-50 focus:ring-red-100 focus:border-red-500`;
    if (fieldName === "status" && !value) return `${baseClass} border-wheat-500 bg-blue-100 ring-2 ring-skyblue-600`;
    if (['plant', 'dept', 'designation'].includes(fieldName))
      return `${baseClass} bg-gray-50 border-gray-200 text-gray-700 cursor-not-allowed`;
    return `${baseClass} border-gray-200`;
  };

  const stats = useMemo(() => {
    const statusCounts = rows.reduce((acc, row) => {
      acc[row.STATUS] = (acc[row.STATUS] || 0) + 1;
      return acc;
    }, {});
    return {
      total: rows.length,
      wip: statusCounts['WIP'] || 0,
      joined: statusCounts['Joined'] || 0,
      transfer: statusCounts['Transfer'] || 0,
      reverted: statusCounts['Reverted'] || 0
    };
  }, [rows]);

  useEffect(() => {
    const matched = data.filter((dt) => dt.CHILD_CASEID === modalChildCaseId);
    if (matched.length > 0) setModlData(matched[0]);
  }, [modalChildCaseId, data]);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoading(true);
        const deptResponse = await axios.get(`${API_BASE_URL}dept`, {
          headers: { Accept: 'application/json', Authorization: `Bearer ${userToken.token}` },
        });
        setDesgList(deptResponse.data.designations);

        const plantResponse = await fetch('http://mhcphp.myhomeconstructions.com:8084/inactive/phPAPI/plant_api', { method: "GET" });
        setPlantCodes(await plantResponse.json());

        const emplResponse = await fetch('http://mhcphp.myhomeconstructions.com:8084/inactive/phPAPI/fetch_all_employees.php', { method: "GET" });
        setMHCEmployees(await emplResponse.json());
      } catch (error) {
        Swal.fire('Error', 'Failed to load initial data', 'error');
      } finally {
        setLoading(false);
      }
    };
    if (userToken.token) fetchInitialData();
  }, [userToken.token]);

  const empDetailsEmpId = async (emp_id) => {
    try {
      const res = await fetch(`http://mhcphp.myhomeconstructions.com:8084/inactive/phPAPI/get_empdetails.php?uid=${emp_id}`, { method: "GET" });
      const json = await res.json();
      setempData(json.user);
    } catch (error) { console.error('Error fetching employee details:', error); }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}hr_requisition_list`, {
        headers: { "Content-Type": "application/json", Accept: 'application/json', Authorization: `Bearer ${userToken.token}` }
      });
      const responseData = response.data.data || [];
      const rowsWithId = responseData.map((row, index) => ({ ...row, id: row.CHILD_CASEID || `row_${index}` }));
      setData(rowsWithId);
      setRows(rowsWithId);
    } catch (error) {
      Swal.fire('Error', 'Failed to fetch data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const statusHistoryTable = async (child_caseId) => {
    try {
      setLoading(true);
      const statusData = await fetch(`${API_BASE_URL}mrf_status_history`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json", Authorization: `Bearer ${userToken.token}` },
        body: JSON.stringify({ childCaseId: child_caseId })
      });
      const historyData = await statusData.json();
      setHistoryData(historyData.Mrfdata || []);
      if (historyData.success) setHistoryDialogOpen(true);
    } catch (err) {
      Swal.fire('Error', 'Failed to fetch history data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { const timer = setTimeout(() => { fetchData(); }, 500); return () => clearTimeout(timer); }, []);
  useEffect(() => { if (location.state?.refresh) fetchData(); }, [location]);
  useEffect(() => { if (!userToken.token) navigate('/'); }, [navigate, userToken?.token]);

  const validateForm = () => {
    const newErrors = {};
    if (!form.status) newErrors.status = 'Please Select Status';
    if (form.status === 'Joined') {
      if (!form.EMPID?.trim()) newErrors.EMPID = 'Please Enter EMP_ID';
      if (!form.joinDate?.trim()) newErrors.joinDate = 'Please Enter Joined Date';
    }
    if (form.status === 'WIP') {
      if (!form.extendedDate) newErrors.extendedDate = 'Please Select Extended Date';
    }
    if (form.status) {
      if (!form.comments?.trim()) newErrors.comments = 'Please Enter Comments';
      if (form.status === 'Transfer') {
        if (!form.EMPID?.trim()) newErrors.EMPID = 'Please Enter EMP_ID';
        if (!form.currPlant) newErrors.currPlant = 'Please Enter Current Plant';
        if (!form.transferDate) newErrors.transferDate = 'Please Select Transfer Date';
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleButtonClick = async () => {
    if (!validateForm()) return;
    try {
      setLoading(true);
      const rowData = rows.find(row => row.CHILD_CASEID === modalChildCaseId);
      if (!rowData) { Swal.fire('Error', 'Row data not found.', 'error'); return; }
      const payload = {
        CASEID: rowData.CHILD_CASEID, STATUS: form.status,
        EMPID: form.status === 'Transfer' ? form.EMPID : form.status === 'Joined' ? form.EMPID : null,
        Raiser_Date: form.status === 'WIP' ? form.raiserDate : null,
        Extended_Date: form.status === 'WIP' ? form.extendedDate : null,
        Remarks: form.comments, JoinDate: form.joinDate,
        Current_dept: rowData.DEPT, Current_Designation: rowData.MANPOWER_DESG, Current_Plant: rowData.PLANT,
        Transfer_Date: form.status === 'Transfer' ? form.transferDate : null,
        Plant: form.status === 'Transfer' ? form.currPlant : null,
        Designation: form.status === 'Transfer' ? empDepartDesign.designation : form.status === 'Joined' ? form.designation : null,
        Department: form.status === 'Transfer' ? empDepartDesign.dept : form.status === 'Joined' ? form.depat : null
      };
      const response = await axios.post(`${API_BASE_URL}hr_status_update_history`, payload, {
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${userToken.token}` },
      });
      Swal.fire('Success', response.data.message || 'Status updated successfully!', 'success');
      setTransferDialogOpen(false);
      fetchData();
      setForm(getInitialFormState());
      setErrors({});
    } catch (error) {
      Swal.fire('Error', 'Failed to update status.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const filteredData = useMemo(() => {
    if (!searchText) return rows;
    const search = searchText.toLowerCase();
    return rows.filter(row => Object.entries(row).some(([key, value]) => typeof value === 'string' && value.toLowerCase().includes(search)));
  }, [rows, searchText]);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredData.slice(startIndex, startIndex + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredData.length / pageSize);

  const handleHistoryFilterChange = (key, value) => setHistoryFilters({ ...historyFilters, [key]: value });

  const filteredHistory = Array.isArray(historyData)
    ? historyData.filter((hist) =>
        (hist.status ?? "").toLowerCase().includes((historyFilters.status ?? "").toLowerCase()) &&
        (hist.Plant ?? "").toLowerCase().includes((historyFilters.Plant ?? "").toLowerCase()) &&
        (hist.Design ?? "").toLowerCase().includes((historyFilters.Design ?? "").toLowerCase())
      )
    : [];

  const exportToExcel = () => {
    if (!filteredHistory.length) { Swal.fire('Info', 'No data to export', 'info'); return; }
    const tableData = filteredHistory.map((hist, index) => ({
      "S.No": index + 1, "Status": hist.status, "EMPID": hist.EMPID,
      "Current Plant": hist.Current_Plant, "Plant": hist.Plant,
      "Current Designation": hist.current_designation, "Designation": hist.Design,
      "Transfer Date": hist.Transfer_Date, "Updated By": hist.updated_by,
      "Updated Date": hist.updated_date, "Remarks": hist.Remarks
    }));
    const worksheet = XLSX.utils.json_to_sheet(tableData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "MRF History");
    XLSX.writeFile(workbook, "MRF_History.xlsx");
  };

  const handleStatusClick = (caseId) => {
    setModalChildCaseId(caseId);
    setForm(getInitialFormState());
    setErrors({});
    setTransferDialogOpen(true);
  };

  const handleHistoryClick = (caseId) => statusHistoryTable(caseId);

  const uniquePlants = [...new Set(historyData.map(item => item.Plant).filter(Boolean))];
  const uniqueDesignations = [...new Set(historyData.map(item => item.Design).filter(Boolean))];

  return (
    <div className="min-h-screen p-3">
      <div className="w-full px-5 py-4 mx-auto border border-gray-300 shadow-xl max-w-7xl rounded-2xl bg-gradient-to-br from-pink-50 via-gray-50 to-gray-100">
        <div className="mx-auto max-w-7xl">

          {/* ── Compact Header ── */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-lg font-bold text-transparent bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text leading-tight">
                  ManPower HR Management
                </h1>
                <p className="text-xs text-gray-500 mt-0.5">Streamline HR requisitions and track status updates efficiently</p>
              </div>
            </div>

            {/* ── Stats — 5 compact cards ── */}
            <div className="grid grid-cols-5 gap-3 mb-3">
              {[
                { label: 'Total Cases', value: stats.total, icon: <Activity className="w-4 h-4 text-blue-600" />, bg: 'from-blue-100 to-blue-200', text: 'text-gray-900' },
                { label: 'Work in Progress', value: stats.wip, icon: <Clock className="w-4 h-4 text-amber-600" />, bg: 'from-amber-100 to-amber-200', text: 'text-amber-800' },
                { label: 'Joined', value: stats.joined, icon: <CheckCircle className="w-4 h-4 text-emerald-600" />, bg: 'from-emerald-100 to-emerald-200', text: 'text-emerald-800' },
                { label: 'Transfers', value: stats.transfer, icon: <ArrowUpRight className="w-4 h-4 text-blue-600" />, bg: 'from-blue-100 to-blue-200', text: 'text-blue-800' },
                { label: 'Reverted', value: stats.reverted, icon: <XCircle className="w-4 h-4 text-red-500" />, bg: 'from-red-100 to-red-200', text: 'text-red-800' },
              ].map(({ label, value, icon, bg, text }) => (
                <div key={label} className="flex items-center gap-3 p-3 bg-white border border-gray-100 shadow-sm rounded-xl hover:shadow-md transition-shadow duration-200">
                  <div className={`p-2 bg-gradient-to-br ${bg} rounded-lg flex-shrink-0`}>{icon}</div>
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500 truncate leading-tight">{label}</p>
                    <p className={`text-xl font-bold leading-tight ${text}`}>{value}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* ── Search bar — slim ── */}
            <div className="flex items-center gap-3 px-4 py-2.5 bg-white border border-gray-100 shadow-sm rounded-xl">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute w-3.5 h-3.5 text-gray-400 transform -translate-y-1/2 left-3 top-1/2" />
                <input
                  type="text"
                  placeholder="Search cases, departments, employees..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  className="w-full py-1.5 pl-9 pr-4 text-sm transition-all duration-200 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
                />
              </div>
              <button className="flex items-center gap-2 px-4 py-1.5 text-sm text-gray-700 transition-colors duration-200 bg-gray-100 rounded-lg hover:bg-gray-200">
                <Filter className="w-3.5 h-3.5" />
                Filters
              </button>
            </div>
          </div>

          {/* ── Data Table ── */}
          <div className="relative overflow-hidden bg-white border border-gray-100 shadow-sm rounded-2xl">
            {loading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white bg-opacity-75">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
                  <span className="text-sm text-gray-600">Loading...</span>
                </div>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead className="border-b border-gray-200 bg-gradient-to-r from-gray-200 to-gray-100">
                  <tr>
                    {['S.NO', 'Plant', 'Case ID', 'Department', 'Designation', 'Status', 'EMP ID', 'Remarks', 'Actions'].map((h, i) => (
                      <th key={h} className={`px-3 py-2.5 text-xs font-semibold text-left text-gray-700 ${i < 8 ? 'border-r border-gray-300' : ''}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedData.map((row, index) => (
                    <tr key={row.id} className="transition-all duration-150 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 group">
                      <td className="px-3 py-2 text-xs font-medium text-gray-900 border-r border-gray-200">
                        {(currentPage - 1) * pageSize + index + 1}
                      </td>
                      <td className="px-3 py-2 text-xs text-gray-900 border-r border-gray-200">
                        <div className="flex items-center gap-1.5">
                          <div className="p-1 bg-blue-100 rounded-md group-hover:bg-blue-200 transition-colors duration-150">
                            <Building className="w-3 h-3 text-blue-600" />
                          </div>
                          <span className="font-medium truncate">{row.PLANT}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-xs font-semibold text-blue-600 truncate border-r border-gray-200 cursor-pointer hover:text-blue-800">
                        {row.CHILD_CASEID}
                      </td>
                      <td className="px-3 py-2 text-xs text-gray-900 border-r border-gray-200">
                        <div className="flex items-center gap-1">
                          <Users className="flex-shrink-0 w-3 h-3 text-gray-400" />
                          <span className="truncate">{row.DEPT}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-xs text-gray-900 border-r border-gray-200">
                        <div className="flex items-center gap-1">
                          <Briefcase className="flex-shrink-0 w-3 h-3 text-gray-400" />
                          <span className="truncate">{row.MANPOWER_DESG}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 border-r border-gray-200">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${getStatusColor(row.STATUS)}`}>
                          {getStatusIcon(row.STATUS)}
                          {row.STATUS}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-xs text-gray-900 border-r border-gray-200">
                        {row.EMPID && (
                          <div className="flex items-center gap-1">
                            <User className="flex-shrink-0 w-3 h-3 text-gray-400" />
                            <span className="truncate">{row.EMPID}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-xs text-gray-500 border-r border-gray-200">
                        <div className="truncate max-w-[120px]" title={row.REMARKS}>{row.REMARKS}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleStatusClick(row.CHILD_CASEID)}
                            className="flex items-center gap-1 px-2 py-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition-all duration-150 text-xs font-medium shadow-sm"
                          >
                            <Edit3 className="w-3 h-3" />
                            Update
                          </button>
                          <button
                            onClick={() => handleHistoryClick(row.CHILD_CASEID)}
                            className="flex items-center gap-1 px-2 py-1 bg-gradient-to-r from-[rgba(7,13,145,0.8)] to-[rgba(72,13,145,0.8)] text-white rounded-lg hover:opacity-90 transition-all duration-150 text-xs font-medium shadow-sm"
                          >
                            <History className="w-3 h-3" />
                            History
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <span>Show</span>
                  <select
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                    className="border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {[5, 10, 20, 50].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <span>of {filteredData.length} entries</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 text-xs transition-colors duration-200 border border-gray-200 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Previous
                  </button>
                  <span className="px-3 text-xs text-gray-600">Page {currentPage} of {totalPages}</span>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 text-xs transition-colors duration-200 border border-gray-200 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ── Transfer / Update Dialog ── */}
          {transferDialogOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
              <div className="w-full max-w-4xl overflow-y-auto bg-white shadow-2xl rounded-2xl">
                <div className="sticky top-0 px-5 py-3 bg-gradient-to-r from-blue-300 to-indigo-300 rounded-t-2xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold leading-tight">Update Status</h2>
                      <p className="text-xs opacity-80">Case ID: {modlData?.CHILD_CASEID}</p>
                    </div>
                    <button onClick={() => setTransferDialogOpen(false)} className="p-1.5 hover:bg-white hover:bg-opacity-20 rounded-xl transition-colors duration-150">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-4 overflow-y-auto max-h-[calc(95vh-100px)]">
                  {/* Current Details */}
                  <div className="p-4 border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl">
                    <h3 className="flex items-center gap-2 mb-3 text-sm font-semibold text-gray-900">
                      <FileText className="w-4 h-4 text-blue-600" />
                      Current Details
                    </h3>
                    <div className="grid grid-cols-3 gap-3">
                      {[['Plant Code', 'plant', modlData?.PLANT, <MapPin className="w-3.5 h-3.5" />],
                        ['Department', 'dept', modlData?.DEPT, <Users className="w-3.5 h-3.5" />],
                        ['Designation', 'designation', modlData?.MANPOWER_DESG, <Briefcase className="w-3.5 h-3.5" />]
                      ].map(([label, field, value, icon]) => (
                        <div key={field}>
                          <label className="flex items-center gap-1.5 mb-1.5 text-xs font-medium text-gray-600">
                            {icon}{label}
                          </label>
                          <input type="text" readOnly value={value || ""} className={getFieldClass(field)} />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Update Form */}
                  <div className="p-4 border border-gray-200 bg-gradient-to-r from-gray-50 to-indigo-50 rounded-xl">
                    <h3 className="mb-3 text-sm font-semibold text-gray-900">Update Status</h3>
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      <div>
                        <label className="block mb-1.5 text-xs font-medium text-gray-700">Status <span className="text-red-500">*</span></label>
                        <Select
                          value={form.status || ""}
                          onChange={(e) => setForm({ ...form, status: e.target.value })}
                          displayEmpty
                          className="w-full"
                          sx={{
                            height: 38,
                            '& .MuiOutlinedInput-notchedOutline': { borderColor: '#93b3f3ff' },
                            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#a5b4fc' },
                            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#9092f5ff', boxShadow: '0 0 0 2px #6366f133' },
                            '& .MuiSelect-select': { padding: '8px 12px', backgroundColor: '#fff', fontSize: '13px' },
                          }}
                        >
                          <MenuItem value="" disabled><span style={{ color: "#9ca3af", fontSize: 13 }}>Select Status</span></MenuItem>
                          {statusOptions.slice(1).map((option) => (
                            <MenuItem key={option} value={option} sx={{ fontSize: 13 }}>{option}</MenuItem>
                          ))}
                        </Select>
                        {errors.status && <p className="mt-1 text-xs text-red-500">{errors.status}</p>}
                      </div>

                      {form.status === "Transfer" && (
                        <div>
                          <label className="block mb-1.5 text-xs font-medium text-gray-700">Plant <span className="text-red-500">*</span></label>
                          <select value={form.currPlant} onChange={(e) => setForm({ ...form, currPlant: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500">
                            <option value="" disabled>Select Plant</option>
                            {plantCodes.map((plant) => <option key={plant.PLANT_NAME} value={plant.PLANT_NAME}>{plant.PLANT_NAME}</option>)}
                          </select>
                          {errors.currPlant && <p className="mt-1 text-xs text-red-500">{errors.currPlant}</p>}
                        </div>
                      )}

                      {(form.status !== 'WIP' && form.status !== 'Reverted' && form.status !== '') && (
                        <div>
                          <label className="block mb-1.5 text-xs font-medium text-gray-700">
                            EMP ID {(form.status === 'Joined' || form.status === 'Transfer') && <span className="text-red-500">*</span>}
                          </label>
                          {form.status === 'Joined' ? (
                            <input type="text" value={form.EMPID} onChange={(e) => setForm({ ...form, EMPID: e.target.value })}
                              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
                              placeholder="Enter EMP ID" />
                          ) : (
                            <select value={form.EMPID} onChange={(e) => { setForm({ ...form, EMPID: e.target.value }); empDetailsEmpId(e.target.value); }}
                              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500">
                              <option value="" disabled>Select EMPID</option>
                              {mhcemps.map((emp) => <option key={emp.EMP_ID} value={emp.EMP_ID}>{`${emp.EMP_ID}-${emp.EMP_NAME}`}</option>)}
                            </select>
                          )}
                          {errors.EMPID && <p className="mt-1 text-xs text-red-500">{errors.EMPID}</p>}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      {(form.status === 'Transfer' || form.status === 'Joined') && (
                        <div>
                          <label className="block mb-1.5 text-xs font-medium text-gray-700">Department</label>
                          <input type="text"
                            value={form.status === "Transfer" ? empDepartDesign.dept || "" : form.depat || ""}
                            onChange={(e) => setForm({ ...form, depat: e.target.value })}
                            disabled={form.status === 'Transfer'}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50"
                            placeholder="Department" />
                        </div>
                      )}
                      {(form.status === 'Transfer' || form.status === 'Joined') && (
                        <div>
                          <label className="block mb-1.5 text-xs font-medium text-gray-700">Designation</label>
                          <input type="text"
                            value={form.status === "Transfer" ? empDepartDesign.designation || "" : form.designation || ""}
                            onChange={(e) => setForm({ ...form, designation: e.target.value })}
                            disabled={form.status === 'Transfer'}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 disabled:bg-gray-50"
                            placeholder="Designation" />
                        </div>
                      )}
                      {form.status === "Transfer" && (
                        <div>
                          <label className="block mb-1.5 text-xs font-medium text-gray-700">Transfer Date <span className="text-red-500">*</span></label>
                          <input type="date" max={new Date().toISOString().split('T')[0]} value={form.transferDate}
                            onChange={(e) => setForm({ ...form, transferDate: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500" />
                          {errors.transferDate && <p className="mt-1 text-xs text-red-500">{errors.transferDate}</p>}
                        </div>
                      )}
                      {form.status === "Joined" && (
                        <div>
                          <label className="block mb-1.5 text-xs font-medium text-gray-700">Joined Date <span className="text-red-500">*</span></label>
                          <input type="date" max={new Date().toISOString().split('T')[0]} value={form.joinDate}
                            onChange={(e) => setForm({ ...form, joinDate: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500" />
                          {errors.joinDate && <p className="mt-1 text-xs text-red-500">{errors.joinDate}</p>}
                        </div>
                      )}
                      {form.status === 'WIP' && (
                        <div>
                          <label className="block mb-1.5 text-xs font-medium text-gray-700">Extended Date <span className="text-red-500">*</span></label>
                          <input type="date" value={form.extendedDate}
                            onChange={(e) => setForm({ ...form, extendedDate: e.target.value })}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500" />
                          {errors.extendedDate && <p className="mt-1 text-xs text-red-500">{errors.extendedDate}</p>}
                        </div>
                      )}
                      {form.status === "Reverted" && (
                        <div>
                          <label className="block mb-1.5 text-xs font-medium text-gray-700">Reverted To</label>
                          <input type="text" value={modlData?.RAISER || ''} disabled readOnly
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50" />
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block mb-1.5 text-xs font-medium text-gray-700">Comments <span className="text-red-500">*</span></label>
                    <textarea rows={3} value={form.comments}
                      onChange={(e) => setForm({ ...form, comments: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
                      placeholder="Enter your comments here..." />
                    {errors.comments && <p className="mt-1 text-xs text-red-500">{errors.comments}</p>}
                  </div>
                </div>

                <div className="sticky bottom-0 px-5 py-3 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
                  <div className="flex items-center justify-end gap-3">
                    <button onClick={() => setTransferDialogOpen(false)}
                      className="px-5 py-2 text-sm text-gray-700 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors duration-150">
                      Cancel
                    </button>
                    <button onClick={handleButtonClick} disabled={!form.status || loading}
                      className="px-5 py-2 text-sm text-white bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl hover:from-blue-700 hover:to-blue-800 shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150">
                      {loading
                        ? <span className="flex items-center gap-2"><RefreshCw className="w-4 h-4 animate-spin" />Updating...</span>
                        : form.status ? `Update ${form.status}` : 'Update Status'
                      }
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── History Dialog ── */}
          {historyDialogOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
              <div className={`bg-white rounded-2xl shadow-2xl overflow-y-auto transition-all duration-300 ${historyFullscreen ? 'w-[98vw] h-[98vh]' : 'max-w-6xl w-full max-h-[90vh]'}`}>
                <div className="sticky top-0 px-5 py-3 bg-gradient-to-r from-blue-300 to-indigo-300 rounded-t-2xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-bold">
                        <History className="w-4 h-4" /> MRF Status History
                      </h2>
                      <p className="text-xs opacity-80">Track all status changes and updates</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setHistoryFullscreen(!historyFullscreen)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white bg-opacity-20 hover:bg-opacity-30 rounded-xl transition-colors duration-150">
                        {historyFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
                      </button>
                      <button onClick={exportToExcel}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white bg-opacity-20 hover:bg-opacity-30 rounded-xl transition-colors duration-150">
                        <Download className="w-3.5 h-3.5" /> Export
                      </button>
                      <button onClick={() => { setHistoryDialogOpen(false); setHistoryFullscreen(false); }}
                        className="p-1.5 hover:bg-white hover:bg-opacity-20 rounded-xl transition-colors duration-150">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-5">
                  <div className="p-3 mb-4 bg-gray-50 rounded-xl">
                    <h3 className="flex items-center gap-1.5 mb-2 text-xs font-semibold text-gray-600">
                      <Filter className="w-3.5 h-3.5" /> Filter History
                    </h3>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        ['Status', 'status', statusOptions.slice(1).map(o => ({ value: o, label: o })), 'All Statuses'],
                        ['Plant', 'Plant', uniquePlants.map(p => ({ value: p, label: p })), 'All Plants'],
                        ['Designation', 'Design', uniqueDesignations.map(d => ({ value: d, label: d })), 'All Designations'],
                      ].map(([label, key, options, placeholder]) => (
                        <div key={key}>
                          <label className="block mb-1 text-xs font-medium text-gray-600">{label}</label>
                          <select value={historyFilters[key]} onChange={(e) => handleHistoryFilterChange(key, e.target.value)}
                            className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500">
                            <option value="">{placeholder}</option>
                            {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full border-collapse">
                      <thead className="bg-gray-100">
                        <tr>
                          {['S.No', 'Status', 'EMP ID', 'Current Plant', 'Transfer Plant', 'Designation', 'Transfer Date', 'Updated By', 'Updated Date', 'Remarks'].map((h, i) => (
                            <th key={h} className={`px-3 py-2.5 text-xs font-semibold text-left text-gray-700 border-b ${i < 9 ? 'border-r' : ''} border-gray-300`}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredHistory.map((hist, index) => (
                          <tr key={index} className="hover:bg-gray-50 transition-colors duration-100">
                            <td className="px-3 py-2 text-xs text-gray-900 border-b border-r border-gray-200">{index + 1}</td>
                            <td className="px-3 py-2 border-b border-r border-gray-200">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(hist.status)}`}>
                                {getStatusIcon(hist.status)}{hist.status}
                              </span>
                            </td>
                            {[hist.EMPID, hist.Current_Plant, hist.Plant, hist.Design, hist.Transfer_Date, hist.updated_by, hist.updated_date].map((val, i) => (
                              <td key={i} className="px-3 py-2 text-xs text-gray-900 border-b border-r border-gray-200">{val}</td>
                            ))}
                            <td className="px-3 py-2 text-xs text-gray-600 border-b border-gray-200">{hist.Remarks}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default ManPowerHrList;