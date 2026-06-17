/**
 * Smart Todo - Core Application Controller
 * Manages tasks, states, audio synthesis, canvas animations, and UI bindings.
 */

document.addEventListener('DOMContentLoaded', () => {
    
    // -------------------------------------------------------------
    // STATE DECLARATION
    // -------------------------------------------------------------
    let tasks = [];
    let activeFilter = 'all';
    let selectedTag = null;
    let searchQuery = '';
    let soundEnabled = true;

    // Load initial data
    try {
        const storedTasks = localStorage.getItem('aether_tasks');
        if (storedTasks) {
            tasks = JSON.parse(storedTasks);
        }
        
        const storedSound = localStorage.getItem('aether_sound_enabled');
        if (storedSound !== null) {
            soundEnabled = JSON.parse(storedSound);
        }
    } catch (e) {
        console.error('Failed to load state from LocalStorage', e);
    }

    // -------------------------------------------------------------
    // DOM ELEMENTS
    // -------------------------------------------------------------
    const elements = {
        taskInput: document.getElementById('task-input'),
        addTaskBtn: document.getElementById('add-task-btn'),
        nlpPreviewBar: document.getElementById('nlp-preview-bar'),
        tasksContainer: document.getElementById('tasks-container'),
        searchTasks: document.getElementById('search-tasks'),
        toggleSoundBtn: document.getElementById('toggle-sound'),
        openBackupModalBtn: document.getElementById('open-backup-modal'),
        closeBackupModalBtn: document.getElementById('close-backup-modal'),
        backupModal: document.getElementById('backup-modal'),
        exportTasksBtn: document.getElementById('export-tasks-btn'),
        triggerImportBtn: document.getElementById('trigger-import-btn'),
        importFileInput: document.getElementById('import-file-input'),
        
        // Filter Buttons
        filterButtons: document.querySelectorAll('.filter-btn'),
        currentFilterTitle: document.getElementById('current-filter-title'),
        sidebarTags: document.getElementById('sidebar-tags'),
        
        // Counter badges
        countAll: document.getElementById('count-all'),
        countActive: document.getElementById('count-active'),
        countDue: document.getElementById('count-due'),
        countMissed: document.getElementById('count-missed'),
        countCompleted: document.getElementById('count-completed'),
        
        // Clock & Dates
        headerTime: document.getElementById('header-time'),
        headerDate: document.getElementById('header-date'),
        
        // Analytics
        completionPercentage: document.getElementById('completion-percentage'),
        progressRing: document.querySelector('.progress-ring'),
        analyticsSummary: document.getElementById('analytics-summary'),
        
        // Coach Tip
        coachGreeting: document.getElementById('coach-greeting'),
        coachTip: document.getElementById('coach-tip'),
        
        // Canvas
        confettiCanvas: document.getElementById('confetti-canvas')
    };

    // -------------------------------------------------------------
    // AUDIO SYNTHESIZER (Web Audio API)
    // -------------------------------------------------------------
    const AudioFX = {
        ctx: null,

        initContext() {
            if (!this.ctx) {
                this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            }
        },

        playPop() {
            if (!soundEnabled) return;
            this.initContext();
            
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            
            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(300, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(600, this.ctx.currentTime + 0.1);
            
            gainNode.gain.setValueAtTime(0.15, this.ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
            
            osc.start();
            osc.stop(this.ctx.currentTime + 0.1);
        },

        playChime() {
            if (!soundEnabled) return;
            this.initContext();
            
            const now = this.ctx.currentTime;
            
            // Ascending major chord (C5 -> E5 -> G5 -> C6)
            const notes = [523.25, 659.25, 783.99, 1046.50];
            
            notes.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + idx * 0.08);
                
                gain.gain.setValueAtTime(0.12, now + idx * 0.08);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.4);
                
                osc.start(now + idx * 0.08);
                osc.stop(now + idx * 0.08 + 0.4);
            });
        },

        playAlert() {
            if (!soundEnabled) return;
            this.initContext();
            
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            
            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);
            
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(220, this.ctx.currentTime);
            osc.frequency.setValueAtTime(180, this.ctx.currentTime + 0.08);
            
            gainNode.gain.setValueAtTime(0.08, this.ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);
            
            osc.start();
            osc.stop(this.ctx.currentTime + 0.25);
        }
    };

    // Initialize sound toggle state in UI
    if (!soundEnabled) {
        elements.toggleSoundBtn.classList.remove('active');
        elements.toggleSoundBtn.innerHTML = '<i data-lucide="volume-x"></i>';
    }

    // -------------------------------------------------------------
    // CONFETTI PARTICLE ENGINE
    // -------------------------------------------------------------
    const Confetti = {
        particles: [],
        ctx: null,
        active: false,
        
        init() {
            this.ctx = elements.confettiCanvas.getContext('2d');
            this.resize();
            window.addEventListener('resize', () => this.resize());
        },

        resize() {
            elements.confettiCanvas.width = window.innerWidth;
            elements.confettiCanvas.height = window.innerHeight;
        },

        trigger() {
            const colors = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#a855f7', '#0ea5e9'];
            this.init();
            
            // Add 100 particles
            for (let i = 0; i < 120; i++) {
                this.particles.push({
                    x: window.innerWidth / 2 + (Math.random() - 0.5) * 100,
                    y: window.innerHeight + 10,
                    radius: Math.random() * 5 + 4,
                    color: colors[Math.floor(Math.random() * colors.length)],
                    vx: (Math.random() - 0.5) * 15,
                    vy: -(Math.random() * 15 + 10),
                    gravity: 0.45,
                    alpha: 1,
                    rotation: Math.random() * 360,
                    rotationSpeed: (Math.random() - 0.5) * 10
                });
            }

            if (!this.active) {
                this.active = true;
                this.loop();
            }
        },

        loop() {
            if (this.particles.length === 0) {
                this.active = false;
                this.ctx.clearRect(0, 0, elements.confettiCanvas.width, elements.confettiCanvas.height);
                return;
            }

            requestAnimationFrame(() => this.loop());
            this.ctx.clearRect(0, 0, elements.confettiCanvas.width, elements.confettiCanvas.height);

            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.vy += p.gravity;
                p.alpha -= 0.012;
                p.rotation += p.rotationSpeed;

                if (p.alpha <= 0 || p.y > window.innerHeight + 20) {
                    this.particles.splice(i, 1);
                    continue;
                }

                this.ctx.save();
                this.ctx.translate(p.x, p.y);
                this.ctx.rotate((p.rotation * Math.PI) / 180);
                this.ctx.fillStyle = p.color;
                this.ctx.globalAlpha = p.alpha;
                
                // Draw decorative shapes
                if (i % 2 === 0) {
                    this.ctx.fillRect(-p.radius, -p.radius, p.radius * 2, p.radius * 2);
                } else {
                    this.ctx.beginPath();
                    this.ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
                    this.ctx.fill();
                }
                this.ctx.restore();
            }
        }
    };

    // -------------------------------------------------------------
    // DYNAMIC TICKER / CLOCK AND STATES
    // -------------------------------------------------------------
    function updateClock() {
        const now = new Date();
        
        // Time
        const hrs = String(now.getHours()).padStart(2, '0');
        const mins = String(now.getMinutes()).padStart(2, '0');
        const secs = String(now.getSeconds()).padStart(2, '0');
        elements.headerTime.textContent = `${hrs}:${mins}:${secs}`;
        
        // Date
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        elements.headerDate.textContent = `${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()} ${now.getFullYear()}`;
    }

    // Run clock instantly
    updateClock();
    setInterval(updateClock, 1000);

    /**
     * Compute task status dynamically based on current time.
     * @param {Object} task
     * @returns {string} completed | missed | due | active
     */
    function getTaskState(task) {
        if (task.completed) {
            return 'completed';
        }
        
        if (!task.dueDate) {
            return 'active';
        }

        const now = new Date();
        const due = new Date(task.dueDate);

        if (due < now) {
            return 'missed';
        }

        // Due soon if due within 2 hours
        const diffMs = due - now;
        const diffHours = diffMs / (1000 * 60 * 60);
        
        if (diffHours <= 2) {
            return 'due';
        }

        return 'active';
    }

    /**
     * Recalculates all task states and updates UI count badges & Coach advice.
     */
    function syncTaskStates() {
        let allCount = 0;
        let activeCount = 0;
        let dueCount = 0;
        let missedCount = 0;
        let completedCount = 0;

        tasks.forEach(task => {
            const state = getTaskState(task);
            task.currentState = state; // cache local calculation

            allCount++;
            if (state === 'completed') completedCount++;
            else if (state === 'active') activeCount++;
            else if (state === 'due') dueCount++;
            else if (state === 'missed') missedCount++;
        });

        // Update counts in DOM
        elements.countAll.textContent = allCount;
        elements.countActive.textContent = activeCount;
        elements.countDue.textContent = dueCount;
        elements.countMissed.textContent = missedCount;
        elements.countCompleted.textContent = completedCount;

        // Render Sidebar Tags
        renderSidebarTags();

        // Update daily completion ring
        updateAnalytics(completedCount, allCount);

        // Update AI smart coach advice
        updateCoachAdvice(activeCount, dueCount, missedCount);
    }

    // Auto-update states every 30 seconds to catch transition boundaries
    setInterval(syncTaskStates, 30000);

    // -------------------------------------------------------------
    // STATS & COACH LOGIC
    // -------------------------------------------------------------
    function updateAnalytics(completed, total) {
        const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
        elements.completionPercentage.textContent = `${percent}%`;
        
        // Circle circumference is 2 * PI * r = 2 * Math.PI * 30 = 188.49
        const circumference = 188.49;
        const offset = circumference - (percent / 100) * circumference;
        elements.progressRing.style.strokeDashoffset = offset;
        
        elements.analyticsSummary.textContent = `${completed} of ${total} tasks completed`;
    }

    function updateCoachAdvice(active, due, missed) {
        const hrs = new Date().getHours();
        let greeting = "Good Morning!";
        if (hrs >= 12 && hrs < 17) greeting = "Good Afternoon!";
        else if (hrs >= 17) greeting = "Good Evening!";
        
        elements.coachGreeting.textContent = greeting;

        let advice = "Your workspace is clear! Type a new goal to focus on today.";
        
        if (missed > 0) {
            advice = `You have ${missed} missed (overdue) tasks. Review them, check off completed ones, or edit their times to clear your backlog!`;
        } else if (due > 0) {
            advice = `Tension rising! You have ${due} tasks due very soon. Prioritize these items now to keep your schedule neat.`;
        } else if (active > 0) {
            advice = `You have ${active} active goals on your plate. Remember to use #tags to categorize and track them efficiently.`;
        }

        elements.coachTip.textContent = advice;
    }

    // -------------------------------------------------------------
    // SMART NLP PREVIEW LOGIC
    // -------------------------------------------------------------
    function formatParsedDate(dateObj) {
        if (!dateObj) return '';
        const date = new Date(dateObj);
        const now = new Date();
        const diffMs = date - now;
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        
        const hrs = String(date.getHours()).padStart(2, '0');
        const mins = String(date.getMinutes()).padStart(2, '0');
        const timeStr = `${hrs}:${mins}`;
        
        if (date.toDateString() === now.toDateString()) {
            return `Today at ${timeStr}`;
        }
        
        const tomorrow = new Date();
        tomorrow.setDate(now.getDate() + 1);
        if (date.toDateString() === tomorrow.toDateString()) {
            return `Tomorrow at ${timeStr}`;
        }

        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${days[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()} at ${timeStr}`;
    }

    elements.taskInput.addEventListener('input', () => {
        const text = elements.taskInput.value;
        if (!text.trim()) {
            elements.nlpPreviewBar.innerHTML = `<span class="nlp-placeholder-tip">Type a task. Our NLP will extract details in real-time.</span>`;
            return;
        }

        const parsed = SmartNLP.parse(text);
        
        // Render badges
        let badgesHtml = `<span class="nlp-preview-title">Real-time Parsing:</span>`;
        badgesHtml += `<span class="nlp-badge badge-title" title="Cleaned Task Title"><i data-lucide="text"></i> ${escapeHtml(parsed.title)}</span>`;

        if (parsed.dueDate) {
            badgesHtml += `
                <span class="nlp-badge badge-date" title="Extracted Due Date">
                    <i data-lucide="calendar"></i> 
                    ${formatParsedDate(parsed.dueDate)}
                </span>
            `;
        }

        if (parsed.priority !== 'none') {
            badgesHtml += `
                <span class="nlp-badge badge-priority ${parsed.priority}" title="Priority Level">
                    <i data-lucide="flag"></i> 
                    ${parsed.priority}
                </span>
            `;
        }

        if (parsed.tags && parsed.tags.length > 0) {
            parsed.tags.forEach(tag => {
                badgesHtml += `
                    <span class="nlp-badge badge-tag" title="Extracted Tag">
                        <i data-lucide="hash"></i> 
                        ${escapeHtml(tag)}
                    </span>
                `;
            });
        }

        elements.nlpPreviewBar.innerHTML = badgesHtml;
        lucide.createIcons();
    });

    // -------------------------------------------------------------
    // TASK RENDERING
    // -------------------------------------------------------------
    function renderTasks() {
        elements.tasksContainer.innerHTML = '';
        
        // Filter and search tasks
        let filteredTasks = tasks.filter(task => {
            // Check state filter
            if (activeFilter !== 'all') {
                if (activeFilter === 'active' && task.currentState !== 'active') return false;
                if (activeFilter === 'due' && task.currentState !== 'due') return false;
                if (activeFilter === 'missed' && task.currentState !== 'missed') return false;
                if (activeFilter === 'completed' && task.currentState !== 'completed') return false;
            }

            // Check tag filter
            if (selectedTag && !task.tags.includes(selectedTag)) {
                return false;
            }

            // Check search query
            if (searchQuery.trim() !== '') {
                const q = searchQuery.toLowerCase();
                const matchTitle = task.title.toLowerCase().includes(q);
                const matchTags = task.tags.some(t => t.toLowerCase().includes(q));
                if (!matchTitle && !matchTags) return false;
            }

            return true;
        });

        // Smart sort: Missed first -> Due Soon -> Active (sorted by due date proximity) -> Completed -> Tasks without due dates
        filteredTasks.sort((a, b) => {
            // Sort by completion state
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1;
            }

            // If completed, sort by completed date or creation date
            if (a.completed) {
                return new Date(b.createdAt) - new Date(a.createdAt);
            }

            // Overdue/Missed priority
            if (a.currentState === 'missed' && b.currentState !== 'missed') return -1;
            if (b.currentState === 'missed' && a.currentState !== 'missed') return 1;

            // Due Soon priority
            if (a.currentState === 'due' && b.currentState !== 'due') return -1;
            if (b.currentState === 'due' && a.currentState !== 'due') return 1;

            // Handle date proximity
            if (a.dueDate && b.dueDate) {
                return new Date(a.dueDate) - new Date(b.dueDate);
            }
            if (a.dueDate && !b.dueDate) return -1;
            if (!a.dueDate && b.dueDate) return 1;

            // Priority score tiebreaker
            const priorityWeight = { 'high': 3, 'medium': 2, 'low': 1, 'none': 0 };
            return priorityWeight[b.priority] - priorityWeight[a.priority];
        });

        if (filteredTasks.length === 0) {
            elements.tasksContainer.innerHTML = `
                <div class="no-tasks-state">
                    <i data-lucide="clipboard-list"></i>
                    <h3>No matching tasks found</h3>
                    <p>Try clearing your filters or creating a task with the smart text parser above.</p>
                </div>
            `;
            lucide.createIcons();
            return;
        }

        filteredTasks.forEach(task => {
            const card = createTaskCard(task);
            elements.tasksContainer.appendChild(card);
        });

        lucide.createIcons();
    }

    /**
     * Create DOM element for a task card.
     * @param {Object} task
     * @returns {HTMLElement}
     */
    function createTaskCard(task) {
        const card = document.createElement('div');
        card.className = `task-card state-${task.currentState}`;
        card.dataset.id = task.id;

        // Calculate subtask progress
        const hasSubtasks = task.subtasks && task.subtasks.length > 0;
        const totalSubtasks = hasSubtasks ? task.subtasks.length : 0;
        const completedSubtasks = hasSubtasks ? task.subtasks.filter(s => s.completed).length : 0;
        const progressPercentage = hasSubtasks ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

        // Setup dynamic elements
        let timeBadgeHtml = '';
        if (task.dueDate) {
            const formatted = formatParsedDate(task.dueDate);
            let timeIcon = 'calendar';
            if (task.currentState === 'due') timeIcon = 'clock';
            else if (task.currentState === 'missed') timeIcon = 'alert-octagon';
            
            timeBadgeHtml = `
                <span class="task-badge-time">
                    <i data-lucide="${timeIcon}"></i>
                    ${formatted}
                </span>
            `;
        }

        let priorityBadgeHtml = '';
        if (task.priority !== 'none') {
            priorityBadgeHtml = `
                <span class="task-badge-priority ${task.priority}">
                    ${task.priority}
                </span>
            `;
        }

        let tagsHtml = '';
        if (task.tags && task.tags.length > 0) {
            tagsHtml = `<div class="task-tags-row">`;
            task.tags.forEach(tag => {
                tagsHtml += `<span class="task-tag">#${escapeHtml(tag)}</span>`;
            });
            tagsHtml += `</div>`;
        }

        let subtaskBarHtml = '';
        if (hasSubtasks) {
            subtaskBarHtml = `
                <div class="subtask-progress-container" title="${completedSubtasks} of ${totalSubtasks} subtasks completed">
                    <div class="subtask-progress-bar-bg">
                        <div class="subtask-progress-bar-fill" style="width: ${progressPercentage}%"></div>
                    </div>
                    <span class="subtask-progress-text">${completedSubtasks}/${totalSubtasks}</span>
                </div>
            `;
        }

        // Choose task state icon
        let stateIcon = 'play';
        if (task.currentState === 'completed') stateIcon = 'check';
        else if (task.currentState === 'due') stateIcon = 'clock';
        else if (task.currentState === 'missed') stateIcon = 'alert-triangle';

        card.innerHTML = `
            <div class="task-main-row">
                <!-- Checkbox -->
                <label class="task-checkbox-container">
                    <input type="checkbox" class="task-checkbox-input" ${task.completed ? 'checked' : ''}>
                    <span class="task-checkbox-checkmark"></span>
                </label>

                <!-- Details -->
                <div class="task-details">
                    <div class="task-title">${escapeHtml(task.title)}</div>
                    <div class="task-meta">
                        ${timeBadgeHtml}
                        ${priorityBadgeHtml}
                        ${subtaskBarHtml}
                        ${tagsHtml}
                    </div>
                </div>

                <!-- State Indicator -->
                <div class="task-state-indicator" title="Task State: ${task.currentState}">
                    <i data-lucide="${stateIcon}"></i>
                </div>

                <!-- Action Panel -->
                <div class="task-actions">
                    <button class="task-action-btn btn-checklist" title="Task checklist">
                        <i data-lucide="chevron-down"></i>
                    </button>
                    <button class="task-action-btn btn-delete" title="Delete task">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            </div>

            <!-- Subtask checklist collapsible panel -->
            <div class="task-checklist-panel">
                <div class="checklist-items-container">
                    ${renderChecklistItems(task)}
                </div>
                <div class="checklist-add-row">
                    <input type="text" class="checklist-add-input" placeholder="Add checklist item...">
                    <button class="checklist-add-btn">Add</button>
                </div>
            </div>
        `;

        // -------------------------------------------------------------
        // TASK CARD BINDINGS
        // -------------------------------------------------------------
        
        // Completion Checkbox
        const checkbox = card.querySelector('.task-checkbox-input');
        checkbox.addEventListener('change', () => {
            task.completed = checkbox.checked;
            
            if (task.completed) {
                AudioFX.playChime();
                Confetti.trigger();
            } else {
                AudioFX.playPop();
            }
            
            saveState();
            syncTaskStates();
            renderTasks();
        });

        // Toggle Checklist Expand
        const checklistBtn = card.querySelector('.btn-checklist');
        checklistBtn.addEventListener('click', () => {
            card.classList.toggle('checklist-expanded');
            checklistBtn.classList.toggle('expanded');
        });

        // Delete Button
        const deleteBtn = card.querySelector('.btn-delete');
        deleteBtn.addEventListener('click', () => {
            card.style.transform = 'translateX(50px)';
            card.style.opacity = '0';
            AudioFX.playPop();
            
            setTimeout(() => {
                tasks = tasks.filter(t => t.id !== task.id);
                saveState();
                syncTaskStates();
                renderTasks();
            }, 200);
        });

        // Add Checklist Item Action
        const checklistAddInput = card.querySelector('.checklist-add-input');
        const checklistAddBtn = card.querySelector('.checklist-add-btn');
        
        const addSubtask = () => {
            const titleVal = checklistAddInput.value.trim();
            if (!titleVal) return;

            if (!task.subtasks) task.subtasks = [];
            task.subtasks.push({
                title: titleVal,
                completed: false
            });

            checklistAddInput.value = '';
            AudioFX.playPop();
            saveState();
            syncTaskStates();
            
            // Re-render only checklist contents and updates parent badges
            card.querySelector('.checklist-items-container').innerHTML = renderChecklistItems(task);
            bindChecklistItems(card, task);
            
            // Re-render overall to refresh progress bar weights
            renderTasks();
        };

        checklistAddBtn.addEventListener('click', addSubtask);
        checklistAddInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') addSubtask();
        });

        // Initial checklist bindings
        bindChecklistItems(card, task);

        return card;
    }

    function renderChecklistItems(task) {
        if (!task.subtasks || task.subtasks.length === 0) {
            return `<span class="nlp-placeholder-tip">No checklist items. Add one below.</span>`;
        }

        return task.subtasks.map((sub, idx) => `
            <div class="checklist-item" data-index="${idx}">
                <div class="checklist-item-left">
                    <label class="task-checkbox-container" style="width:18px; height:18px;">
                        <input type="checkbox" class="checklist-item-input" ${sub.completed ? 'checked' : ''} style="width:0; height:0;">
                        <span class="task-checkbox-checkmark" style="width:18px; height:18px;"></span>
                    </label>
                    <span class="checklist-item-title">${escapeHtml(sub.title)}</span>
                </div>
                <button class="checklist-item-delete" title="Delete item">
                    <i data-lucide="trash" style="width: 14px; height: 14px;"></i>
                </button>
            </div>
        `).join('');
    }

    function bindChecklistItems(cardElement, task) {
        const items = cardElement.querySelectorAll('.checklist-item');
        items.forEach(item => {
            const idx = parseInt(item.dataset.index, 10);
            
            // Checkbox toggle
            const checkbox = item.querySelector('.checklist-item-input');
            checkbox.addEventListener('change', () => {
                task.subtasks[idx].completed = checkbox.checked;
                AudioFX.playPop();
                saveState();
                syncTaskStates();
                renderTasks();
            });

            // Delete item button
            const delBtn = item.querySelector('.checklist-item-delete');
            delBtn.addEventListener('click', () => {
                task.subtasks.splice(idx, 1);
                AudioFX.playPop();
                saveState();
                syncTaskStates();
                
                cardElement.querySelector('.checklist-items-container').innerHTML = renderChecklistItems(task);
                bindChecklistItems(cardElement, task);
                renderTasks();
            });
        });
        lucide.createIcons();
    }

    function renderSidebarTags() {
        // Collect all tags from tasks
        const allTags = {};
        tasks.forEach(task => {
            task.tags.forEach(tag => {
                allTags[tag] = (allTags[tag] || 0) + 1;
            });
        });

        const tagList = Object.keys(allTags);
        if (tagList.length === 0) {
            elements.sidebarTags.innerHTML = `<span class="nlp-placeholder-tip">No tags defined yet. Use #tag in task input.</span>`;
            return;
        }

        let tagsHtml = '';
        tagList.forEach(tag => {
            const count = allTags[tag];
            const isActive = selectedTag === tag ? 'active' : '';
            tagsHtml += `
                <span class="tag-badge ${isActive}" data-tag="${escapeHtml(tag)}">
                    <i data-lucide="hash"></i>
                    <span>${escapeHtml(tag)}</span>
                    <span class="filter-count" style="padding: 0.05rem 0.35rem; font-size:0.65rem;">${count}</span>
                </span>
            `;
        });

        elements.sidebarTags.innerHTML = tagsHtml;
        lucide.createIcons();

        // Bind clicks to sidebar tags
        const badges = elements.sidebarTags.querySelectorAll('.tag-badge');
        badges.forEach(badge => {
            badge.addEventListener('click', () => {
                const tag = badge.dataset.tag;
                if (selectedTag === tag) {
                    selectedTag = null; // Toggle off
                    badge.classList.remove('active');
                } else {
                    selectedTag = tag;
                    // Reset others
                    badges.forEach(b => b.classList.remove('active'));
                    badge.classList.add('active');
                }
                renderTasks();
            });
        });
    }

    // -------------------------------------------------------------
    // ADD NEW TASK LOGIC
    // -------------------------------------------------------------
    function handleAddTask() {
        const val = elements.taskInput.value.trim();
        if (!val) return;

        const parsed = SmartNLP.parse(val);
        
        const newTask = {
            id: 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            title: parsed.title,
            dueDate: parsed.dueDate ? parsed.dueDate.toISOString() : null,
            priority: parsed.priority,
            tags: parsed.tags,
            completed: false,
            subtasks: [],
            createdAt: new Date().toISOString()
        };

        tasks.push(newTask);
        
        // Reset input and visual preview
        elements.taskInput.value = '';
        elements.nlpPreviewBar.innerHTML = `<span class="nlp-placeholder-tip">Type a task. Our NLP will extract details in real-time.</span>`;

        AudioFX.playPop();
        saveState();
        syncTaskStates();
        renderTasks();
    }

    elements.addTaskBtn.addEventListener('click', handleAddTask);
    elements.taskInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleAddTask();
    });

    // -------------------------------------------------------------
    // SEARCH & FILTER BINDINGS
    // -------------------------------------------------------------
    
    // Task Searching
    elements.searchTasks.addEventListener('input', () => {
        searchQuery = elements.searchTasks.value;
        renderTasks();
    });

    // Sidebar Category Filter Toggles
    elements.filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class
            elements.filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            activeFilter = btn.dataset.filter;
            
            // Set header title based on filter
            const filterTitles = {
                all: 'All Focus Tasks',
                active: 'Active Tasks',
                due: 'Tasks Due Soon',
                missed: 'Missed (Overdue) Tasks',
                completed: 'Completed Tasks'
            };
            elements.currentFilterTitle.textContent = filterTitles[activeFilter] || 'Tasks';
            
            renderTasks();
        });
    });

    // Sound FX toggler
    elements.toggleSoundBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        localStorage.setItem('aether_sound_enabled', JSON.stringify(soundEnabled));
        
        if (soundEnabled) {
            elements.toggleSoundBtn.classList.add('active');
            elements.toggleSoundBtn.innerHTML = '<i data-lucide="volume-2"></i>';
            AudioFX.initContext();
            AudioFX.playPop();
        } else {
            elements.toggleSoundBtn.classList.remove('active');
            elements.toggleSoundBtn.innerHTML = '<i data-lucide="volume-x"></i>';
        }
        lucide.createIcons();
    });

    // -------------------------------------------------------------
    // EXPORT / IMPORT MODAL
    // -------------------------------------------------------------
    
    // Open Modal
    elements.openBackupModalBtn.addEventListener('click', () => {
        elements.backupModal.classList.add('active');
    });

    // Close Modal
    const closeModal = () => {
        elements.backupModal.classList.remove('active');
    };
    elements.closeBackupModalBtn.addEventListener('click', closeModal);
    elements.backupModal.addEventListener('click', (e) => {
        if (e.target === elements.backupModal) closeModal();
    });

    // Export Tasks Action
    elements.exportTasksBtn.addEventListener('click', () => {
        const jsonStr = JSON.stringify(tasks, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `aether_tasks_backup_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        AudioFX.playChime();
        closeModal();
    });

    // Trigger File Upload selection
    elements.triggerImportBtn.addEventListener('click', () => {
        elements.importFileInput.click();
    });

    // Import JSON File action
    elements.importFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function(event) {
            try {
                const parsedTasks = JSON.parse(event.target.result);
                if (Array.isArray(parsedTasks)) {
                    // Quick validation of object schema
                    const isValid = parsedTasks.every(t => t.hasOwnProperty('id') && t.hasOwnProperty('title'));
                    if (isValid) {
                        tasks = parsedTasks;
                        saveState();
                        syncTaskStates();
                        renderTasks();
                        AudioFX.playChime();
                        alert('Tasks backup imported successfully!');
                        closeModal();
                    } else {
                        AudioFX.playAlert();
                        alert('Invalid backup schema. Make sure the file was exported from Aether Task.');
                    }
                } else {
                    AudioFX.playAlert();
                    alert('Invalid JSON structure.');
                }
            } catch (err) {
                AudioFX.playAlert();
                alert('Failed to parse file: ' + err.message);
            }
        };
        reader.readAsText(file);
    });

    // -------------------------------------------------------------
    // HELPERS
    // -------------------------------------------------------------
    function saveState() {
        try {
            localStorage.setItem('aether_tasks', JSON.stringify(tasks));
        } catch (e) {
            console.error('LocalStorage write failed', e);
        }
    }

    function escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // -------------------------------------------------------------
    // MAIN BOOTSTRAP
    // -------------------------------------------------------------
    syncTaskStates();
    renderTasks();
});
