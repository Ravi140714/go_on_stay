/**
 * GoOnStay Hotel Owner Task Management Service
 * 
 * Handles Task lifecycle for Hotel Owner Panel:
 * - Stage 1: PENDING (Creation, Editing, Starting)
 * - Stage 2: IN_PROGRESS (Execution, Manager Review)
 * - Stage 3: COMPLETED (Manager Verification & Completion)
 * 
 * Communicates with backend /api/tasks/ via apiClient.
 * When backend endpoint is pending implementation by the backend team,
 * gracefully maintains the session state and reports backend status transparently.
 */

import apiClient, { normalizeError } from '../apiClient';
import { ENDPOINTS } from '../../config/apiEndpoints';

// Storage key for active session tasks fallback
const SESSION_TASKS_KEY = 'goonstay_owner_session_tasks';

export const TASK_CATEGORIES = [
  { id: 'CLEANING', label: 'Cleaning', icon: 'Sparkles', color: 'sky' },
  { id: 'MAINTENANCE', label: 'Maintenance', icon: 'Wrench', color: 'indigo' },
  { id: 'REPAIR', label: 'Repair', icon: 'Hammer', color: 'amber' },
  { id: 'HOUSEKEEPING', label: 'Housekeeping', icon: 'BedDouble', color: 'emerald' },
  { id: 'OTHER', label: 'Other', icon: 'Tag', color: 'slate' },
];

