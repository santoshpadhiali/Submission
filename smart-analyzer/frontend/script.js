// Advanced Task Analyzer Frontend
class TaskAnalyzer {
    constructor() {
        this.API_BASE = 'http://localhost:8000/api';
        this.tasks = [];
        this.taskIdCounter = 1;
        this.currentView = 'list';
        this.currentTheme = localStorage.getItem('theme') || 'light';
        this.currentMonth = new Date();
        this.filters = {
            search: '',
            category: 'all',
            highPriority: false,
            dueToday: false,
            showCompleted: false
        };
        this.sortBy = 'priority';
        this.chart = null;
        
        this.init();
    }

    init() {
        this.loadTasks();
        this.setupEventListeners();
        this.setupTheme();
        this.setupKeyboardShortcuts();
        this.renderAll();
        this.updateStats();
        this.initChart();
    }

    // Event Listeners Setup
    setupEventListeners() {
        // Theme toggle
        document.getElementById('themeToggle').addEventListener('click', () => this.toggleTheme());

        // View toggles
        document.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchView(e.target.dataset.view));
        });

        // Search
        document.getElementById('searchTasks').addEventListener('input', (e) => {
            this.filters.search = e.target.value;
            this.renderTasks();
        });

        // Filters
        document.getElementById('filterHighPriority').addEventListener('change', (e) => {
            this.filters.highPriority = e.target.checked;
            this.renderTasks();
        });

        document.getElementById('filterDueToday').addEventListener('change', (e) => {
            this.filters.dueToday = e.target.checked;
            this.renderTasks();
        });

        document.getElementById('filterCompleted').addEventListener('change', (e) => {
            this.filters.showCompleted = e.target.checked;
            this.renderTasks();
        });

        // Sort
        document.getElementById('sortBy').addEventListener('change', (e) => {
            this.sortBy = e.target.value;
            this.renderTasks();
        });

        // Category filter
        document.addEventListener('click', (e) => {
            if (e.target.closest('.category-item')) {
                const category = e.target.closest('.category-item').dataset.category;
                this.filters.category = category;
                this.updateCategorySelection(category);
                this.renderTasks();
            }
        });

        // Modal controls
        document.getElementById('addTaskBtn').addEventListener('click', () => this.openModal('addTaskModal'));
        document.getElementById('bulkImportBtn').addEventListener('click', () => this.openModal('bulkImportModal'));

        // Form submissions
        document.getElementById('taskForm').addEventListener('submit', (e) => this.addTask(e));
        document.getElementById('loadBulk').addEventListener('click', () => this.loadBulkTasks());

        // Action buttons
        document.getElementById('analyzeBtn').addEventListener('click', () => this.analyzeTasks());
        document.getElementById('getSuggestions').addEventListener('click', () => this.getSuggestions());
        document.getElementById('exportBtn').addEventListener('click', () => this.exportData());

        // Modal close buttons
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', (e) => this.closeModal(e.target.dataset.modal));
        });

        document.querySelectorAll('.close-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const card = e.target.closest('.dashboard-card');
                card.style.display = 'none';
            });
        });

        // Import tabs
        document.querySelectorAll('.import-tab').forEach(tab => {
            tab.addEventListener('click', (e) => this.switchImportTab(e.target.dataset.tab));
        });

        // Importance slider
        document.getElementById('importance').addEventListener('input', (e) => {
            document.getElementById('importanceValue').textContent = e.target.value;
        });

        // Calendar navigation
        document.getElementById('prevMonth').addEventListener('click', () => this.navigateMonth(-1));
        document.getElementById('nextMonth').addEventListener('click', () => this.navigateMonth(1));

        // File drop zone
        const dropZone = document.getElementById('fileDropZone');
        dropZone.addEventListener('click', () => document.getElementById('csvFile').click());
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
            this.handleFileUpload(e.dataTransfer.files[0]);
        });

        // Close modals on outside click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.closeModal(modal.id);
                }
            });
        });
    }

    // Theme Management
    setupTheme() {
        document.documentElement.setAttribute('data-theme', this.currentTheme);
        const themeIcon = document.querySelector('#themeToggle i');
        themeIcon.className = this.currentTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }

    toggleTheme() {
        this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        localStorage.setItem('theme', this.currentTheme);
        this.setupTheme();
        this.showNotification('Theme changed', `Switched to ${this.currentTheme} mode`, 'info');
    }

    // Keyboard Shortcuts
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                switch (e.key) {
                    case 'n':
                        e.preventDefault();
                        this.openModal('addTaskModal');
                        break;
                    case 'f':
                        e.preventDefault();
                        document.getElementById('searchTasks').focus();
                        break;
                    case 'e':
                        e.preventDefault();
                        this.exportData();
                        break;
                    case 't':
                        e.preventDefault();
                        this.toggleTheme();
                        break;
                }
            }
            
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });
    }

    // Task Management
    addTask(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const task = {
            id: `task${this.taskIdCounter++}`,
            title: formData.get('title') || document.getElementById('title').value,
            category: formData.get('category') || document.getElementById('category').value,
            due_date: formData.get('due_date') || document.getElementById('due_date').value,
            estimated_hours: parseFloat(formData.get('estimated_hours') || document.getElementById('estimated_hours').value),
            importance: parseInt(formData.get('importance') || document.getElementById('importance').value),
            status: formData.get('status') || document.getElementById('status').value,
            description: formData.get('description') || document.getElementById('description').value,
            dependencies: (formData.get('dependencies') || document.getElementById('dependencies').value)
                .split(',').map(d => d.trim()).filter(d => d),
            tags: (formData.get('tags') || document.getElementById('tags').value)
                .split(',').map(t => t.trim()).filter(t => t),
            created_at: new Date().toISOString(),
            completed_at: null,
            score: 0
        };

        this.tasks.push(task);
        this.saveTasks();
        this.renderAll();
        this.updateStats();
        this.closeModal('addTaskModal');
        document.getElementById('taskForm').reset();
        document.getElementById('importanceValue').textContent = '5';
        
        this.showNotification('Task Added', `"${task.title}" has been added successfully`, 'success');
    }

    deleteTask(taskId) {
        if (confirm('Are you sure you want to delete this task?')) {
            this.tasks = this.tasks.filter(task => task.id !== taskId);
            this.saveTasks();
            this.renderAll();
            this.updateStats();
            this.showNotification('Task Deleted', 'Task has been removed', 'info');
        }
    }

    toggleTaskStatus(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (task) {
            const statusOrder = ['todo', 'in-progress', 'completed'];
            const currentIndex = statusOrder.indexOf(task.status);
            task.status = statusOrder[(currentIndex + 1) % statusOrder.length];
            
            if (task.status === 'completed') {
                task.completed_at = new Date().toISOString();
            } else {
                task.completed_at = null;
            }
            
            this.saveTasks();
            this.renderAll();
            this.updateStats();
            this.showNotification('Status Updated', `Task marked as ${task.status.replace('-', ' ')}`, 'success');
        }
    }

    editTask(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (task) {
            // Populate form with task data
            document.getElementById('title').value = task.title;
            document.getElementById('category').value = task.category;
            document.getElementById('due_date').value = task.due_date;
            document.getElementById('estimated_hours').value = task.estimated_hours;
            document.getElementById('importance').value = task.importance;
            document.getElementById('importanceValue').textContent = task.importance;
            document.getElementById('status').value = task.status;
            document.getElementById('description').value = task.description || '';
            document.getElementById('dependencies').value = task.dependencies.join(', ');
            document.getElementById('tags').value = task.tags.join(', ');
            
            // Remove the task temporarily
            this.tasks = this.tasks.filter(t => t.id !== taskId);
            
            this.openModal('addTaskModal');
        }
    }

    // Bulk Operations
    loadBulkTasks() {
        const activeTab = document.querySelector('.import-tab.active').dataset.tab;
        
        if (activeTab === 'json') {
            this.loadJSONTasks();
        } else {
            this.loadCSVTasks();
        }
    }

    loadJSONTasks() {
        try {
            const bulkInput = document.getElementById('bulkInput').value;
            const bulkTasks = JSON.parse(bulkInput);
            
            const processedTasks = bulkTasks.map(task => ({
                id: task.id || `task${this.taskIdCounter++}`,
                title: task.title || 'Untitled Task',
                category: task.category || 'work',
                due_date: task.due_date || new Date().toISOString().split('T')[0],
                estimated_hours: parseFloat(task.estimated_hours) || 1,
                importance: parseInt(task.importance) || 5,
                status: task.status || 'todo',
                description: task.description || '',
                dependencies: Array.isArray(task.dependencies) ? task.dependencies : [],
                tags: Array.isArray(task.tags) ? task.tags : [],
                created_at: task.created_at || new Date().toISOString(),
                completed_at: task.completed_at || null,
                score: task.score || 0
            }));
            
            this.tasks.push(...processedTasks);
            this.saveTasks();
            this.renderAll();
            this.updateStats();
            this.closeModal('bulkImportModal');
            document.getElementById('bulkInput').value = '';
            
            this.showNotification('Import Successful', `${processedTasks.length} tasks imported`, 'success');
        } catch (e) {
            this.showNotification('Import Failed', 'Invalid JSON format', 'error');
        }
    }

    loadCSVTasks() {
        const fileInput = document.getElementById('csvFile');
        if (fileInput.files.length > 0) {
            this.handleFileUpload(fileInput.files[0]);
        } else {
            this.showNotification('No File Selected', 'Please select a CSV file', 'warning');
        }
    }

    handleFileUpload(file) {
        if (!file || !file.name.endsWith('.csv')) {
            this.showNotification('Invalid File', 'Please select a CSV file', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const csv = e.target.result;
                const lines = csv.split('\n');
                const headers = lines[0].split(',').map(h => h.trim());
                
                const tasks = lines.slice(1).filter(line => line.trim()).map(line => {
                    const values = line.split(',').map(v => v.trim());
                    const task = { id: `task${this.taskIdCounter++}` };
                    
                    headers.forEach((header, index) => {
                        const value = values[index] || '';
                        switch (header.toLowerCase()) {
                            case 'title':
                                task.title = value || 'Untitled Task';
                                break;
                            case 'category':
                                task.category = value || 'work';
                                break;
                            case 'due_date':
                                task.due_date = value || new Date().toISOString().split('T')[0];
                                break;
                            case 'estimated_hours':
                                task.estimated_hours = parseFloat(value) || 1;
                                break;
                            case 'importance':
                                task.importance = parseInt(value) || 5;
                                break;
                            case 'status':
                                task.status = value || 'todo';
                                break;
                            case 'description':
                                task.description = value;
                                break;
                            case 'tags':
                                task.tags = value ? value.split(';').map(t => t.trim()) : [];
                                break;
                        }
                    });
                    
                    // Set defaults for missing fields
                    task.dependencies = task.dependencies || [];
                    task.created_at = task.created_at || new Date().toISOString();
                    task.completed_at = task.completed_at || null;
                    task.score = task.score || 0;
                    
                    return task;
                });
                
                this.tasks.push(...tasks);
                this.saveTasks();
                this.renderAll();
                this.updateStats();
                this.closeModal('bulkImportModal');
                
                this.showNotification('CSV Import Successful', `${tasks.length} tasks imported`, 'success');
            } catch (error) {
                this.showNotification('CSV Import Failed', 'Error parsing CSV file', 'error');
            }
        };
        reader.readAsText(file);
    }

    exportData() {
        const dataStr = JSON.stringify(this.tasks, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `tasks-export-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        this.showNotification('Export Complete', 'Tasks exported successfully', 'success');
    }

    // API Integration
    async analyzeTasks() {
        if (this.tasks.length === 0) {
            this.showNotification('No Tasks', 'Add some tasks to analyze', 'warning');
            return;
        }

        const strategy = document.getElementById('strategy').value;
        this.showLoading(true);

        try {
            const response = await fetch(`${this.API_BASE}/tasks/analyze/?strategy=${strategy}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ tasks: this.tasks })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Analysis failed');
            }

            const data = await response.json();
            this.displayResults(data.tasks);
            this.showNotification('Analysis Complete', 'Tasks have been analyzed and scored', 'success');
        } catch (error) {
            this.showNotification('Analysis Failed', error.message, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async getSuggestions() {
        const strategy = document.getElementById('strategy').value;
        this.showLoading(true);

        try {
            const response = await fetch(`${this.API_BASE}/tasks/suggest/?strategy=${strategy}`);
            const data = await response.json();

            this.displaySuggestions(data.suggestions);
            this.showNotification('Suggestions Ready', 'AI suggestions generated', 'success');
        } catch (error) {
            this.showNotification('Suggestions Failed', 'Could not fetch suggestions', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    // Rendering Methods
    renderAll() {
        this.renderTasks();
        this.renderKanban();
        this.renderCalendar();
        this.renderCategories();
    }

    renderTasks() {
        const filteredTasks = this.getFilteredTasks();
        const sortedTasks = this.sortTasks(filteredTasks);
        const taskList = document.getElementById('taskList');
        
        taskList.innerHTML = '';
        
        if (sortedTasks.length === 0) {
            taskList.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-tasks"></i>
                    <h3>No tasks found</h3>
                    <p>Add some tasks or adjust your filters</p>
                </div>
            `;
            return;
        }

        sortedTasks.forEach(task => {
            const taskElement = this.createTaskElement(task);
            taskList.appendChild(taskElement);
        });
    }

    createTaskElement(task) {
        const taskDiv = document.createElement('div');
        taskDiv.className = `task-item ${this.getPriorityClass(task.score)} fade-in`;
        taskDiv.dataset.taskId = task.id;

        const dueDate = new Date(task.due_date);
        const isOverdue = dueDate < new Date() && task.status !== 'completed';
        const dueDateClass = isOverdue ? 'overdue' : '';

        taskDiv.innerHTML = `
            <div class="task-header">
                <div>
                    <div class="task-title">${task.title}</div>
                    <div class="task-meta">
                        <span><i class="fas fa-calendar"></i> ${this.formatDate(task.due_date)}</span>
                        <span><i class="fas fa-clock"></i> ${task.estimated_hours}h</span>
                        <span><i class="fas fa-star"></i> ${task.importance}/10</span>
                        <span><i class="fas fa-tag"></i> ${task.category}</span>
                    </div>
                </div>
                <div class="task-score">${task.score.toFixed(1)}</div>
            </div>
            ${task.description ? `<div class="task-description">${task.description}</div>` : ''}
            ${task.tags.length > 0 ? `
                <div class="task-tags">
                    ${task.tags.map(tag => `<span class="task-tag">${tag}</span>`).join('')}
                </div>
            ` : ''}
            <div class="task-actions">
                <button class="task-action-btn" onclick="taskAnalyzer.toggleTaskStatus('${task.id}')" title="Toggle Status">
                    <i class="fas fa-${this.getStatusIcon(task.status)}"></i>
                </button>
                <button class="task-action-btn" onclick="taskAnalyzer.editTask('${task.id}')" title="Edit Task">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="task-action-btn" onclick="taskAnalyzer.deleteTask('${task.id}')" title="Delete Task">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;

        return taskDiv;
    }

    renderKanban() {
        const columns = {
            'todo': document.getElementById('todoColumn'),
            'in-progress': document.getElementById('inProgressColumn'),
            'completed': document.getElementById('completedColumn')
        };

        // Clear columns
        Object.values(columns).forEach(column => column.innerHTML = '');

        // Group tasks by status
        const tasksByStatus = this.tasks.reduce((acc, task) => {
            if (!acc[task.status]) acc[task.status] = [];
            acc[task.status].push(task);
            return acc;
        }, {});

        // Render tasks in columns
        Object.entries(tasksByStatus).forEach(([status, tasks]) => {
            if (columns[status]) {
                tasks.forEach(task => {
                    const taskCard = this.createKanbanCard(task);
                    columns[status].appendChild(taskCard);
                });
            }
        });

        // Update task counts
        Object.entries(tasksByStatus).forEach(([status, tasks]) => {
            const countElement = document.querySelector(`[data-status="${status}"] .task-count`);
            if (countElement) {
                countElement.textContent = tasks.length;
            }
        });
    }

    createKanbanCard(task) {
        const card = document.createElement('div');
        card.className = 'kanban-card';
        card.draggable = true;
        card.dataset.taskId = task.id;

        card.innerHTML = `
            <div class="kanban-card-header">
                <span class="kanban-card-title">${task.title}</span>
                <span class="kanban-card-score">${task.score.toFixed(1)}</span>
            </div>
            <div class="kanban-card-meta">
                <span><i class="fas fa-calendar"></i> ${this.formatDate(task.due_date)}</span>
                <span><i class="fas fa-clock"></i> ${task.estimated_hours}h</span>
            </div>
            ${task.tags.length > 0 ? `
                <div class="kanban-card-tags">
                    ${task.tags.slice(0, 3).map(tag => `<span class="kanban-tag">${tag}</span>`).join('')}
                </div>
            ` : ''}
        `;

        // Add drag and drop functionality
        card.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', task.id);
        });

        return card;
    }

    renderCalendar() {
        const calendarGrid = document.getElementById('calendarGrid');
        const currentMonthElement = document.getElementById('currentMonth');
        
        if (!calendarGrid || !currentMonthElement) return;

        const year = this.currentMonth.getFullYear();
        const month = this.currentMonth.getMonth();
        
        currentMonthElement.textContent = this.currentMonth.toLocaleDateString('en-US', { 
            month: 'long', 
            year: 'numeric' 
        });

        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const startDate = new Date(firstDay);
        startDate.setDate(startDate.getDate() - firstDay.getDay());

        calendarGrid.innerHTML = '';

        // Add day headers
        const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        dayHeaders.forEach(day => {
            const header = document.createElement('div');
            header.className = 'calendar-day-header';
            header.textContent = day;
            calendarGrid.appendChild(header);
        });

        // Add calendar days
        for (let i = 0; i < 42; i++) {
            const date = new Date(startDate);
            date.setDate(startDate.getDate() + i);
            
            const dayElement = this.createCalendarDay(date, month);
            calendarGrid.appendChild(dayElement);
        }
    }

    createCalendarDay(date, currentMonth) {
        const day = document.createElement('div');
        day.className = 'calendar-day';
        
        if (date.getMonth() !== currentMonth) {
            day.classList.add('other-month');
        }
        
        if (this.isToday(date)) {
            day.classList.add('today');
        }

        const dayTasks = this.tasks.filter(task => {
            const taskDate = new Date(task.due_date);
            return taskDate.toDateString() === date.toDateString();
        });

        day.innerHTML = `
            <div class="day-number">${date.getDate()}</div>
            <div class="day-tasks">
                ${dayTasks.slice(0, 3).map(task => `
                    <div class="day-task" title="${task.title}">${task.title}</div>
                `).join('')}
                ${dayTasks.length > 3 ? `<div class="day-task-more">+${dayTasks.length - 3} more</div>` : ''}
            </div>
        `;

        return day;
    }

    renderCategories() {
        const categoryList = document.getElementById('categoryList');
        const categories = [...new Set(this.tasks.map(task => task.category))];
        const categoryColors = {
            'work': '#3b82f6',
            'personal': '#10b981',
            'urgent': '#ef4444',
            'project': '#8b5cf6',
            'default': '#6b7280'
        };

        categoryList.innerHTML = `
            <div class="category-item ${this.filters.category === 'all' ? 'active' : ''}" data-category="all">
                <span class="category-color" style="background: #6c757d;"></span>
                All Tasks (${this.tasks.length})
            </div>
        `;

        categories.forEach(category => {
            const count = this.tasks.filter(task => task.category === category).length;
            const color = categoryColors[category] || categoryColors.default;
            
            const categoryItem = document.createElement('div');
            categoryItem.className = `category-item ${this.filters.category === category ? 'active' : ''}`;
            categoryItem.dataset.category = category;
            categoryItem.innerHTML = `
                <span class="category-color" style="background: ${color};"></span>
                ${category.charAt(0).toUpperCase() + category.slice(1)} (${count})
            `;
            
            categoryList.appendChild(categoryItem);
        });
    }

    // Utility Methods
    getFilteredTasks() {
        return this.tasks.filter(task => {
            // Search filter
            if (this.filters.search && !task.title.toLowerCase().includes(this.filters.search.toLowerCase()) &&
                !task.description.toLowerCase().includes(this.filters.search.toLowerCase())) {
                return false;
            }

            // Category filter
            if (this.filters.category !== 'all' && task.category !== this.filters.category) {
                return false;
            }

            // High priority filter
            if (this.filters.highPriority && task.score < 70) {
                return false;
            }

            // Due today filter
            if (this.filters.dueToday) {
                const today = new Date().toDateString();
                const taskDate = new Date(task.due_date).toDateString();
                if (today !== taskDate) {
                    return false;
                }
            }

            // Show completed filter
            if (!this.filters.showCompleted && task.status === 'completed') {
                return false;
            }

            return true;
        });
    }

    sortTasks(tasks) {
        return tasks.sort((a, b) => {
            switch (this.sortBy) {
                case 'priority':
                    return b.score - a.score;
                case 'due_date':
                    return new Date(a.due_date) - new Date(b.due_date);
                case 'importance':
                    return b.importance - a.importance;
                case 'estimated_hours':
                    return a.estimated_hours - b.estimated_hours;
                default:
                    return 0;
            }
        });
    }

    getPriorityClass(score) {
        if (score > 70) return 'priority-high';
        if (score > 40) return 'priority-medium';
        return 'priority-low';
    }

    getStatusIcon(status) {
        switch (status) {
            case 'todo': return 'circle';
            case 'in-progress': return 'clock';
            case 'completed': return 'check-circle';
            default: return 'circle';
        }
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        const today = new Date();
        const diffTime = date - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return 'Tomorrow';
        if (diffDays === -1) return 'Yesterday';
        if (diffDays > 0) return `In ${diffDays} days`;
        return `${Math.abs(diffDays)} days ago`;
    }

    isToday(date) {
        const today = new Date();
        return date.toDateString() === today.toDateString();
    }

    // UI State Management
    switchView(view) {
        this.currentView = view;
        
        // Update toggle buttons
        document.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === view);
        });

        // Update view content
        document.querySelectorAll('.view-content').forEach(content => {
            content.classList.toggle('active', content.id === `${view}View`);
        });

        // Render appropriate view
        switch (view) {
            case 'list':
                this.renderTasks();
                break;
            case 'kanban':
                this.renderKanban();
                break;
            case 'calendar':
                this.renderCalendar();
                break;
        }
    }

    updateCategorySelection(category) {
        document.querySelectorAll('.category-item').forEach(item => {
            item.classList.toggle('active', item.dataset.category === category);
        });
    }

    switchImportTab(tab) {
        document.querySelectorAll('.import-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.tab === tab);
        });
        
        document.querySelectorAll('.import-panel').forEach(panel => {
            panel.classList.toggle('active', panel.id === `${tab}Import`);
        });
    }

    navigateMonth(direction) {
        this.currentMonth.setMonth(this.currentMonth.getMonth() + direction);
        this.renderCalendar();
    }

    // Modal Management
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
            
            // Focus first input
            const firstInput = modal.querySelector('input, textarea, select');
            if (firstInput) {
                setTimeout(() => firstInput.focus(), 100);
            }
        }
    }

    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('active');
        });
        document.body.style.overflow = '';
    }

    // Loading and Notifications
    showLoading(show) {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.classList.toggle('active', show);
        }
    }

    showNotification(title, message, type = 'info') {
        const container = document.getElementById('notifications');
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle',
            info: 'fas fa-info-circle'
        };

        notification.innerHTML = `
            <div class="notification-icon">
                <i class="${icons[type]}"></i>
            </div>
            <div class="notification-content">
                <div class="notification-title">${title}</div>
                <div class="notification-message">${message}</div>
            </div>
            <button class="notification-close">
                <i class="fas fa-times"></i>
            </button>
        `;

        container.appendChild(notification);

        // Auto remove after 5 seconds
        setTimeout(() => {
            notification.remove();
        }, 5000);

        // Manual close
        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.remove();
        });
    }

    // Data Persistence
    saveTasks() {
        localStorage.setItem('tasks', JSON.stringify(this.tasks));
    }

    loadTasks() {
        const saved = localStorage.getItem('tasks');
        if (saved) {
            this.tasks = JSON.parse(saved);
            this.taskIdCounter = Math.max(...this.tasks.map(t => parseInt(t.id.replace('task', ''))), 0) + 1;
        }
    }

    // Statistics and Analytics
    updateStats() {
        const totalTasks = this.tasks.length;
        const completedTasks = this.tasks.filter(t => t.status === 'completed').length;
        const totalHours = this.tasks.reduce((sum, task) => sum + task.estimated_hours, 0);
        
        document.getElementById('totalTasks').textContent = totalTasks;
        document.getElementById('completedTasks').textContent = completedTasks;
        document.getElementById('totalHours').textContent = totalHours.toFixed(1);

        // Update analytics metrics
        const productivityScore = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
        const avgTaskTime = totalTasks > 0 ? (totalHours / totalTasks).toFixed(1) : 0;
        const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

        document.getElementById('productivityScore').textContent = `${productivityScore}%`;
        document.getElementById('avgTaskTime').textContent = `${avgTaskTime}h`;
        document.getElementById('completionRate').textContent = `${completionRate}%`;

        this.updateChart();
    }

    initChart() {
        const ctx = document.getElementById('taskChart');
        if (!ctx) return;

        this.chart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['To Do', 'In Progress', 'Completed'],
                datasets: [{
                    data: [0, 0, 0],
                    backgroundColor: ['#ef4444', '#f59e0b', '#10b981'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    updateChart() {
        if (!this.chart) return;

        const statusCounts = {
            'todo': this.tasks.filter(t => t.status === 'todo').length,
            'in-progress': this.tasks.filter(t => t.status === 'in-progress').length,
            'completed': this.tasks.filter(t => t.status === 'completed').length
        };

        this.chart.data.datasets[0].data = [
            statusCounts['todo'],
            statusCounts['in-progress'],
            statusCounts['completed']
        ];
        
        this.chart.update();
    }

    // Results Display
    displayResults(scoredTasks) {
        const resultsCard = document.getElementById('resultsCard');
        const resultsContainer = document.getElementById('results');
        
        resultsContainer.innerHTML = '<h3>Sorted Tasks by Priority</h3>';
        
        scoredTasks.forEach(task => {
            const taskDiv = document.createElement('div');
            taskDiv.className = `task-item ${this.getPriorityClass(task.score)}`;
            
            taskDiv.innerHTML = `
                <div class="task-header">
                    <div>
                        <div class="task-title">${task.title}</div>
                        <div class="task-meta">
                            <span><i class="fas fa-calendar"></i> ${this.formatDate(task.due_date)}</span>
                            <span><i class="fas fa-clock"></i> ${task.estimated_hours}h</span>
                            <span><i class="fas fa-star"></i> ${task.importance}/10</span>
                        </div>
                    </div>
                    <div class="task-score">${task.score.toFixed(2)}</div>
                </div>
                <div class="task-description">
                    <em>${task.explanation}</em>
                </div>
            `;
            
            resultsContainer.appendChild(taskDiv);
        });
        
        resultsCard.style.display = 'block';
        resultsCard.scrollIntoView({ behavior: 'smooth' });
    }

    displaySuggestions(suggestions) {
        const suggestionsCard = document.getElementById('suggestionsCard');
        const suggestionsContainer = document.getElementById('suggestions');
        
        suggestionsContainer.innerHTML = '<h3>AI Task Suggestions</h3>';
        
        suggestions.forEach(suggestion => {
            const suggestionDiv = document.createElement('div');
            suggestionDiv.className = 'task-item';
            
            suggestionDiv.innerHTML = `
                <div class="task-header">
                    <div>
                        <div class="task-title">${suggestion.title}</div>
                    </div>
                    <div class="task-score">${suggestion.score}</div>
                </div>
                <div class="task-description">
                    <em>${suggestion.explanation}</em>
                </div>
            `;
            
            suggestionsContainer.appendChild(suggestionDiv);
        });
        
        suggestionsCard.style.display = 'block';
        suggestionsCard.scrollIntoView({ behavior: 'smooth' });
    }
}

// Initialize the application
let taskAnalyzer;
document.addEventListener('DOMContentLoaded', () => {
    taskAnalyzer = new TaskAnalyzer();
});

// Global functions for inline event handlers
window.taskAnalyzer = {
    toggleTaskStatus: (taskId) => taskAnalyzer.toggleTaskStatus(taskId),
    editTask: (taskId) => taskAnalyzer.editTask(taskId),
    deleteTask: (taskId) => taskAnalyzer.deleteTask(taskId)
};