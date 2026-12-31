import apiClient from '../apiClient';
import { ENDPOINTS } from '../../config/apiEndpoints';

function taskDataFrom(response) {
  if (response.data?.success === false) throw new Error(response.data.message || 'Task request failed.');
  return response.data?.data ?? response.data;
}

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

class OwnerTaskService {
  async getTasks(filters = {}) {
    const response = await apiClient.get(ENDPOINTS.TASKS.LIST, { params: filters });
    const result = taskDataFrom(response);
    const data = result?.results || result;
    if (!Array.isArray(data)) throw new Error('Invalid task list');
    return {
      tasks: data,
    };
  }

  /**
   * Get single task by ID
   */
  async getTaskById(id) {
    const response = await apiClient.get(ENDPOINTS.TASKS.DETAIL(id));
    return taskDataFrom(response);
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

    const response = await apiClient.post(ENDPOINTS.TASKS.LIST, payload);
    return taskDataFrom(response);
  }

  /**
   * Update task details (Manager action)
   */
  async updateTask(id, updateData) {
    const response = await apiClient.patch(ENDPOINTS.TASKS.DETAIL(id), updateData);
    return taskDataFrom(response);
  }

  /**
   * Stage 1 -> Stage 2: Start Task (Transitions PENDING -> IN_PROGRESS)
   */
  async startTask(id) {
    const updateData = {
      status: 'IN_PROGRESS',
      started_at: new Date().toISOString(),
    };

    return this.updateTask(id, updateData);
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

    return this.updateTask(id, updateData);
  }

  /**
   * Delete Task (Manager action)
   */
  async deleteTask(id) {
    taskDataFrom(await apiClient.delete(ENDPOINTS.TASKS.DETAIL(id)));
    return true;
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