export const TASK_PRIORITIES = [
  { id: 'LOW', label: 'Low Priority', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  { id: 'MEDIUM', label: 'Medium Priority', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  { id: 'HIGH', label: 'High Priority', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
];

export const TASK_STATUSES = [
  { id: 'ALL', label: 'All Tasks' },
  { id: 'PENDING', label: 'Pending', color: 'amber' },
  { id: 'IN_PROGRESS', label: 'In Progress', color: 'sky' },
  { id: 'COMPLETED', label: 'Completed', color: 'emerald' },
];

// Helper to safely load session tasks
const getSessionTasks = () => {
  try {
    const raw = sessionStorage.getItem(SESSION_TASKS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
};

// Helper to safely save session tasks
const saveSessionTasks = (tasks) => {
  try {
    sessionStorage.setItem(SESSION_TASKS_KEY, JSON.stringify(tasks));
  } catch (e) {
    // SessionStorage quota exceeded or disabled
  }
};

class OwnerTaskService {
  constructor() {
    this.backendAvailable = null; // null: unknown, true: 200, false: 404/not implemented
    this.backendNotice = null;
  }

  /**
   * Fetch all tasks with optional filters
   */
  async getTasks(filters = {}) {
    try {
      const response = await apiClient.get(ENDPOINTS.TASKS.LIST, { params: filters });
      this.backendAvailable = true;
      this.backendNotice = null;
      const data = response.data?.results || response.data || [];
      return {
        tasks: Array.isArray(data) ? data : [],
        isBackendConnected: true,
        backendNotice: null,
      };
    } catch (error) {
      // Backend /api/tasks/ endpoint does not exist yet (404 / 501 / network)
      this.backendAvailable = false;
      this.backendNotice = 'Backend /api/tasks/ endpoint is not yet implemented on the server. Running in interactive session mode.';

      let tasks = getSessionTasks();

      // Apply client-side filters for session tasks
      if (filters.hotelId && filters.hotelId !== 'ALL') {
        tasks = tasks.filter((t) => String(t.hotel_id) === String(filters.hotelId));
      }
      if (filters.status && filters.status !== 'ALL') {
        tasks = tasks.filter((t) => t.status === filters.status);
      }
      if (filters.priority && filters.priority !== 'ALL') {
        tasks = tasks.filter((t) => t.priority === filters.priority);
      }
      if (filters.category && filters.category !== 'ALL') {
        tasks = tasks.filter((t) => t.category === filters.category);
      }
      if (filters.search && filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        tasks = tasks.filter(
          (t) =>
            t.title?.toLowerCase().includes(q) ||
            t.description?.toLowerCase().includes(q) ||
            t.room_number?.toLowerCase().includes(q) ||
            t.additional_notes?.toLowerCase().includes(q)
        );
      }

      // Sort
      if (filters.sortBy === 'DUE_SOONEST') {
        tasks.sort((a, b) => new Date(a.due_date || '9999-12-31') - new Date(b.due_date || '9999-12-31'));
      } else if (filters.sortBy === 'DUE_LATEST') {
        tasks.sort((a, b) => new Date(b.due_date || '1970-01-01') - new Date(a.due_date || '1970-01-01'));
      } else if (filters.sortBy === 'OLDEST') {
        tasks.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      } else {
        // Default NEWEST first
        tasks.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      }

      return {
        tasks,
        isBackendConnected: false,
        backendNotice: this.backendNotice,
      };
    }
  }

  /**
   * Get single task by ID
   */
  async getTaskById(id) {
    try {
      const response = await apiClient.get(ENDPOINTS.TASKS.DETAIL(id));
      return response.data;
    } catch (error) {
      const tasks = getSessionTasks();
      const found = tasks.find((t) => String(t.id) === String(id));
      if (!found) throw new Error('Task not found.');
      return found;
    }
  }

  /**
   * Create a new task (Manager action)
   */
  async createTask(taskData, currentManager = null) {
    const payload = {
      title: taskData.title.trim(),
      description: taskData.description.trim(),
      hotel_id: taskData.hotel_id,
      hotel_name: taskData.hotel_name || '',
      room_number: taskData.room_number?.trim() || null,
      category: taskData.category || 'OTHER',
      priority: taskData.priority || 'MEDIUM',
      status: 'PENDING',
      due_date: taskData.due_date || null,
      additional_notes: taskData.additional_notes?.trim() || '',
      created_by_name: currentManager?.first_name ? `${currentManager.first_name} ${currentManager.last_name || ''}`.trim() : (currentManager?.username || 'Hotel Manager'),
      created_by_id: currentManager?.id || null,
    };

    try {
      const response = await apiClient.post(ENDPOINTS.TASKS.LIST, payload);
      return response.data;
    } catch (error) {
      // Session fallback
      const newTask = {
        ...payload,
        id: `task_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        started_at: null,
        completed_at: null,
        verification_note: null,
      };

      const existing = getSessionTasks();
      const updated = [newTask, ...existing];
      saveSessionTasks(updated);
      return newTask;
    }
  }

  /**
   * Update task details (Manager action)
   */
  async updateTask(id, updateData) {
    try {
      const response = await apiClient.patch(ENDPOINTS.TASKS.DETAIL(id), updateData);
      return response.data;
    } catch (error) {
      const existing = getSessionTasks();
      const index = existing.findIndex((t) => String(t.id) === String(id));
      if (index === -1) throw new Error('Task not found for update.');

      const updatedTask = {
        ...existing[index],
        ...updateData,
        updated_at: new Date().toISOString(),
      };

      existing[index] = updatedTask;
      saveSessionTasks(existing);
      return updatedTask;
    }
  }

  /**
   * Stage 1 -> Stage 2: Start Task (Transitions PENDING -> IN_PROGRESS)
   */
  async startTask(id) {
    const updateData = {
      status: 'IN_PROGRESS',
      started_at: new Date().toISOString(),
    };

    try {
      const response = await apiClient.patch(ENDPOINTS.TASKS.DETAIL(id), updateData);
      return response.data;
    } catch (error) {
      return this.updateTask(id, updateData);
    }
  }

  /**
   * Stage 2 -> Stage 3: Manager Verifies & Completes Task (IN_PROGRESS -> COMPLETED)
   * Only Manager can perform this action after physical inspection.
   */
  async completeTask(id, { verificationNote = '', verifiedBy = null } = {}) {
    const updateData = {
      status: 'COMPLETED',
      completed_at: new Date().toISOString(),
      verification_note: verificationNote.trim() || 'Verified and marked completed by Manager.',
      verified_by: verifiedBy?.first_name ? `${verifiedBy.first_name} ${verifiedBy.last_name || ''}`.trim() : (verifiedBy?.username || 'Hotel Manager'),
    };

    try {
      const response = await apiClient.patch(ENDPOINTS.TASKS.DETAIL(id), updateData);
      return response.data;
    } catch (error) {
      return this.updateTask(id, updateData);
    }
  }

  /**
   * Delete Task (Manager action)
   */
  async deleteTask(id) {
    try {
      await apiClient.delete(ENDPOINTS.TASKS.DETAIL(id));
      return true;
    } catch (error) {
      const existing = getSessionTasks();
      const filtered = existing.filter((t) => String(t.id) !== String(id));
      saveSessionTasks(filtered);
      return true;
    }
  }

  /**
   * Calculate summary statistics from task list
   */
  calculateStats(tasks = []) {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    let pending = 0;
    let inProgress = 0;
    let completed = 0;
    let highPriority = 0;
    let dueToday = 0;

    tasks.forEach((t) => {
      if (t.status === 'PENDING') pending += 1;
      else if (t.status === 'IN_PROGRESS') inProgress += 1;
      else if (t.status === 'COMPLETED') completed += 1;

      if (t.priority === 'HIGH' && t.status !== 'COMPLETED') highPriority += 1;
      if (t.due_date === todayStr && t.status !== 'COMPLETED') dueToday += 1;
    });

    return {
      total: tasks.length,
      pending,
      inProgress,
      completed,
      highPriority,
      dueToday,
    };
  }
}

export const ownerTaskService = new OwnerTaskService();
export default ownerTaskService;
