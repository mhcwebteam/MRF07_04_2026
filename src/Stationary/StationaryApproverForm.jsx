import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from 'react-router-dom';
import { HiTrash } from 'react-icons/hi';
import { DataGrid } from '@mui/x-data-grid';
import { Button, Paper, TextField, Tooltip, Checkbox } from '@mui/material';
import Swal from 'sweetalert2'; // Import SweetAlert2
import { API_BASE_URL } from '../Config';
import { IMAGE_PATH } from "../Config";

const StationeryApproverForm = () => {
  const { case_id } = useParams();
  const [statData, setStationaryData] = useState([]);
  const [statComment, setCommentData] = useState([]);
  const [errors, setError] = useState('');
  const [statSubData, setSubStationaryData] = useState([]);
  const [joinedData, setJoinedData] = useState([]);
  const [isApproving, setIsApproving] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [formData, setFormData] = useState({
    date: "",
    request_for: "",
    name: "",
    email: "",
    emp_id: "",
    department: "",
    hod_name: "",
    items: [{ stationary: "", quantity: "", remarks: "" }],
    comments: "",
  });
  const [userToken, setToken] = useState(() => {
    return JSON.parse(localStorage.getItem("userInfo")) || {};
  });
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();
  const [selectedRowIds, setSelectedRowIds] = useState([]);

  const fetchDataByEmpId = async () => {
    try {
      const getDataStBYEmpId = await fetch(`${API_BASE_URL}gt-stat-userId/${case_id}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${userToken.token}`,
        }
      });

      const statAndSubStatData = await getDataStBYEmpId.json();
      setStationaryData(statAndSubStatData.Stationary_data[0]);
      const { SubStationary_data } = statAndSubStatData;

      // ADD THIS: Fetch balance quantity data
      const balanceResponse = await fetch(`${API_BASE_URL}statstock`, {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${userToken.token}`
        }
      });

      const balanceData = await balanceResponse.json();
      let stockData = [];
      if (balanceData.success && balanceData.data) {
        stockData = balanceData.data;
      } else if (Array.isArray(balanceData)) {
        stockData = balanceData;
      }

      // Create a mapping of material to balance quantity
      const balanceMap = {};
      stockData.forEach(stock => {
        balanceMap[stock.MAT] = stock.BAL_QUAN;
      });

      if (Number(userToken.Is_Employee) === 2) {
        const approvedItems = SubStationary_data.filter(
          item => item.sub_status === "Approve"
        ).map(item => ({
          ...item,
          original_quantity: item.Quantity, // Keep original for reference
          Quantity: item.approved_quantity || item.Quantity, // SHOW HOD APPROVED QUANTITY
          balance_quantity: balanceMap[item.stationary] || 0
        }));
        setSubStationaryData(approvedItems);
        setSelectedRowIds(approvedItems.map(item => item.substationary_id));
      } else {
        const todoItems = SubStationary_data.filter(item => item.sub_status === "TO_DO").map(item => ({
          ...item,
          balance_quantity: balanceMap[item.stationary] || 0 // Add balance quantity
        }));
        setSubStationaryData(todoItems);
      }
    } catch (error) {
      console.error("Error in getting the data");
    }
  }

  useEffect(() => {
    if (case_id) {
      fetchDataByEmpId();
    }
  }, [case_id]);

  useEffect(() => {
    if (!statData?.case_id) return;

    const fetchJoinedData = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}getJoinedData`, {
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            Authorization: `Bearer ${userToken.token}`,
          },
        });
        const data = await response.json();
        console.log('Raw API Response:', JSON.stringify(data, null, 2));

        if (data.status === 200 && data.joinedStatAndEmpsTable) {
          setJoinedData(data.joinedStatAndEmpsTable);
        }
      } catch (error) {
        console.error("Fetch Error:", error);
      }
    };

    fetchJoinedData();
  }, [statData]);
  const getRaiserEmployeeType = () => {
    if (!joinedData.length || !statData?.case_id) return null;

    // Find the record matching current case_id
    const matchedRecord = joinedData.find(record =>
      record.case_id === statData.case_id ||
      record.id === statData.case_id
    );

    if (matchedRecord) {
      // Return the employee type from joined data
      // Adjust the key name based on your actual database column
      return matchedRecord.Is_Employee || matchedRecord.is_employee || matchedRecord.employee_type;
    }

    return null;
  };

  useEffect(() => {
    const isPageRefresh = performance.navigation && performance.navigation.type === 1;
    if (isPageRefresh || document.referrer === document.location.href) {
      localStorage.removeItem('stationeryFormDraft');
    }
    const today = new Date();
    const formattedDate = today.toISOString().split('T')[0];

    setFormData(prev => ({ ...prev, date: formattedDate }));
  }, []);

  const handleBack = () => {
    navigate('/StationaryList');
  };
  //Hod Approval
  const handleApprove = () => {
    Swal.fire({
      title: 'Approved!',
      text: `Case ID: ${case_id} has been approved successfully`,
      icon: 'success',
      confirmButtonColor: '#10b981',
    });
  }
  const userData =
  {
    "hod_name": userToken.employee,
  }
  // Submit Approval selected rows
  // Submit Approval selected rows

  const handleApproveSelected = async () => {
    const selectedData = statSubData.filter((row) =>
      selectedRowIds.includes(row.substationary_id)
    );

    const UnselectedData = statSubData.filter((row) =>
      !selectedRowIds.includes(row.substationary_id)
    );

    // Validation checks (keep existing validation code)
    const validationErrors = [];

    selectedData.forEach((item, index) => {
      // Check for zero quantity - skip this check for store person (Is_Employee == 2)
      // if (userToken.Is_Employee != 2) {
      //   if (!item.Quantity || parseInt(item.Quantity) === 0) {
      //     validationErrors.push(`Item "${item.stationary}": Zero quantity is not allowed`);
      //   }
      // }

      // Check for zero available quantity
      if ((item.balance_quantity === 0 || item.balance_quantity === "0") &&
        item.Quantity && parseInt(item.Quantity) > 0) {
        validationErrors.push(`Item "${item.stationary}": Cannot approve - Requested quantity (${item.Quantity}) exceeds available quantity (0)`);
      }

      // Check if requested quantity exceeds available quantity
      if (item.Quantity && item.balance_quantity && parseInt(item.Quantity) > parseInt(item.balance_quantity)) {
        validationErrors.push(`Item "${item.stationary}": Requested quantity (${item.Quantity}) exceeds available quantity (${item.balance_quantity})`);
      }

      // Check for negative quantity
      if (item.Quantity && parseInt(item.Quantity) < 0) {
        validationErrors.push(`Item "${item.stationary}": Negative quantity is not allowed`);
      }

      // Check for negative available quantity
      if (item.balance_quantity && parseInt(item.balance_quantity) < 0) {
        validationErrors.push(`Item "${item.stationary}": Cannot approve - Invalid stock quantity (${item.balance_quantity})`);
      }
    });

    // If there are validation errors, show them and return
    if (validationErrors.length > 0) {
      Swal.fire({
        title: 'Validation Error!',
        html: validationErrors.join('<br>'),
        icon: 'error',
        confirmButtonColor: '#ef4444',
        width: '400px',
        customClass: {
          popup: 'swal-compact',
          title: 'swal-compact-title',
          htmlContainer: 'swal-compact-text',
          confirmButton: 'swal-compact-button'
        }
      });
      return;
    }

    // UPDATED: Map selectedData to include approved_quantity
    const mappedSelectedData = selectedData.map(item => ({
      ...item,
      // For HOD: Store as approved_quantity
      // For Store Person: Store as issued_quantity (the final quantity to issue)
      ...(userToken.Is_Employee == 2
        ? { issued_quantity: item.Quantity }
        : { approved_quantity: item.Quantity })
    }));

    const data = {
      "subStat": mappedSelectedData, // Use mapped data instead of selectedData
      "UserData": userData,
      "UnselectedData": UnselectedData,
      statComment
    };

    var selectedCount = data.subStat.length;
    var unselectedCount = data.UnselectedData.length;

    var url = null;
    if (!(userToken.Is_Employee == 2)) {
      url = "stat-hod-aprvl";
    } else {
      url = "stat-store-approval";
    }

    // Show confirmation dialog and wait for user response
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: `Do you want to approve this request? You have selected ${selectedCount} item(s) and unselected ${unselectedCount} item(s).`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes',
      cancelButtonText: 'No',
    });

    // Only proceed if user confirmed
    if (!result.isConfirmed) {
      return;
    }

    // SET LOADING STATE TO TRUE
    setIsApproving(true);

    try {
      const subStatUpdate = await fetch(`${API_BASE_URL}${url}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          Authorization: `Bearer ${userToken.token}`
        },
        body: JSON.stringify(data)
      });

      if (subStatUpdate.ok) {
        Swal.fire({
          title: 'Approved!',
          text: `Case ID: ${case_id} has been approved successfully`,
          icon: 'success',
          confirmButtonColor: '#10b981',
        });
        fetchDataByEmpId();
        navigate('/participants');
      }

    } catch (error) {
      console.error("Error In Updating");
      Swal.fire({
        title: 'Error!',
        text: 'Failed to approve the stationery request',
        icon: 'error',
        confirmButtonColor: '#ef4444',
      });
    } finally {
      // RESET LOADING STATE
      setIsApproving(false);
    }
  };

  //Reject Selected Rows-----
  const handleRejectSelected = async () => {
    const selectedData = statSubData.filter((row) =>
      selectedRowIds.includes(row.substationary_id)
    );

    const data = {
      "subStat": selectedData, "UserData": userData, statComment
    }

    // Show confirmation dialog and wait for user response
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: "want to reject this request?",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes',
      cancelButtonText: 'No',
    });

    // Only proceed if user confirmed
    if (!result.isConfirmed) {
      return;
    }

    // SET LOADING STATE TO TRUE
    setIsClosing(true);

    try {
      const subStatUpdate = await fetch(`${API_BASE_URL}stat-hod-rejct`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          Authorization: `Bearer ${userToken.token}`
        },
        body: JSON.stringify(data)
      });

      if (subStatUpdate.ok) {
        // Show rejection sweet alert
        Swal.fire({
          title: 'Rejected!',
          text: `Case ID: ${case_id} has been rejected`,
          icon: 'error',
          confirmButtonColor: '#ef4444',
        });
        fetchDataByEmpId();
        navigate('/participants');
      }
    } catch (error) {
      console.error("Error In Updating");
      // Show error sweet alert
      Swal.fire({
        title: 'Error!',
        text: 'Failed to reject the stationery request',
        icon: 'warning',
        confirmButtonColor: '#f59e0b',
      });
    } finally {
      // RESET LOADING STATE
      setIsClosing(false);
    }
  };

  const columns = [
    {
      field: 'case_id',
      headerName: 'CASE ID',
      width: 110,
      headerClassName: 'table-header',
    },
    {
      field: 'stationary',
      headerName: 'STATIONERY',
      width: 170,
      headerClassName: 'table-header',
    },
    {
      field: 'Quantity',
      headerName: 'QUANTITY',
      width: 110,
      headerClassName: 'table-header',
      renderCell: (params) => (
        <TextField
          variant="outlined"
          size="small"
          type="number"
          value={params.row.Quantity || ''}
          onChange={(e) => {
            handleInputChange(params.row.substationary_id, e.target.value, 'Quantity')
          }}
          inputProps={{
            min: 0,
            step: 1
          }}
          sx={{
            fontSize: '0.75rem',
            '& .MuiOutlinedInput-root': {
              fontSize: '0.75rem',
              padding: '4px 8px',
              backgroundColor: 'white',
              '& fieldset': {
                border: 'none',
              },
              '&:hover fieldset': {
                border: 'none',
              },
              '&.Mui-focused fieldset': {
                border: 'none',
              },
            },
            '& .MuiInputBase-input': {
              padding: '4px 8px',
            },
            '& input[type=number]': {
              MozAppearance: 'textfield',
            },
            '& input[type=number]::-webkit-outer-spin-button': {
              WebkitAppearance: 'none',
              margin: 0,
            },
            '& input[type=number]::-webkit-inner-spin-button': {
              WebkitAppearance: 'none',
              margin: 0,
            },
          }}
        />
      ),
    },
    // COMMENTS COLUMN - Only shown for Store Person (Is_Employee == 2)
    ...(userToken.Is_Employee == 2 ? [{
      field: 'hod_comments',
      headerName: 'COMMENTS',
      width: 250,
      headerClassName: 'table-header',
      renderCell: (params) => (
        <TextField
          variant="outlined"
          size="small"
          multiline
          minRows={1}
          maxRows={3}
          value={params.row.store_comments || ''} // CHANGED: Use store_comments instead of hod_comments
          onChange={(e) =>
            handleInputChange(params.row.substationary_id, e.target.value, 'store_comments') // CHANGED: Save as store_comments
          }
          onKeyDown={(e) => {
            e.stopPropagation();
          }}
          sx={{
            fontSize: '0.75rem',
            width: '100%',
            '& .MuiOutlinedInput-root': {
              fontSize: '0.75rem',
              backgroundColor: 'white',
              '& fieldset': {
                border: 'none',
              },
              '&:hover fieldset': {
                border: 'none',
              },
              '&.Mui-focused fieldset': {
                border: 'none',
              },
            },
            '& .MuiInputBase-input': {
              padding: '4px 8px',
              resize: 'none',
            }
          }}
          placeholder="Enter your comments..." // This placeholder will now show on empty field
        />
      ),
    }] : []),
    {
      field: 'balance_quantity',
      headerName: 'AVAILABLE QUANTITY',
      width: 250,
      headerClassName: 'table-header',
      align: 'center',
      flex: 1,
      renderCell: (params) => (
        <div style={{
          padding: '4px 8px',
          fontSize: '0.75rem',
          fontWeight: 'bold',
          color: params.value > 0 ? '#2e7d32' : params.value === 0 ? '#f57c00' : '#d32f2f',
          backgroundColor: 'transparent',
          borderRadius: '4px',
          textAlign: 'center',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: '100%'
        }}>
          {params.value || 0}
        </div>
      ),
    },
  ];
  const handleInputChange = (id, value, field) => {
    if (field === 'Quantity') {
      const quantity = parseInt(value);

      // Get raiser's employee type from joined data
      const raiserEmployeeType = getRaiserEmployeeType();

      console.log("Raiser's Employee Type:", raiserEmployeeType);
      console.log("Current case_id:", statData?.case_id);

      if (raiserEmployeeType) {
        // Set limit based on raiser's employee type
        let limit;
        if (raiserEmployeeType === 1 || raiserEmployeeType === 2) {
          limit = 2;
        } else if (raiserEmployeeType === 3) {
          limit = 10;
        } else {
          limit = 2; // default limit
        }

        if (quantity > limit) {
          Swal.fire({
            title: 'Limit Exceeded!',
            text: `Maximum allowed quantity for this request is ${limit} (based on raiser's employee type)`,
            icon: 'warning',
            confirmButtonColor: '#3085d6'
          });
          return; // Prevent update
        }
      } else {
        console.warn("Could not determine raiser's employee type");
      }
    }

    // Update the data if within limits
    setSubStationaryData(prev =>
      prev.map(row =>
        row.substationary_id === id ? { ...row, [field]: value } : row
      )
    );
  };


  // Calculate dynamic height based on number of records
  const calculateTableHeight = () => {
    const baseHeight = 100; // Header and footer height
    const rowHeight = 52; // Height per row
    const maxHeight = 400; // Maximum height
    const minHeight = 200; // Minimum height

    const calculatedHeight = baseHeight + (statSubData.length * rowHeight);
    return Math.min(Math.max(calculatedHeight, minHeight), maxHeight);
  };

  const inputStyle = "w-full border border-blue-500 rounded-xl p-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400";
  const highlightedInputStyle = "w-full border border-blue-500 rounded-xl p-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 bg-blue-50";
  const errorInputStyle = "w-full border border-red-500 rounded-xl p-1 text-xs focus:outline-none focus:ring-1 focus:ring-red-400 bg-red-50";

  return (
    <div className="pt-10 pb-8 px-6 -mt-10">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow border-2 border-blue-500 overflow-hidden">
          <div className="p-2">
            <div className="flex justify-between items-center">
              <div className="flex items-center">
                <img src={`${IMAGE_PATH}/quote6.png`} alt="Logo" className="mr-2 w-60 h-12 rounded-lg" />
              </div>
              <div className="flex-grow flex justify-center">
                <div className="bg-[#83bcc9] px-4 py-1 rounded-lg inline-block -ml-28">
                  {userToken.Is_Employee == 2 ? (<h1 className="text-lg font-bold text-white">Stationery Store Approval Form</h1>) : (<h1 className="text-lg font-bold text-white">Stationery HOD Approval Form</h1>)}
                </div>
              </div>
              <div>
                <button
                  onClick={handleBack}
                  className="text-white bg-gradient-to-br from-[#4183a5] via-[#56b2c4] to-[#139aed] hover:bg-gradient-to-r hover:from-[#c71d6f] hover:to-[#d09693] rounded-full p-1">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M19 12H5M12 19l-7-7 7-7" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <div className="h-0.5 bg-blue-600 w-[95%] mx-auto"></div>
          <div className="p-6 space-y-4">
            {/* Top Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-x-4 gap-y-3">
              {/* Image Section - Smaller */}
              <div className="flex justify-center">
                <img
                  src={`${IMAGE_PATH}/stationeryimg.jpg`}
                  alt="Form process illustration"
                  className="max-w-full h-24 mt-2"
                />
              </div>

              {/* Right Side Form Fields - Now taking 3 columns */}
              {/* Added this div on 04.11.25  */}
             <div className="space-y-1 lg:col-span-3">
                {/* Row 1: Employee Name and Date */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {/* Employee Name field */}
                  <div>
                    <div className="flex items-center">
                      <label className="w-1/3 text-indigo-800 font-bold text-xs">
                        Employee Name<span className="text-red-500 ml-1">*</span>
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={statData.name}
                        readOnly
                        className={errors.name && attempted ? errorInputStyle : highlightedInputStyle}
                      />
                    </div>
                    {errors.name && attempted && (
                      <div className="ml-1/3 pl-24 text-red-500 text-xs">{errors.name}</div>
                    )}
                  </div>

                  {/* Date field */}
                  <div>
                    <div className="flex items-center">
                      <label className="w-1/3 text-indigo-800 font-bold text-xs">
                        Date<span className="text-red-500 ml-1">*</span>
                      </label>
                      <input
                        type="date"
                        name="date"
                        value={formData.date}
                        readOnly
                        className={errors.date && attempted ? errorInputStyle : highlightedInputStyle}
                      />
                    </div>
                    {errors.date && attempted && (
                      <div className="ml-1/3 pl-24 text-red-500 text-xs">{errors.date}</div>
                    )}
                  </div>
                </div>

                {/* Row 2: Email Id (full width) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div>
                    <div className="flex items-center">
                      <label className="w-1/3 text-indigo-800 font-bold text-xs">
                        Email Id<span className="text-red-500 ml-1">*</span>
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={statData.email}
                        readOnly
                        className={errors.email && attempted ? errorInputStyle : highlightedInputStyle}
                      />
                    </div>
                    {errors.email && attempted && (
                      <div className="ml-1/3 pl-24 text-red-500 text-xs">{errors.email}</div>
                    )}
                  </div>
                </div>

                {/* Other's Name field - Show only if request was made for Others */}
                {statData.request_for === "Others" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center">
                        <label className="w-1/3 text-indigo-800 font-bold text-xs">
                          Other's Name<span className="text-red-500 ml-1">*</span>
                        </label>
                        <input
                          type="text"
                          name="others_name"
                          value={statData.others_name || ''}
                          readOnly
                          className={highlightedInputStyle}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Row 3: Request For and Employee ID */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {/* Request For - Radio Buttons */}
                  <div>
                    <div className="flex items-center">
                      <label className="w-1/3 text-indigo-800 font-bold text-xs">
                        Request For<span className="text-red-500 ml-1">*</span>
                      </label>
                      <div className="flex gap-2">
                        <label className="flex items-center cursor-pointer">
                          <input
                            type="radio"
                            name="request_for"
                            checked={statData.request_for === "Self"}
                            disabled
                            className={`mr-1 h-3 w-3 ${errors.request_for && attempted ? "text-red-600" : "text-blue-600"}`}
                          />
                          <span className="text-xs">Self</span>
                        </label>
                        <label className="flex items-center cursor-pointer">
                          <input
                            type="radio"
                            name="request_for"
                            checked={statData.request_for === "Others"}
                            disabled
                            className={`mr-1 h-3 w-3 ml-8 ${errors.request_for && attempted ? "text-red-600" : "text-blue-600"}`}
                          />
                          <span className="text-xs">Others</span>
                        </label>
                      </div>
                    </div>
                    {errors.request_for && attempted && (
                      <div className="ml-1/3 pl-24 text-red-500 text-xs">{errors.request_for}</div>
                    )}
                  </div>

                  {/* Employee ID field */}
                  <div>
                    <div className="flex items-center">
                      <label className="w-1/3 text-indigo-800 font-bold text-xs">
                        Employee ID<span className="text-red-500 ml-1">*</span>
                      </label>
                      <input
                        type="text"
                        name="emp_id"
                        value={statData.emp_id}
                        readOnly
                        className={errors.emp_id && attempted ? errorInputStyle : highlightedInputStyle}
                      />
                    </div>
                    {errors.emp_id && attempted && (
                      <div className="ml-1/3 pl-24 text-red-500 text-xs">{errors.emp_id}</div>
                    )}
                  </div>
                </div>

                {/* Row 4: Department and Department HOD */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {/*Department field*/}
                  <div>
                    <div className="flex items-center">
                      <label className="w-1/3 text-indigo-800 font-bold text-xs">
                        Department<span className="text-red-500 ml-1">*</span>
                      </label>
                      <input
                        type="text"
                        name="department"
                        value={statData.department}
                        readOnly
                        className={errors.department && attempted ? errorInputStyle : highlightedInputStyle}
                      />
                    </div>
                    {errors.department && attempted && (
                      <div className="ml-1/3 pl-24 text-red-500 text-xs">{errors.department}</div>
                    )}
                  </div>

                  {/* Department HOD field */}
                  <div>
                    <div className="flex items-center">
                      <label className="w-1/3 text-indigo-800 font-bold text-xs">
                        {(userToken.Is_Employee == 2) ? (<>Stores Department</>) : (<>Department HOD</>)}<span className="text-red-500 ml-1">*</span>
                      </label>
                      <input
                        type="text"
                        name="hod_name"
                        value={statData.current_user}
                        readOnly
                        className={errors.hod_name && attempted ? errorInputStyle : highlightedInputStyle}
                      />
                    </div>
                    {errors.hod_name && attempted && (
                      <div className="ml-1/3 pl-24 text-red-500 text-xs">{errors.hod_name}</div>
                    )}
                  </div>
                </div>

                {/* Row 5: Req For EmpId and Req For EmpDept */}
                {(statData.req_for_emp_id || statData.req_for_emp_dept) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center">
                        <label className="w-1/3 text-indigo-800 font-bold text-xs">
                          Req For EmpId<span className="text-red-500 ml-1">*</span>
                        </label>
                        <input
                          type="text"
                          name="req_for_emp_id"
                          value={statData.req_for_emp_id || ''}
                          readOnly
                          className={highlightedInputStyle}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center">
                        <label className="w-1/3 text-indigo-800 font-bold text-xs">
                          Req. Emp Dept<span className="text-red-500 ml-1">*</span>
                        </label>
                        <input
                          type="text"
                          name="req_for_emp_dept"
                          value={statData.req_for_emp_dept || ''}
                          readOnly
                          className={highlightedInputStyle}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Stationery Items Section with DataGrid - improved styling */}
            <div className="mt-4">
              {/* Header with heading and centered buttons */}
              <div className="flex flex-col items-center mb-3 mx-4">
                <label className="text-indigo-800 font-bold text-base mb-2">
                  Stationery Items<span className="text-red-500 ml-1">*</span>
                </label>
              </div>
              <div className="mx-4">
                {!(statData.stores_status == "Approve") ? (
                  <Paper
                    elevation={0}
                    sx={{
                      height: calculateTableHeight(),
                      width: '100%',
                      border: '1px solid #bfdbfe',
                      borderRadius: '0.5rem',
                      overflow: 'hidden'
                    }}
                  >
                    <DataGrid
                      rows={statSubData}
                      columns={columns}
                      getRowId={(row) => row.substationary_id}
                      checkboxSelection
                      disableRowSelectionOnClick
                      rowSelectionModel={selectedRowIds}
                      onRowSelectionModelChange={(ids) => {
                        // Prevent deselection for store person
                        if (userToken.Is_Employee != 2) {
                          setSelectedRowIds(ids);
                        }
                      }}
                      isRowSelectable={(params) => {
                        // Disable checkbox interaction for store person
                        if (userToken.Is_Employee == 2) {
                          return false;
                        }
                        return true;
                      }}
                      slots={{
                        baseCheckbox: (props) => {
                          if (props.inputProps && props.inputProps['aria-label'] === 'Select all rows') {
                            return (
                              <Tooltip title="Select All Items" placement="top" arrow>
                                <Checkbox
                                  {...props}
                                  checked={selectedRowIds.length === statSubData.length && statSubData.length > 0}
                                  indeterminate={selectedRowIds.length > 0 && selectedRowIds.length < statSubData.length}
                                  onChange={(e) => {
                                    if (userToken.Is_Employee != 2) {
                                      if (e.target.checked) {
                                        setSelectedRowIds(statSubData.map(row => row.substationary_id));
                                      } else {
                                        setSelectedRowIds([]);
                                      }
                                    }
                                  }}
                                  disabled={userToken.Is_Employee == 2}
                                  sx={{
                                    color: '#3b82f6',
                                    '&.Mui-checked': { color: '#3b82f6' },
                                    '&.MuiCheckbox-indeterminate': { color: '#3b82f6' },
                                    '&.Mui-disabled': {
                                      color: '#93c5fd !important', // Light blue color when disabled
                                    },
                                    padding: '2px',
                                  }}
                                />
                              </Tooltip>
                            );
                          }
                          return <Checkbox {...props} />;
                        },
                      }}
                      sx={{
                        border: '1px solid #3b82f6',
                        borderRadius: '12px',
                        overflow: 'hidden',
                        '& .MuiDataGrid-columnHeaders .MuiDataGrid-columnHeader': {
                          backgroundColor: '#2563eb !important',
                          color: 'white !important',
                        },
                        '& .MuiDataGrid-columnHeaders': {
                          backgroundColor: '#2563eb !important',
                          color: 'white !important',
                          fontWeight: 'bold',
                          fontSize: '0.8rem',
                          borderBottom: '1px solid #3b82f6',
                        },
                        '& .MuiDataGrid-columnHeader--sortable .MuiDataGrid-columnHeaderTitle': {
                          fontWeight: 'bold',
                          color: 'white !important',
                        },
                        '& .MuiDataGrid-columnHeader': {
                          backgroundColor: '#2563eb !important',
                          color: 'white !important',
                          borderRight: '1px solid #93c5fd',
                        },
                        // NEW STYLES FOR ARROWS, THREE DOTS, AND CHECKBOX BORDERS
                        '& .MuiDataGrid-columnHeader .MuiDataGrid-sortIcon': {
                          color: 'white !important',
                        },
                        '& .MuiDataGrid-columnHeader .MuiDataGrid-menuIcon': {
                          color: 'white !important',
                        },
                        '& .MuiDataGrid-columnHeader .MuiDataGrid-menuIconButton': {
                          color: 'white !important',
                        },
                        '& .MuiDataGrid-columnHeader .MuiIconButton-root': {
                          color: 'white !important',
                        },
                        '& .MuiDataGrid-columnHeader .MuiCheckbox-root': {
                          color: 'white !important',
                          '& .MuiSvgIcon-root': {
                            color: 'white !important',
                          },
                        },
                        '& .MuiDataGrid-columnHeaderCheckbox .MuiCheckbox-root': {
                          color: 'white !important',
                          '& .MuiSvgIcon-root': {
                            color: 'white !important',
                          },
                        },
                        // Rest of your existing styles...
                        '& .MuiDataGrid-cell': {
                          border: '1px solid #93c5fd',
                          fontSize: '0.75rem',
                          padding: '4px',
                        },
                        '& .MuiDataGrid-row': {
                          borderBottom: '1px solid #e0f2fe',
                        },
                        '& .MuiDataGrid-row:nth-of-type(even)': {
                          backgroundColor: '#f0f9ff',
                        },
                        '& .MuiDataGrid-row:hover': {
                          backgroundColor: '#e0f2fe',
                        },
                        '.MuiCheckbox-root': {
                          color: '#3b82f6',
                          padding: '2px',
                        },
                        '& .MuiDataGrid-footerContainer': {
                          borderTop: '1px solid #3b82f6',
                          backgroundColor: '#f8fafc',
                        },
                      }}
                      initialState={{
                        pagination: {
                          paginationModel: { pageSize: 10, page: 0 },
                        },
                      }}
                      pageSizeOptions={[5, 10]}
                    />
                  </Paper>
                ) : (
                  <div className="text-center bg-gradient-to-r from-red-500 to-yellow-300 text-white px-2 py-1 rounded">
                    Overall Process is Completed
                  </div>
                )}
              </div>
            </div>

            {/* Logs and Comments Section - moved below table */}
            <div className="mt-4 mx-4 space-y-2">
              <div>
                <div className="flex items-center mb-1">
                  <label className="text-indigo-800 font-bold text-xs">Logs and Comments</label>
                </div>

                {/* Header with two columns - SWAPPED */}
                <div className="bg-blue-600 text-white grid grid-cols-2 p-1 rounded-t-lg">
                  <div className="font-medium text-xs pr-1 border-r border-white">Hod Comments</div>
                  <div className="font-medium text-xs pl-1">Activity Logs</div>
                </div>

                {/* Logs and Comments row - SWAPPED */}
                <div className="grid grid-cols-2 border-b border-gray-300 p-1 rounded-b-lg">
                  <div className="pr-1 border-r border-gray-300">
                    {statData.hod_comment ? (
                      <input
                        value={statData.hod_comment}
                        readOnly
                        className={`${inputStyle} text-center h-10 rounded-lg text-xs px-2`}
                        style={{ backgroundColor: "#83b9fb" }}
                        placeholder="Add your comments here..." />)
                      :
                      (<input
                        type="text"
                        name="overall_comment"
                        value={statComment.overall_comment}
                        onChange={(e) =>
                          setCommentData(() => ({ overall_comment: e.target.value }))
                        }
                        className={`${inputStyle} text-start h-10 rounded-lg text-xs px-2`}
                        placeholder="Add your comments here..." />)}
                  </div>
                  <div className="pl-1">
                    <div className="text-sm text-gray-700 mb-2">
                      <span className="text-sm bg-gradient-to-r from-red-500 to-yellow-300 text-white px-2 py-1 rounded">
                        {statData.raiser_date
                          ? (() => {
                            const date = new Date(statData.raiser_date);
                            const formattedDate = date.toLocaleDateString('en-GB').replace(/\//g, '-');
                            const formattedTime = date.toLocaleTimeString('en-GB', {
                              hour12: false, // 24-hour format
                            });
                            return `${formattedDate} ${formattedTime}`;
                          })()
                          : ''}


                      </span> <span className="text-xs font-bold bg-gradient-to-r from-blue-500 to-blue-300 text-white px-2 py-1 rounded">{`Raised by ${statData.name}`}</span>
                    </div>
                    {
                      statData.hod_aprvl_date ? (
                        <div className="text-sm text-gray-700">
                          <span className="text-sm bg-gradient-to-r from-red-500 to-yellow-300 text-white px-2 py-1 rounded">
                            {statData.hod_aprvl_date.split('.')[0]}
                          </span>
                          <span className="text-xs font-bold bg-gradient-to-r from-blue-500 to-blue-300 text-white px-2 py-1 rounded">
                            {`Last approved by ${statData.hod_name}`}
                          </span>
                        </div>
                      ) : (
                        <div className="text-sm text-gray-700">
                          <span className="text-sm bg-gradient-to-r from-red-500 to-yellow-300 text-white px-2 py-1 rounded">
                            Approval is in First Stage
                          </span>
                          <span className="text-xs font-bold ml-1 bg-gradient-to-r from-blue-500 to-blue-300 text-white px-2 py-1 rounded">
                            {`Last approved by ${statData.hod_name}`}
                          </span>
                        </div>
                      )
                    }
                  </div>
                </div>
              </div>
            </div>
            {/* CENTERED BUTTONS with loading states */}
            <div className="flex gap-2 justify-center items-center">
              {!(statData.stores_status == "Approve") ? (
                <Button
                  variant="contained"
                  color="success"
                  onClick={handleApproveSelected}
                  disabled={selectedRowIds.length === 0 || isApproving || isClosing} // Added isClosing
                  sx={{
                    fontSize: '0.7rem',
                    py: 0.5,
                    bgcolor: (isApproving || isClosing) ? '#d1fae5' : '#10b981', // Updated condition
                    color: (isApproving || isClosing) ? '#065f46' : 'white', // Updated condition
                    '&:hover': {
                      bgcolor: (isApproving || isClosing) ? '#d1fae5' : '#059669' // Updated condition
                    },
                    '&.Mui-disabled': {
                      bgcolor: '#d1fae5',
                      color: '#065f46'
                    },
                    minWidth: '80px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  {isApproving ? (
                    <>
                      Approving
                      <div className="flex space-x-1 ml-1">
                        <div className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                    </>
                  ) : isClosing ? (
                    'APPROVE' // Show normal text when closing is in progress
                  ) : (
                    'APPROVE'
                  )}
                </Button>
              ) : ("")}

              {!(userToken.Is_Employee == 2) ? (
                <Button
                  variant="contained"
                  color="error"
                  onClick={handleRejectSelected}
                  disabled={selectedRowIds.length === 0 || isClosing || isApproving} // Added isApproving
                  sx={{
                    fontSize: '0.7rem',
                    py: 0.5,
                    bgcolor: (isClosing || isApproving) ? '#fee2e2' : '#ef4444', // Updated condition
                    color: (isClosing || isApproving) ? '#991b1b' : 'white', // Updated condition
                    '&:hover': {
                      bgcolor: (isClosing || isApproving) ? '#fee2e2' : '#dc2626' // Updated condition
                    },
                    '&.Mui-disabled': {
                      bgcolor: '#fee2e2',
                      color: '#991b1b'
                    },
                    minWidth: '70px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  {isClosing ? (
                    <>
                      Closing
                      <div className="flex space-x-1 ml-1">
                        <div className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-1 h-1 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                    </>
                  ) : isApproving ? (
                    'CLOSE' // Show normal text when approving is in progress
                  ) : (
                    'CLOSE'
                  )}
                </Button>
              ) : ""}
            </div>
          </div>
        </div>
      </div>
      {showModal && <Modal onClose={() => setShowModal(false)} />}
    </div>
  );
};

export default StationeryApproverForm;