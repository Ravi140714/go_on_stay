import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardList, CheckSquare, ListTodo, Plus, Search, Filter,
  Trash2, Edit, Eye, X, Check, Play, CheckCircle2, Clock,
  AlertTriangle, AlertCircle, Building2, DoorClosed, Calendar,
  ArrowUpDown, RefreshCw, ShieldCheck, Sparkles, Tag, HelpCircle,
  FileText, CheckCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  ownerTaskService,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES
} from '../../services';
import { formatDisplayDate } from '../../utils/dateUtils';

const OwnerTaskManagement = ({ hotels = [] }) => {
  const { user, isHotelOwner, isAdmin, isSuperAdmin, showToast } = useAuth();
  const { t } = useLanguage();

  // Tasks State
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [backendNotice, setBackendNotice] = useState(null);
  const [isBackendConnected, setIsBackendConnected] = useState(false);

  // Filters & Search
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, PENDING, IN_PROGRESS, COMPLETED
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [selectedHotelFilter, setSelectedHotelFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('NEWEST'); // NEWEST, OLDEST, DUE_SOONEST, DUE_LATEST

  // Modals
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [viewingTask, setViewingTask] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [taskToComplete, setTaskToComplete] = useState(null);
  const [verificationNote, setVerificationNote] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    hotel_id: '',
    room_number: '',
    category: 'CLEANING',
    priority: 'MEDIUM',
    due_date: '',
    additional_notes: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submittingForm, setSubmittingForm] = useState(false);

  // Permission Guard Check
  const isAuthorizedManager = isHotelOwner || isAdmin || isSuperAdmin;

  useEffect(() => {
    fetchTasks();
  }, []);

  // When hotels prop loads, set default hotel_id for form
  useEffect(() => {
    if (hotels.length > 0 && !formData.hotel_id) {
      setFormData(prev => ({ ...prev, hotel_id: String(hotels[0].id) }));
    }
  }, [hotels]);

  const fetchTasks = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await ownerTaskService.getTasks();
      setTasks(res.tasks || []);
      setIsBackendConnected(res.isBackendConnected);
      setBackendNotice(res.backendNotice);
    } catch (err) {
      console.error('Failed to load tasks:', err);
      showToast?.('Failed to load tasks', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Summary statistics
  const stats = useMemo(() => {
    return ownerTaskService.calculateStats(tasks);
  }, [tasks]);

  // Filtered & Sorted Tasks List
  const filteredTasks = useMemo(() => {
    let result = [...tasks];

    // Status Filter
    if (statusFilter !== 'ALL') {
      result = result.filter(t => t.status === statusFilter);
    }

    // Category Filter
    if (categoryFilter !== 'ALL') {
      result = result.filter(t => t.category === categoryFilter);
    }

    // Priority Filter
    if (priorityFilter !== 'ALL') {
      result = result.filter(t => t.priority === priorityFilter);
    }

    // Hotel Filter
    if (selectedHotelFilter !== 'ALL') {
      result = result.filter(t => String(t.hotel_id) === String(selectedHotelFilter));
    }

    // Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(t =>
        t.title?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.room_number?.toLowerCase().includes(q) ||
        t.additional_notes?.toLowerCase().includes(q) ||
        t.hotel_name?.toLowerCase().includes(q)
      );
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'DUE_SOONEST') {
        const dateA = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const dateB = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return dateA - dateB;
      }
      if (sortBy === 'DUE_LATEST') {
        const dateA = a.due_date ? new Date(a.due_date).getTime() : -Infinity;
        const dateB = b.due_date ? new Date(b.due_date).getTime() : -Infinity;
        return dateB - dateA;
      }
      if (sortBy === 'OLDEST') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      // Default: NEWEST
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return result;
  }, [tasks, statusFilter, categoryFilter, priorityFilter, selectedHotelFilter, searchQuery, sortBy]);

  // Reset & Open Create Form
  const handleOpenCreateModal = () => {
    const defaultHotelId = hotels.length > 0 ? String(hotels[0].id) : '';
    setEditingTask(null);
    setFormData({
      title: '',
      description: '',
      hotel_id: defaultHotelId,
      room_number: '',
      category: 'CLEANING',
      priority: 'MEDIUM',
      due_date: new Date().toISOString().split('T')[0],
      additional_notes: '',
    });
    setFormErrors({});
    setShowAddEditModal(true);
  };

  // Open Edit Form
  const handleOpenEditModal = (task) => {
    setEditingTask(task);
    setFormData({
      title: task.title || '',
      description: task.description || '',
      hotel_id: String(task.hotel_id || (hotels[0]?.id || '')),
      room_number: task.room_number || '',
      category: task.category || 'OTHER',
      priority: task.priority || 'MEDIUM',
      due_date: task.due_date || '',
      additional_notes: task.additional_notes || '',
    });
    setFormErrors({});
    setShowAddEditModal(true);
  };

  // Validate form
  const validateForm = () => {
    const errors = {};
    if (!formData.title.trim()) {
      errors.title = 'Task title is required.';
    } else if (formData.title.trim().length < 3) {
      errors.title = 'Task title must be at least 3 characters.';
    }

    if (!formData.description.trim()) {
      errors.description = 'Task description is required.';
    }

    if (!formData.hotel_id && hotels.length > 0) {
      errors.hotel_id = 'Please select a hotel property.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit Create or Edit Form
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmittingForm(true);
    try {
      const selectedHotel = hotels.find(h => String(h.id) === String(formData.hotel_id));
      const payload = {
        ...formData,
        hotel_name: selectedHotel?.name || 'Hotel Property',
      };

      if (editingTask) {
        const updated = await ownerTaskService.updateTask(editingTask.id, payload);
        setTasks(prev => prev.map(t => (String(t.id) === String(editingTask.id) ? { ...t, ...updated } : t)));
        showToast?.('Task updated successfully!', 'success');
      } else {
        const created = await ownerTaskService.createTask(payload, user);
        setTasks(prev => [created, ...prev]);
        showToast?.('New task created successfully in Pending state!', 'success');
      }

      setShowAddEditModal(false);
      setEditingTask(null);
    } catch (err) {
      console.error('Error saving task:', err);
      showToast?.(err.message || 'Failed to save task.', 'error');
    } finally {
      setSubmittingForm(false);
    }
  };

  // Stage 1 -> Stage 2: Start Task
  const handleStartTask = async (task) => {
    try {
      const updated = await ownerTaskService.startTask(task.id);
      setTasks(prev => prev.map(t => (String(t.id) === String(task.id) ? { ...t, ...updated } : t)));
      showToast?.(`Task "${task.title}" has been started and is now In Progress!`, 'success');
      if (viewingTask && String(viewingTask.id) === String(task.id)) {
        setViewingTask(prev => ({ ...prev, ...updated }));
      }
    } catch (err) {
      showToast?.('Failed to start task.', 'error');
    }
  };

  // Stage 2 -> Stage 3: Open Manager Verification Modal
  const handleOpenCompleteModal = (task) => {
    setTaskToComplete(task);
    setVerificationNote('');
    setShowCompleteModal(true);
  };

  // Submit Manager Completion
  const handleConfirmComplete = async () => {
    if (!taskToComplete) return;

    try {
      const updated = await ownerTaskService.completeTask(taskToComplete.id, {
        verificationNote,
        verifiedBy: user,
      });

      setTasks(prev => prev.map(t => (String(t.id) === String(taskToComplete.id) ? { ...t, ...updated } : t)));
      showToast?.(`Task "${taskToComplete.title}" verified and marked as Completed!`, 'success');
      setShowCompleteModal(false);
      setTaskToComplete(null);

      if (viewingTask && String(viewingTask.id) === String(taskToComplete.id)) {
        setViewingTask(prev => ({ ...prev, ...updated }));
      }
    } catch (err) {
      showToast?.('Failed to complete task.', 'error');
    }
  };

  // Delete Task
  const handleConfirmDelete = async () => {
    if (!taskToDelete) return;

    try {
      await ownerTaskService.deleteTask(taskToDelete.id);
      setTasks(prev => prev.filter(t => String(t.id) !== String(taskToDelete.id)));
      showToast?.('Task deleted successfully.', 'info');
      setShowDeleteModal(false);
      setTaskToDelete(null);

      if (viewingTask && String(viewingTask.id) === String(taskToDelete.id)) {
        setShowDetailsModal(false);
        setViewingTask(null);
      }
    } catch (err) {
      showToast?.('Failed to delete task.', 'error');
    }
  };

  // Helper badge styles
  const getPriorityBadge = (priority) => {
    const found = TASK_PRIORITIES.find(p => p.id === priority) || TASK_PRIORITIES[0];
    return (
      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${found.badgeClass}`}>
        {found.label}
      </span>
    );
  };

  const getCategoryBadge = (category) => {
    const found = TASK_CATEGORIES.find(c => c.id === category) || TASK_CATEGORIES[4];
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1">
        <Tag className="w-2.5 h-2.5 text-[#0284C7]" />
        {found.label}
      </span>
    );
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 inline-flex items-center gap-1.5 shadow-2xs">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Stage 1: Pending
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD] inline-flex items-center gap-1.5 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[#0284C7] animate-pulse" />
            Stage 2: In Progress
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1.5 shadow-2xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Stage 3: Completed
          </span>
        );
      default:
        return null;
    }
  };

  // Unauthorized Manager Screen
  if (!isAuthorizedManager) {
    return (
      <div className="card-white p-8 rounded-3xl border border-rose-200 bg-rose-50/50 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900">Manager Authorization Required</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Access to Hotel Operational Tasks is restricted to authorized Hotel Owners and Managers only.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      
      {/* 1. Header with Title & Action */}
      <div className="bg-[#F0F9FF] border border-[#E0F2FE] p-6 rounded-3xl shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-[#0284C7] text-xs font-bold uppercase tracking-wider shadow-2xs">
            <ClipboardList className="w-3.5 h-3.5 text-[#0284C7]" />
            Hotel Operations & Quality
          </div>
          <h2 className="text-2xl font-black text-[#0F172A] tracking-tight">Task Management</h2>
          <p className="text-xs text-[#64748B] font-medium">
            Create, track, and physically inspect hotel cleaning, room maintenance, and housekeeping tasks.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <button
            type="button"
            onClick={() => fetchTasks(true)}
            disabled={refreshing}
            className="p-3 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-all shadow-xs flex items-center justify-center cursor-pointer shrink-0"
            title="Refresh Tasks"
          >
            <RefreshCw className={`w-4 h-4 text-slate-600 ${refreshing ? 'animate-spin text-[#0284C7]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="flex-1 md:flex-none bg-[#0284C7] hover:bg-[#0369A1] text-white !text-white font-black text-xs py-3 px-5 rounded-full shadow-[0_4px_12px_rgba(2,132,199,0.25)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap leading-none"
          >
            <Plus className="w-4 h-4 stroke-[3] text-white shrink-0" />
            <span className="text-white !text-white font-black">Add Task</span>
          </button>
        </div>
      </div>

      {/* Backend Integration Transparency Notice (Requirement 7) */}
      {!isBackendConnected && (
        <div className="bg-sky-50/70 border border-sky-200/80 px-4 py-3 rounded-2xl flex items-start gap-3 text-xs text-sky-900 shadow-2xs">
          <HelpCircle className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-black text-[#0369A1]">Architecture Status: Backend Integration Ready</span>
            <p className="text-[11px] text-sky-800 font-medium leading-relaxed">
              The frontend is wired to <code className="bg-white/80 px-1 py-0.5 rounded border border-sky-200 font-mono text-[10px]">/api/tasks/</code>. Since the backend tasks model is pending release from the backend developer, active session storage is enabled so you can create, update, start, verify, and test the full 3-stage workflow right now without disruption.
            </p>
          </div>
        </div>
      )}

      {/* 2. Professional Task Summary Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Tasks Card */}
        <div
          onClick={() => setStatusFilter('ALL')}
          className={`card-white p-5 rounded-2xl border transition-all cursor-pointer hover:shadow-md ${
            statusFilter === 'ALL' ? 'border-[#0284C7] ring-2 ring-[#0284C7]/15 bg-sky-50/30' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-xl bg-[#F0F9FF] border border-[#E0F2FE] flex items-center justify-center text-[#0284C7]">
              <ClipboardList className="w-6 h-6" />
            </div>
            <span className="text-2xl font-black text-slate-900">{stats.total}</span>
          </div>
          <div className="mt-3">
            <span className="text-xs font-black text-slate-800 uppercase tracking-wider">All Tasks</span>
            <p className="text-[11px] text-slate-500 font-medium">All logged property tasks</p>
          </div>
        </div>

        {/* Pending Tasks Card */}
        <div
          onClick={() => setStatusFilter('PENDING')}
          className={`card-white p-5 rounded-2xl border transition-all cursor-pointer hover:shadow-md ${
            statusFilter === 'PENDING' ? 'border-amber-500 ring-2 ring-amber-500/15 bg-amber-50/30' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <Clock className="w-6 h-6" />
            </div>
            <span className="text-2xl font-black text-amber-700">{stats.pending}</span>
          </div>
          <div className="mt-3">
            <span className="text-xs font-black text-amber-900 uppercase tracking-wider">Pending</span>
            <p className="text-[11px] text-amber-700/80 font-medium">Awaiting start / action</p>
          </div>
        </div>

        {/* In Progress Tasks Card */}
        <div
          onClick={() => setStatusFilter('IN_PROGRESS')}
          className={`card-white p-5 rounded-2xl border transition-all cursor-pointer hover:shadow-md ${
            statusFilter === 'IN_PROGRESS' ? 'border-[#0284C7] ring-2 ring-[#0284C7]/15 bg-sky-50/30' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-[#0284C7]">
              <Play className="w-6 h-6 fill-current" />
            </div>
            <span className="text-2xl font-black text-[#0284C7]">{stats.inProgress}</span>
          </div>
          <div className="mt-3">
            <span className="text-xs font-black text-sky-900 uppercase tracking-wider">In Progress</span>
            <p className="text-[11px] text-sky-700/80 font-medium">Work actively ongoing</p>
          </div>
        </div>

        {/* Completed Tasks Card */}
        <div
          onClick={() => setStatusFilter('COMPLETED')}
          className={`card-white p-5 rounded-2xl border transition-all cursor-pointer hover:shadow-md ${
            statusFilter === 'COMPLETED' ? 'border-emerald-500 ring-2 ring-emerald-500/15 bg-emerald-50/30' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <span className="text-2xl font-black text-emerald-700">{stats.completed}</span>
          </div>
          <div className="mt-3">
            <span className="text-xs font-black text-emerald-900 uppercase tracking-wider">Completed</span>
            <p className="text-[11px] text-emerald-700/80 font-medium">Inspected & Manager-verified</p>
          </div>
        </div>

      </div>

      {/* 3. Interactive Filter & Search Controls */}
      <div className="card-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-4">
        
        {/* Status Tab Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {TASK_STATUSES.map(status => {
            const isActive = statusFilter === status.id;
            let count = 0;
            if (status.id === 'ALL') count = stats.total;
            else if (status.id === 'PENDING') count = stats.pending;
            else if (status.id === 'IN_PROGRESS') count = stats.inProgress;
            else if (status.id === 'COMPLETED') count = stats.completed;

            return (
              <button
                key={status.id}
                type="button"
                onClick={() => setStatusFilter(status.id)}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <span>{status.label}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  isActive ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
          
          {/* Search Bar */}
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, room number, or notes..."
              className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7] bg-slate-50/50"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-slate-50/50 focus:outline-none focus:border-[#0284C7]"
            >
              <option value="ALL">All Categories</option>
              {TASK_CATEGORIES.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.label}</option>
              ))}
            </select>
          </div>

          {/* Priority Filter */}
          <div>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-slate-50/50 focus:outline-none focus:border-[#0284C7]"
            >
              <option value="ALL">All Priorities</option>
              {TASK_PRIORITIES.map(pri => (
                <option key={pri.id} value={pri.id}>{pri.label}</option>
              ))}
            </select>
          </div>

          {/* Sorting */}
          <div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-slate-50/50 focus:outline-none focus:border-[#0284C7]"
            >
              <option value="NEWEST">Newest First</option>
              <option value="OLDEST">Oldest First</option>
              <option value="DUE_SOONEST">Due Date (Soonest)</option>
              <option value="DUE_LATEST">Due Date (Latest)</option>
            </select>
          </div>

        </div>

      </div>

      {/* 4. Task List / Cards Container */}
      <div className="space-y-4">
        {loading ? (
          <div className="card-white p-12 rounded-3xl border border-slate-200 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-[#0284C7] animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500">Loading hotel operational tasks...</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          /* Empty State */
          <div className="card-white p-12 rounded-3xl border border-slate-200 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#F0F9FF] border border-[#E0F2FE] flex items-center justify-center mx-auto text-[#0284C7]">
              <ListTodo className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-slate-900">No Tasks Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto font-medium">
                {searchQuery || statusFilter !== 'ALL' || categoryFilter !== 'ALL' || priorityFilter !== 'ALL'
                  ? 'No tasks match your selected filter criteria. Try resetting your search or filter pills.'
                  : 'No tasks have been scheduled yet. Create your first operational task to keep property housekeeping and maintenance organized.'}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="btn-sky py-2.5 px-5 text-xs font-black uppercase tracking-wider rounded-xl inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>Create New Task</span>
              </button>
            </div>
          </div>
        ) : (
          /* Task Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredTasks.map(task => {
              const isPending = task.status === 'PENDING';
              const isInProgress = task.status === 'IN_PROGRESS';
              const isCompleted = task.status === 'COMPLETED';

              return (
                <div
                  key={task.id}
                  className="card-white p-5 rounded-2xl border border-slate-200 hover:border-[#0284C7]/50 hover:shadow-md transition-all flex flex-col justify-between space-y-4 group"
                >
                  {/* Top Badges & Priority */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      {getStatusBadge(task.status)}
                      {getPriorityBadge(task.priority)}
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h4 className="text-base font-black text-slate-900 group-hover:text-[#0284C7] transition-colors line-clamp-1">
                        {task.title}
                      </h4>
                      <p className="text-xs text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                        {task.description}
                      </p>
                    </div>

                    {/* Metadata Pill Tags */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {getCategoryBadge(task.category)}

                      {task.room_number && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1">
                          <DoorClosed className="w-2.5 h-2.5 text-[#0284C7]" />
                          Room {task.room_number}
                        </span>
                      )}

                      {task.due_date && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1">
                          <Calendar className="w-2.5 h-2.5 text-slate-500" />
                          Due: {task.due_date}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Workflow Stage Timeline Bar */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      <span className={isPending ? 'text-amber-700 font-black' : ''}>1. Pending</span>
                      <span className={isInProgress ? 'text-[#0284C7] font-black' : ''}>2. In Progress</span>
                      <span className={isCompleted ? 'text-emerald-700 font-black' : ''}>3. Verified</span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden flex">
                      <div className={`h-full ${isPending || isInProgress || isCompleted ? 'bg-amber-500 w-1/3' : 'bg-transparent'}`} />
                      <div className={`h-full ${isInProgress || isCompleted ? 'bg-[#0284C7] w-1/3' : 'bg-transparent'}`} />
                      <div className={`h-full ${isCompleted ? 'bg-emerald-500 w-1/3' : 'bg-transparent'}`} />
                    </div>
                  </div>

                  {/* Bottom Action Buttons */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1">
                      {/* View Details */}
                      <button
                        type="button"
                        onClick={() => {
                          setViewingTask(task);
                          setShowDetailsModal(true);
                        }}
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {/* Edit (Available if not completed) */}
                      {!isCompleted && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(task)}
                          className="p-2 rounded-lg text-slate-500 hover:text-[#0284C7] hover:bg-sky-50 transition-colors cursor-pointer"
                          title="Edit Task"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      )}

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={() => {
                          setTaskToDelete(task);
                          setShowDeleteModal(true);
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Task"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Stage Transition Buttons */}
                    <div>
                      {isPending && (
                        <button
                          type="button"
                          onClick={() => handleStartTask(task)}
                          className="bg-[#0284C7] hover:bg-[#0369A1] text-white !text-white text-xs font-black py-2 px-3.5 rounded-xl shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer leading-none"
                        >
                          <Play className="w-3.5 h-3.5 fill-current text-white shrink-0" />
                          <span className="text-white !text-white">Start Task</span>
                        </button>
                      )}

                      {isInProgress && (
                        <button
                          type="button"
                          onClick={() => handleOpenCompleteModal(task)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white !text-white text-xs font-black py-2 px-3.5 rounded-xl shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer leading-none"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3] text-white shrink-0" />
                          <span className="text-white !text-white">Mark as Completed</span>
                        </button>
                      )}

                      {isCompleted && (
                        <span className="text-[11px] font-black text-emerald-700 inline-flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                          Verified
                        </span>
                      )}
                    </div>
                  </div>

                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* 5. ADD / EDIT TASK MODAL (No Staff Assignment UI)        */}
      {/* ======================================================== */}
      {showAddEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl p-6 space-y-5 animate-scale-up">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#F0F9FF] border border-[#E0F2FE] flex items-center justify-center text-[#0284C7]">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {editingTask ? 'Edit Task Details' : 'Create New Operational Task'}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {editingTask ? 'Update task attributes and notes' : 'Enter task scope and scheduling'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddEditModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Offline Staff Notice */}
            <div className="bg-slate-50 border border-slate-200 p-3 rounded-2xl flex items-start gap-2.5 text-xs text-slate-600">
              <ShieldCheck className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed">
                <strong>Manager Workflow Note:</strong> Staff allocation is managed directly by you offline. Staff will perform the physical work and notify you directly for inspection.
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleFormSubmit} className="space-y-4">
              
              {/* Task Title */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                  Task Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Deep clean bathroom & change bed linen"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 ${
                    formErrors.title ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200 focus:border-[#0284C7]'
                  }`}
                />
                {formErrors.title && (
                  <p className="text-[11px] font-bold text-rose-600 mt-1">{formErrors.title}</p>
                )}
              </div>

              {/* Hotel Property & Room Number Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {hotels.length > 0 && (
                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                      Hotel Property <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.hotel_id}
                      onChange={(e) => setFormData({ ...formData, hotel_id: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-[#0284C7] bg-white"
                    >
                      {hotels.map(h => (
                        <option key={h.id} value={h.id}>{h.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                    Room Number <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={formData.room_number}
                    onChange={(e) => setFormData({ ...formData, room_number: e.target.value })}
                    placeholder="e.g. 101, Suite 3, Pool"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
              </div>

              {/* Category & Priority Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                    Task Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-[#0284C7] bg-white"
                  >
                    {TASK_CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                    Priority <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-[#0284C7] bg-white"
                  >
                    {TASK_PRIORITIES.map(pri => (
                      <option key={pri.id} value={pri.id}>{pri.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Due Date */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                  Due Date <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="date"
                  value={formData.due_date}
                  onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-[#0284C7] bg-white"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                  Task Description <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detail the work required (e.g. check air conditioner cooling, vacuum carpets, inspect toiletries)..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 ${
                    formErrors.description ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200 focus:border-[#0284C7]'
                  }`}
                />
                {formErrors.description && (
                  <p className="text-[11px] font-bold text-rose-600 mt-1">{formErrors.description}</p>
                )}
              </div>

              {/* Additional Notes */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                  Additional Notes <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={formData.additional_notes}
                  onChange={(e) => setFormData({ ...formData, additional_notes: e.target.value })}
                  placeholder="Special instructions, gate pass, guest arrival time, or materials needed..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddEditModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingForm}
                  className="btn-sky px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer shadow-sm flex items-center gap-1.5"
                >
                  {submittingForm ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingTask ? 'Save Changes' : 'Create Task'}</span>
                  )}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. MANAGER VERIFICATION MODAL (Stage 3 Complete)        */}
      {/* ======================================================== */}
      {showCompleteModal && taskToComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-5 animate-scale-up">
            
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">Manager Physical Verification</h3>
                <p className="text-xs text-slate-500 font-medium">Verify staff completion and sign off</p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Task:</span>
                <span className="font-black text-slate-900">{taskToComplete.title}</span>
              </div>
              {taskToComplete.room_number && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold uppercase text-[10px]">Room:</span>
                  <span className="font-bold text-slate-800">Room {taskToComplete.room_number}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Inspector:</span>
                <span className="font-bold text-[#0284C7]">{user?.first_name ? `${user.first_name} ${user.last_name || ''}` : 'Hotel Manager'}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-800 mb-1">
                Inspection & Verification Note <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <textarea
                rows={3}
                value={verificationNote}
                onChange={(e) => setVerificationNote(e.target.value)}
                placeholder="e.g. Inspected room 204: linen replaced, bathroom spotless, AC cooling verified."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCompleteModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmComplete}
                className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Sign Off & Complete</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 7. TASK DETAILS MODAL                                    */}
      {/* ======================================================== */}
      {showDetailsModal && viewingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl p-6 space-y-5 animate-scale-up">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {getStatusBadge(viewingTask.status)}
                  {getPriorityBadge(viewingTask.priority)}
                </div>
                <h3 className="text-lg font-black text-slate-900 mt-2">{viewingTask.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scope / Description */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Task Scope</span>
              <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-2xl border border-slate-200 leading-relaxed font-medium">
                {viewingTask.description}
              </p>
            </div>

            {/* Attributes Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Category</span>
                <span className="font-bold text-slate-900 mt-0.5 block">{viewingTask.category}</span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Room Number</span>
                <span className="font-bold text-slate-900 mt-0.5 block">{viewingTask.room_number || 'General Area'}</span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Due Date</span>
                <span className="font-bold text-slate-900 mt-0.5 block">{viewingTask.due_date || 'Not set'}</span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Property</span>
                <span className="font-bold text-slate-900 mt-0.5 block truncate">{viewingTask.hotel_name || 'Hotel'}</span>
              </div>
            </div>

            {/* Additional Notes */}
            {viewingTask.additional_notes && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Additional Instructions</span>
                <p className="text-xs text-slate-600 bg-amber-50/50 p-3 rounded-2xl border border-amber-200/60 leading-relaxed font-medium">
                  {viewingTask.additional_notes}
                </p>
              </div>
            )}

            {/* Verification Stamp (If Completed) */}
            {viewingTask.status === 'COMPLETED' && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl space-y-1.5 text-xs text-emerald-950">
                <div className="flex items-center gap-1.5 font-black text-emerald-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Manager Inspection Signed Off</span>
                </div>
                <p className="text-[11px] text-emerald-800/90 leading-relaxed">
                  {viewingTask.verification_note || 'Inspected and verified.'}
                </p>
                {viewingTask.completed_at && (
                  <p className="text-[10px] text-emerald-700 font-bold pt-1">
                    Completed on: {new Date(viewingTask.completed_at).toLocaleString()}
                  </p>
                )}
              </div>
            )}

            {/* Stage Actions */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>

              <div className="flex items-center gap-2">
                {viewingTask.status === 'PENDING' && (
                  <button
                    type="button"
                    onClick={() => handleStartTask(viewingTask)}
                    className="btn-sky px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start Task</span>
                  </button>
                )}

                {viewingTask.status === 'IN_PROGRESS' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetailsModal(false);
                      handleOpenCompleteModal(viewingTask);
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer flex items-center gap-1.5 shadow-md"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Mark as Completed</span>
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 8. DELETE CONFIRMATION DIALOG                            */}
      {/* ======================================================== */}
      {showDeleteModal && taskToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full border border-slate-200 shadow-2xl p-6 text-center space-y-4 animate-scale-up">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-900">Delete Operational Task?</h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Are you sure you want to delete <strong className="text-slate-800">"{taskToDelete.title}"</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-rose-600 hover:bg-rose-700 text-white shadow-md cursor-pointer"
              >
                Delete Task
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default OwnerTaskManagement;
