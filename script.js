// =========================================================
// TITAN Mk-II - COMPLETE CONTROLLER WITH STOP
// =========================================================

class RobotController {
    constructor() {
        this.servoChannels = {
            'FL_SHOULDER': 0, 'FL_ELBOW': 3,
            'BL_SHOULDER': 4, 'BL_ELBOW': 7,
            'FR_SHOULDER': 8, 'FR_ELBOW': 11,
            'BR_SHOULDER': 12, 'BR_ELBOW': 15
        };
        this.servoNames = ['FL_SHOULDER', 'FL_ELBOW', 'BL_SHOULDER', 'BL_ELBOW', 
                          'FR_SHOULDER', 'FR_ELBOW', 'BR_SHOULDER', 'BR_ELBOW'];
        this.servoAngles = {};
        this.connected = false;
        this.currentPose = new Array(8).fill(90);
        this.customPoses = {};
        this.activePose = 'home';
        this.isRunning = false;
        this.stopRequested = false;
        
        this.loadCustomPoses();
        
        Object.keys(this.servoChannels).forEach(name => {
            this.servoAngles[name] = 90;
        });
        
        this.tuning = new ServoTuning(this);
        this.codeEditor = new ActionCodeEditor(this);
        
        this.init();
    }

    async init() {
        await this.loadPorts();
        this.setupEventListeners();
        this.setupTuningListeners();
        this.startStatusPolling();
        this.createServoControls();
        this.createPoseSliders();
        this.renderPoseCards();
        this.renderQuickActions();
        this.log('Titan Mk-II Dashboard initialized', 'info');
    }

    // =========================================================
    // STOP ALL ACTIONS
    // =========================================================

    stopAllActions() {
        this.stopRequested = true;
        this.isRunning = false;
        
        if (this.codeEditor) {
            this.codeEditor.stopExecution();
        }
        
        if (this.tuning) {
            this.tuning.stopTuning();
        }
        
        document.querySelectorAll('.action-btn.running').forEach(btn => {
            btn.classList.remove('running');
        });
        document.getElementById('customSequenceCode').classList.remove('running');
        
        this.log('🛑 All actions stopped!', 'warning');
    }

    // =========================================================
    // EXECUTE ACTION WITH STOP
    // =========================================================

    async executeAction(action) {
        if (!this.connected) {
            this.log('Not connected', 'warning');
            return;
        }

        this.stopRequested = false;
        this.isRunning = true;
        
        const buttons = document.querySelectorAll('.action-btn');
        buttons.forEach(btn => {
            if (btn.dataset.action === action) {
                btn.classList.add('running');
            }
        });

        if (this.tuning && this.tuning.isOpen) {
            this.tuning.applyChanges();
            this.isRunning = false;
            return;
        }

        let angles;
        if (this.customPoses[action]) {
            angles = this.customPoses[action];
        } else {
            const defaultPoses = {
                'home': [90, 90, 90, 90, 90, 90, 90, 90],
                'stand': [90, 90, 90, 90, 90, 90, 90, 90],
                'sit': [45, 135, 45, 135, 45, 135, 45, 135],
                'walk': [60, 120, 120, 60, 120, 60, 60, 120],
                'backwalk': [120, 60, 60, 120, 60, 120, 120, 60],
                'turnleft': [45, 135, 135, 45, 135, 45, 45, 135],
                'turnright': [135, 45, 45, 135, 45, 135, 135, 45]
            };
            angles = defaultPoses[action] || defaultPoses['home'];
        }
        
        try {
            this.log(`Executing ${action}...`, 'info');
            for (let i = 0; i < this.servoNames.length; i++) {
                if (this.stopRequested) {
                    this.log(`🛑 ${action} stopped!`, 'warning');
                    break;
                }
                
                const channel = this.servoChannels[this.servoNames[i]];
                await fetch('/api/servo', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ channel, angle: angles[i] })
                });
                await new Promise(r => setTimeout(r, 30));
            }
            if (!this.stopRequested) {
                this.log(`${action} executed!`, 'success');
            }
        } catch (error) {
            this.log(`${action} failed: ${error.message}`, 'error');
        }
        
        this.isRunning = false;
        document.querySelectorAll('.action-btn.running').forEach(btn => {
            btn.classList.remove('running');
        });
    }

    // =========================================================
    // LOAD PORTS
    // =========================================================

    async loadPorts() {
        try {
            const response = await fetch('/api/ports');
            const data = await response.json();
            const select = document.getElementById('portSelect');
            select.innerHTML = '<option value="">Select Port</option>';
            data.forEach(port => {
                const option = document.createElement('option');
                option.value = port;
                option.textContent = port;
                select.appendChild(option);
            });
            const arduinoPort = data.find(p => p.includes('ttyUSB') || p.includes('COM'));
            if (arduinoPort) select.value = arduinoPort;
        } catch (error) {
            this.log(`Failed to load ports: ${error.message}`, 'error');
        }
    }

    // =========================================================
    // CONNECT / DISCONNECT
    // =========================================================

    async connect() {
        const port = document.getElementById('portSelect').value;
        if (!port) {
            this.log('Please select a port', 'warning');
            return;
        }
        try {
            this.log(`Connecting to ${port}...`, 'info');
            const response = await fetch('/api/connect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ port })
            });
            const data = await response.json();
            if (data.success) {
                this.connected = true;
                this.updateConnectionUI();
                this.log('Connected successfully!', 'success');
                this.enableControls(true);
            } else {
                this.log('Connection failed', 'error');
            }
        } catch (error) {
            this.log(`Connection error: ${error.message}`, 'error');
        }
    }

    async disconnect() {
        try {
            await fetch('/api/disconnect', { method: 'POST' });
            this.connected = false;
            this.updateConnectionUI();
            this.log('Disconnected', 'info');
            this.enableControls(false);
        } catch (error) {
            this.log(`Disconnect error: ${error.message}`, 'error');
        }
    }

    updateConnectionUI() {
        const status = document.getElementById('connectionStatus');
        const dot = status.querySelector('.status-dot');
        const text = status.querySelector('.status-text');
        const detail = document.getElementById('connectionStatusDetailed');
        const connectBtn = document.getElementById('connectBtn');
        const disconnectBtn = document.getElementById('disconnectBtn');

        if (this.connected) {
            dot.className = 'status-dot online';
            text.textContent = 'Connected';
            detail.textContent = '✅ Ready to control';
            connectBtn.disabled = true;
            disconnectBtn.disabled = false;
        } else {
            dot.className = 'status-dot offline';
            text.textContent = 'Disconnected';
            detail.textContent = '❌ Not connected';
            connectBtn.disabled = false;
            disconnectBtn.disabled = true;
        }
    }

    enableControls(enabled) {
        document.querySelectorAll('.servo-slider').forEach(el => el.disabled = !enabled);
        document.querySelectorAll('.action-btn').forEach(el => el.disabled = !enabled);
    }

    // =========================================================
    // SERVO CONTROLS
    // =========================================================

    createServoControls() {
        const grid = document.getElementById('servoGrid');
        grid.innerHTML = '';
        
        this.servoNames.forEach((name) => {
            const control = document.createElement('div');
            control.className = 'servo-control';
            control.innerHTML = `
                <div class="servo-label">
                    <span class="servo-name">${name.replace('_', ' ')}</span>
                    <span class="servo-value" id="servoValue_${name}">90°</span>
                </div>
                <input type="range" class="servo-slider" id="servoSlider_${name}"
                       min="0" max="180" value="90" disabled>
            `;
            grid.appendChild(control);
            
            let timer;
            const slider = document.getElementById(`servoSlider_${name}`);
            const valueDisplay = document.getElementById(`servoValue_${name}`);
            
            slider.addEventListener('input', () => {
                const angle = parseInt(slider.value);
                valueDisplay.textContent = `${angle}°`;
                this.servoAngles[name] = angle;
                clearTimeout(timer);
                timer = setTimeout(() => {
                    this.moveServo(name, angle);
                }, 100);
            });
        });
    }

    async moveServo(name, angle) {
        if (!this.connected) return;
        const channel = this.servoChannels[name];
        try {
            await fetch('/api/servo', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ channel, angle })
            });
        } catch (error) {}
    }

    // =========================================================
    // POSE EDITOR
    // =========================================================

    createPoseSliders() {
        const container = document.getElementById('poseSliders');
        container.innerHTML = '';
        
        this.servoNames.forEach((name, index) => {
            const control = document.createElement('div');
            control.className = 'servo-control';
            control.innerHTML = `
                <div class="servo-label">
                    <span class="servo-name" style="font-size: 0.8rem;">${name.replace('_', ' ')}</span>
                    <span class="servo-value" id="poseValue_${index}">90°</span>
                </div>
                <input type="range" class="servo-slider" id="poseSlider_${index}"
                       min="0" max="180" value="90">
            `;
            container.appendChild(control);
            
            const slider = document.getElementById(`poseSlider_${index}`);
            const value = document.getElementById(`poseValue_${index}`);
            
            slider.addEventListener('input', () => {
                const angle = parseInt(slider.value);
                value.textContent = `${angle}°`;
                this.currentPose[index] = angle;
            });
        });
    }

    loadPoseToEditor(name) {
        this.activePose = name;
        const angles = this.getPoseAngles(name);
        this.currentPose = [...angles];
        
        this.servoNames.forEach((servo, index) => {
            const slider = document.getElementById(`poseSlider_${index}`);
            const value = document.getElementById(`poseValue_${index}`);
            if (slider && value) {
                slider.value = angles[index];
                value.textContent = `${angles[index]}°`;
            }
        });
        
        document.getElementById('poseNameInput').value = name;
        this.highlightActivePose();
        this.log(`Loaded pose: ${name}`, 'info');
    }

    renderPoseCards() {
        const container = document.getElementById('poseCards');
        const addBtn = document.getElementById('addPoseBtn');
        container.innerHTML = '';
        
        const defaultPoses = ['home', 'stand', 'sit', 'walk', 'backwalk', 'turnleft', 'turnright'];
        const poseLabels = {
            'home': 'Home', 'stand': 'Stand', 'sit': 'Sit',
            'walk': 'Walk', 'backwalk': 'Back Walk',
            'turnleft': 'Turn Left', 'turnright': 'Turn Right'
        };
        
        defaultPoses.forEach(name => {
            const card = this.createPoseCard(name, poseLabels[name] || name);
            container.appendChild(card);
        });
        
        Object.keys(this.customPoses).forEach(name => {
            const card = this.createPoseCard(name, name, true);
            container.appendChild(card);
        });
        
        container.appendChild(addBtn);
        this.highlightActivePose();
    }

    createPoseCard(name, label, isCustom = false) {
        const card = document.createElement('div');
        card.className = `pose-card ${this.activePose === name ? 'active' : ''}`;
        card.dataset.pose = name;
        
        const preview = this.getPoseAngles(name);
        const previewText = preview.map(a => Math.round(a)).join('/');
        
        card.innerHTML = `
            <div class="pose-card-name">
                ${label}
                ${isCustom ? `<button class="pose-delete-btn" data-pose="${name}">✕</button>` : ''}
            </div>
            <div class="pose-card-preview">${previewText}</div>
        `;
        
        card.addEventListener('click', (e) => {
            if (e.target.classList.contains('pose-delete-btn')) return;
            this.loadPoseToEditor(name);
        });
        
        if (isCustom) {
            const deleteBtn = card.querySelector('.pose-delete-btn');
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteCustomPose(name);
            });
        }
        
        return card;
    }

    highlightActivePose() {
        document.querySelectorAll('.pose-card').forEach(card => {
            card.classList.toggle('active', card.dataset.pose === this.activePose);
        });
    }

    loadCustomPoses() {
        try {
            const saved = localStorage.getItem('titan_poses');
            if (saved) {
                this.customPoses = JSON.parse(saved);
            }
        } catch (e) {
            this.customPoses = {};
        }
    }

    saveCustomPoses() {
        try {
            localStorage.setItem('titan_poses', JSON.stringify(this.customPoses));
        } catch (e) {}
    }

    getPoseAngles(poseName) {
        const defaultPoses = {
            'home': [90, 90, 90, 90, 90, 90, 90, 90],
            'stand': [90, 90, 90, 90, 90, 90, 90, 90],
            'sit': [45, 135, 45, 135, 45, 135, 45, 135],
            'walk': [60, 120, 120, 60, 120, 60, 60, 120],
            'backwalk': [120, 60, 60, 120, 60, 120, 120, 60],
            'turnleft': [45, 135, 135, 45, 135, 45, 45, 135],
            'turnright': [135, 45, 45, 135, 45, 135, 135, 45]
        };
        
        if (this.customPoses[poseName]) {
            return this.customPoses[poseName];
        }
        return defaultPoses[poseName] || defaultPoses['home'];
    }

    addCustomPose(name, angles) {
        if (!name || name.trim() === '') {
            this.log('Please enter a pose name', 'warning');
            return false;
        }
        
        name = name.trim();
        
        if (this.customPoses[name] || ['home','stand','sit','walk','backwalk','turnleft','turnright'].includes(name)) {
            this.log(`Pose "${name}" already exists!`, 'error');
            return false;
        }
        
        this.customPoses[name] = [...angles];
        this.saveCustomPoses();
        this.renderPoseCards();
        this.renderQuickActions();
        this.log(`✅ Created new pose: ${name}`, 'success');
        return true;
    }

    deleteCustomPose(name) {
        if (!confirm(`Delete pose "${name}"?`)) return;
        
        delete this.customPoses[name];
        this.saveCustomPoses();
        this.renderPoseCards();
        this.renderQuickActions();
        
        if (this.activePose === name) {
            this.loadPoseToEditor('home');
        }
        
        this.log(`🗑️ Deleted pose: ${name}`, 'info');
    }

    async executePose() {
        if (!this.connected) {
            this.log('Not connected', 'warning');
            return;
        }

        const angles = this.currentPose;
        try {
            this.log('Executing pose...', 'info');
            for (let i = 0; i < this.servoNames.length; i++) {
                if (this.stopRequested) {
                    this.log('🛑 Pose stopped!', 'warning');
                    break;
                }
                const channel = this.servoChannels[this.servoNames[i]];
                await fetch('/api/servo', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ channel, angle: angles[i] })
                });
                await new Promise(r => setTimeout(r, 30));
            }
            if (!this.stopRequested) {
                this.log('Pose executed!', 'success');
            }
        } catch (error) {
            this.log(`Pose failed: ${error.message}`, 'error');
        }
    }

    saveCurrentPose() {
        const nameInput = document.getElementById('poseNameInput');
        const name = nameInput.value.trim();
        
        if (!name) {
            this.log('Please enter a pose name', 'warning');
            nameInput.focus();
            return;
        }
        
        const angles = this.currentPose;
        this.addCustomPose(name, angles);
        nameInput.value = '';
        this.log(`💾 Saved pose: ${name}`, 'success');
    }

    // =========================================================
    // QUICK ACTIONS
    // =========================================================

    renderQuickActions() {
        const container = document.getElementById('quickActions');
        const actions = this.getQuickActions();
        
        container.innerHTML = '';
        
        actions.forEach(action => {
            const item = document.createElement('div');
            item.className = 'action-item';
            item.dataset.action = action.id;
            
            const btn = document.createElement('button');
            btn.className = `action-btn ${action.color || 'default'}`;
            btn.dataset.action = action.id;
            btn.textContent = `${action.icon || '🔹'} ${action.name}`;
            
            btn.addEventListener('click', () => this.executeAction(action.pose || action.id));
            btn.addEventListener('dblclick', () => {
                const angles = this.getPoseAngles(action.pose || action.id);
                this.tuning.openTuning(action.pose || action.id, angles);
            });
            
            const controls = document.createElement('div');
            controls.className = 'action-controls';
            
            const editBtn = document.createElement('button');
            editBtn.className = 'action-edit-btn';
            editBtn.innerHTML = '<i class="fas fa-edit"></i>';
            editBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.openEditActionModal(action.id);
            });
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'action-delete-btn';
            deleteBtn.innerHTML = '<i class="fas fa-trash"></i>';
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteQuickAction(action.id);
            });
            
            controls.appendChild(editBtn);
            controls.appendChild(deleteBtn);
            item.appendChild(btn);
            item.appendChild(controls);
            container.appendChild(item);
        });
    }

    getQuickActions() {
        try {
            const saved = localStorage.getItem('quick_actions');
            if (saved) {
                return JSON.parse(saved);
            }
        } catch (e) {}
        
        return [
            { id: 'home', name: 'Home', icon: '🏠', color: 'default', pose: 'home' },
            { id: 'stand', name: 'Stand', icon: '🧍', color: 'default', pose: 'stand' },
            { id: 'sit', name: 'Sit', icon: '🪑', color: 'default', pose: 'sit' },
            { id: 'walk', name: 'Walk', icon: '🚶', color: 'default', pose: 'walk' },
            { id: 'backwalk', name: 'Back Walk', icon: '🔙', color: 'default', pose: 'backwalk' },
            { id: 'turnleft', name: 'Turn Left', icon: '↺', color: 'default', pose: 'turnleft' },
            { id: 'turnright', name: 'Turn Right', icon: '↻', color: 'default', pose: 'turnright' }
        ];
    }

    saveQuickActions(actions) {
        try {
            localStorage.setItem('quick_actions', JSON.stringify(actions));
        } catch (e) {}
        this.renderQuickActions();
    }

    addQuickAction(name, icon, pose, color = 'default') {
        const id = name.toLowerCase().replace(/\s/g, '_');
        const actions = this.getQuickActions();
        
        if (actions.find(a => a.id === id)) {
            this.log(`Action "${name}" already exists!`, 'error');
            return false;
        }
        
        actions.push({ id, name, icon: icon || '🔹', color, pose });
        this.saveQuickActions(actions);
        this.log(`✅ Added quick action: ${name}`, 'success');
        return true;
    }

    editQuickAction(id, newName, newIcon, newColor, newPose) {
        const actions = this.getQuickActions();
        const action = actions.find(a => a.id === id);
        if (!action) return false;
        
        action.name = newName || action.name;
        action.icon = newIcon || action.icon;
        action.color = newColor || action.color;
        action.pose = newPose || action.pose;
        
        this.saveQuickActions(actions);
        this.log(`✏️ Updated action: ${newName}`, 'info');
        return true;
    }

    deleteQuickAction(id) {
        if (!confirm(`Delete action "${id}"?`)) return;
        const actions = this.getQuickActions().filter(a => a.id !== id);
        this.saveQuickActions(actions);
        this.log(`🗑️ Deleted action: ${id}`, 'info');
    }

    openEditActionModal(id) {
        const actions = this.getQuickActions();
        const action = actions.find(a => a.id === id);
        if (!action) return;
        
        document.getElementById('editActionId').value = action.id;
        document.getElementById('editActionName').value = action.name;
        document.getElementById('editActionIcon').value = action.icon || '';
        document.getElementById('editActionColor').value = action.color || 'default';
        
        document.getElementById('editActionModal').classList.add('show');
        
        document.getElementById('editActionDelete').onclick = () => {
            document.getElementById('editActionModal').classList.remove('show');
            this.deleteQuickAction(id);
        };
    }

    closeEditActionModal() {
        document.getElementById('editActionModal').classList.remove('show');
    }

    saveEditActionModal() {
        const id = document.getElementById('editActionId').value;
        const name = document.getElementById('editActionName').value.trim();
        const icon = document.getElementById('editActionIcon').value.trim();
        const color = document.getElementById('editActionColor').value;
        
        if (!name) {
            this.log('Please enter a name', 'warning');
            return;
        }
        
        this.editQuickAction(id, name, icon, color);
        this.closeEditActionModal();
    }

    openAddActionModal() {
        document.getElementById('addActionName').value = '';
        document.getElementById('addActionIcon').value = '';
        document.getElementById('addActionColor').value = 'default';
        
        const poseSelect = document.getElementById('addActionPose');
        poseSelect.innerHTML = '';
        
        const defaultPoses = ['home', 'stand', 'sit', 'walk', 'backwalk', 'turnleft', 'turnright'];
        defaultPoses.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p;
            opt.textContent = p.charAt(0).toUpperCase() + p.slice(1);
            poseSelect.appendChild(opt);
        });
        
        Object.keys(this.customPoses).forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            poseSelect.appendChild(opt);
        });
        
        document.getElementById('addActionModal').classList.add('show');
    }

    closeAddActionModal() {
        document.getElementById('addActionModal').classList.remove('show');
    }

    saveAddActionModal() {
        const name = document.getElementById('addActionName').value.trim();
        const icon = document.getElementById('addActionIcon').value.trim();
        const color = document.getElementById('addActionColor').value;
        const pose = document.getElementById('addActionPose').value;
        
        if (!name) {
            this.log('Please enter a name', 'warning');
            return;
        }
        
        this.addQuickAction(name, icon, pose, color);
        this.closeAddActionModal();
    }

    // =========================================================
    // SETTINGS
    // =========================================================

    async saveSettings() {
        if (!this.connected) {
            this.log('Not connected', 'warning');
            return;
        }
        try {
            this.log('💾 Saving settings to EEPROM...', 'info');
            const response = await fetch('/api/save', { method: 'POST' });
            const data = await response.json();
            if (data.success) {
                this.log('✅ Settings saved!', 'success');
            }
        } catch (error) {
            this.log(`Save error: ${error.message}`, 'error');
        }
    }

    async loadSettings() {
        if (!this.connected) {
            this.log('Not connected', 'warning');
            return;
        }
        try {
            this.log('📂 Loading settings...', 'info');
            const response = await fetch('/api/load', { method: 'POST' });
            const data = await response.json();
            if (data.success) {
                this.log('✅ Settings loaded!', 'success');
            }
        } catch (error) {
            this.log(`Load error: ${error.message}`, 'error');
        }
    }

    async resetSettings() {
        if (!this.connected) return;
        if (!confirm('⚠️ Reset all settings to default (90°)?')) return;
        try {
            this.log('🔄 Resetting...', 'info');
            await fetch('/api/reset', { method: 'POST' });
            this.log('✅ Reset to default!', 'success');
            this.servoNames.forEach(name => {
                document.getElementById(`servoSlider_${name}`).value = 90;
                document.getElementById(`servoValue_${name}`).textContent = '90°';
            });
        } catch (error) {
            this.log(`Reset error: ${error.message}`, 'error');
        }
    }

    async setAsDefault() {
        if (!this.connected) {
            this.log('Not connected', 'warning');
            return;
        }
        
        if (!confirm('⚠️ Set CURRENT servo positions as the NEW DEFAULT?')) {
            return;
        }
        
        try {
            this.log('⭐ Setting current positions as DEFAULT...', 'info');
            const response = await fetch('/api/set_default', { method: 'POST' });
            const data = await response.json();
            
            if (data.success) {
                this.log('✅ Current positions saved as NEW DEFAULT!', 'success');
                document.getElementById('defaultStatusText').textContent = 'Custom (saved)';
                document.getElementById('defaultStatus').className = 'default-status success';
            } else {
                this.log('❌ Failed to set default', 'error');
            }
        } catch (error) {
            this.log(`Set default error: ${error.message}`, 'error');
        }
    }

    async resetToFactoryDefault() {
        if (!this.connected) {
            this.log('Not connected', 'warning');
            return;
        }
        
        if (!confirm('⚠️ Reset to FACTORY DEFAULTS (90°)?')) {
            return;
        }
        
        try {
            this.log('↺ Resetting to factory defaults (90°)...', 'info');
            const response = await fetch('/api/reset_default', { method: 'POST' });
            const data = await response.json();
            
            if (data.success) {
                this.log('✅ Reset to factory defaults (90°)', 'success');
                document.getElementById('defaultStatusText').textContent = '90° (Factory)';
                document.getElementById('defaultStatus').className = 'default-status';
                
                this.servoNames.forEach(name => {
                    document.getElementById(`servoSlider_${name}`).value = 90;
                    document.getElementById(`servoValue_${name}`).textContent = '90°';
                });
            } else {
                this.log('❌ Failed to reset defaults', 'error');
            }
        } catch (error) {
            this.log(`Reset default error: ${error.message}`, 'error');
        }
    }

    // =========================================================
    // STATUS POLLING
    // =========================================================

    async loadStatus() {
        try {
            const response = await fetch('/api/status');
            const status = await response.json();
            if (status.connected) {
                // Update if needed
            }
        } catch (error) {}
    }

    startStatusPolling() {
        setInterval(() => {
            if (this.connected) this.loadStatus();
        }, 2000);
    }

    // =========================================================
    // EVENT LISTENERS
    // =========================================================

    setupEventListeners() {
        document.getElementById('connectBtn').addEventListener('click', () => this.connect());
        document.getElementById('disconnectBtn').addEventListener('click', () => this.disconnect());

        document.getElementById('saveSettingsBtn').addEventListener('click', () => this.saveSettings());
        document.getElementById('loadSettingsBtn').addEventListener('click', () => this.loadSettings());
        document.getElementById('resetSettingsBtn').addEventListener('click', () => this.resetSettings());

        document.getElementById('setDefaultBtn').addEventListener('click', () => this.setAsDefault());
        document.getElementById('resetDefaultBtn').addEventListener('click', () => this.resetToFactoryDefault());

        document.getElementById('executePoseBtn').addEventListener('click', () => this.executePose());
        document.getElementById('savePoseBtn').addEventListener('click', () => this.saveCurrentPose());

        document.getElementById('addPoseBtn').addEventListener('click', () => this.showAddPoseModal());

        document.getElementById('modalClose').addEventListener('click', () => this.hideAddPoseModal());
        document.getElementById('modalCancel').addEventListener('click', () => this.hideAddPoseModal());
        document.getElementById('modalSave').addEventListener('click', () => this.createPoseFromModal());
        document.getElementById('addPoseModal').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) this.hideAddPoseModal();
        });

        document.getElementById('editQuickActionsBtn').addEventListener('click', () => {
            const section = document.querySelector('.quick-actions-section');
            section.classList.toggle('edit-mode');
        });

        document.getElementById('addQuickActionBtn').addEventListener('click', () => this.openAddActionModal());

        document.getElementById('editModalClose').addEventListener('click', () => this.closeEditActionModal());
        document.getElementById('editActionCancel').addEventListener('click', () => this.closeEditActionModal());
        document.getElementById('editActionSave').addEventListener('click', () => this.saveEditActionModal());
        document.getElementById('editActionModal').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) this.closeEditActionModal();
        });

        document.getElementById('addActionModalClose').addEventListener('click', () => this.closeAddActionModal());
        document.getElementById('addActionCancel').addEventListener('click', () => this.closeAddActionModal());
        document.getElementById('addActionSave').addEventListener('click', () => this.saveAddActionModal());
        document.getElementById('addActionModal').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) this.closeAddActionModal();
        });

        document.getElementById('selectActionModalClose').addEventListener('click', () => this.closeSelectActionModal());
        document.getElementById('selectActionCancel').addEventListener('click', () => this.closeSelectActionModal());
        document.getElementById('selectActionConfirm').addEventListener('click', () => this.confirmSelectAction());
        document.getElementById('selectActionModal').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) this.closeSelectActionModal();
        });

        document.getElementById('clearConsoleBtn').addEventListener('click', () => {
            document.getElementById('consoleOutput').innerHTML = '';
            this.log('Console cleared', 'info');
        });

        // STOP BUTTONS
        document.getElementById('stopAllBtn').addEventListener('click', () => {
            this.stopAllActions();
        });

        document.getElementById('stopCodeBtn').addEventListener('click', () => {
            if (this.codeEditor) {
                this.codeEditor.stopExecution();
            }
        });

        document.getElementById('stopEditorBtn').addEventListener('click', () => {
            if (this.codeEditor) {
                this.codeEditor.stopExecution();
                this.codeEditor.close();
            }
        });

        document.getElementById('poseNameInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.saveCurrentPose();
        });
        document.getElementById('editActionName').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.saveEditActionModal();
        });
        document.getElementById('addActionName').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.saveAddActionModal();
        });
    }

    // =========================================================
    // MODAL FUNCTIONS
    // =========================================================

    showAddPoseModal() {
        document.getElementById('addPoseModal').classList.add('show');
        document.getElementById('newPoseName').value = '';
        document.getElementById('newPoseName').focus();
        this.updatePosePreview();
    }

    hideAddPoseModal() {
        document.getElementById('addPoseModal').classList.remove('show');
    }

    updatePosePreview() {
        const preview = document.getElementById('posePreview');
        const angles = this.currentPose;
        const names = this.servoNames;
        let html = '';
        names.forEach((name, i) => {
            html += `${name}: ${Math.round(angles[i])}°<br>`;
        });
        preview.innerHTML = html;
    }

    createPoseFromModal() {
        const nameInput = document.getElementById('newPoseName');
        const name = nameInput.value.trim();
        
        if (!name) {
            this.log('Please enter a pose name', 'warning');
            nameInput.focus();
            return;
        }
        
        const angles = this.currentPose;
        if (this.addCustomPose(name, angles)) {
            this.hideAddPoseModal();
            this.loadPoseToEditor(name);
        }
    }

    // =========================================================
    // CODE EDITOR MODAL
    // =========================================================

    openSelectActionModal() {
        const select = document.getElementById('selectActionList');
        select.innerHTML = '';
        
        const actions = this.getQuickActions();
        actions.forEach(action => {
            const opt = document.createElement('option');
            opt.value = action.id;
            opt.textContent = `${action.icon || '🔹'} ${action.name}`;
            select.appendChild(opt);
        });
        
        document.getElementById('selectActionModal').classList.add('show');
    }

    closeSelectActionModal() {
        document.getElementById('selectActionModal').classList.remove('show');
    }

    confirmSelectAction() {
        const select = document.getElementById('selectActionList');
        const action = select.value;
        if (action) {
            const angles = this.getPoseAngles(action);
            this.codeEditor.openEditor(action, angles);
            this.closeSelectActionModal();
        } else {
            this.log('Please select an action', 'warning');
        }
    }

    // =========================================================
    // TUNING LISTENERS
    // =========================================================

    setupTuningListeners() {
        document.getElementById('applyTuningBtn').addEventListener('click', () => {
            this.tuning.applyChanges();
        });

        document.getElementById('resetTuningBtn').addEventListener('click', () => {
            if (confirm('Reset to default values?')) {
                this.tuning.resetToDefault();
            }
        });

        document.getElementById('closeTuningBtn').addEventListener('click', () => {
            this.tuning.close();
        });

        document.getElementById('saveTuningPresetBtn').addEventListener('click', () => {
            this.tuning.saveAsPreset();
        });

        document.getElementById('loadTuningPresetBtn').addEventListener('click', () => {
            this.tuning.loadPreset();
        });

        document.getElementById('setDefaultTuningBtn').addEventListener('click', () => {
            this.tuning.setAsDefault();
        });

        document.getElementById('resetOriginalTuningBtn').addEventListener('click', () => {
            this.tuning.resetToOriginal();
        });

        document.getElementById('openCodeEditorBtn').addEventListener('click', () => {
            this.openSelectActionModal();
        });

        document.getElementById('applyEditorBtn').addEventListener('click', () => {
            if (this.codeEditor.currentAction) {
                this.codeEditor.executeCustomCode();
            }
        });

        document.getElementById('resetEditorBtn').addEventListener('click', () => {
            if (this.codeEditor.currentAction) {
                this.codeEditor.loadCustomCode();
            }
        });

        document.getElementById('closeEditorBtn').addEventListener('click', () => {
            this.codeEditor.close();
        });

        document.getElementById('generateCodeBtn').addEventListener('click', () => {
            if (this.codeEditor.currentAction) {
                this.codeEditor.generateCode();
            }
        });

        document.getElementById('testCodeBtn').addEventListener('click', () => {
            if (this.codeEditor.currentAction) {
                this.codeEditor.executeCustomCode();
            }
        });

        document.getElementById('saveCodeBtn').addEventListener('click', () => {
            if (this.codeEditor.currentAction) {
                this.codeEditor.saveCustomCode();
            }
        });

        document.getElementById('setDefaultCodeBtn').addEventListener('click', () => {
            this.codeEditor.setAsDefaultCode();
        });

        document.getElementById('resetOriginalCodeBtn').addEventListener('click', () => {
            this.codeEditor.resetToOriginalCode();
        });
    }

    // =========================================================
    // LOGGING
    // =========================================================

    log(message, type = 'info') {
        const consoleOutput = document.getElementById('consoleOutput');
        const timestamp = new Date().toLocaleTimeString();
        const logClass = `log-${type}`;
        const entry = document.createElement('div');
        entry.className = logClass;
        entry.textContent = `[${timestamp}] ${message}`;
        consoleOutput.appendChild(entry);
        consoleOutput.scrollTop = consoleOutput.scrollHeight;
    }
}

// =========================================================
// SERVO TUNING CLASS WITH STOP
// =========================================================

class ServoTuning {
    constructor(controller) {
        this.controller = controller;
        this.currentAction = null;
        this.currentAngles = [];
        this.defaultAngles = [];
        this.originalAngles = [];
        this.isOpen = false;
        this.isRunning = false;
        this.stopRequested = false;
        this.defaultPresets = {};
        this.loadDefaultPresets();
    }

    loadDefaultPresets() {
        try {
            const saved = localStorage.getItem('tuning_defaults');
            if (saved) {
                this.defaultPresets = JSON.parse(saved);
            }
        } catch (e) {
            this.defaultPresets = {};
        }
    }

    saveDefaultPresets() {
        try {
            localStorage.setItem('tuning_defaults', JSON.stringify(this.defaultPresets));
        } catch (e) {}
    }

    getDefaultAngles(actionName) {
        if (this.defaultPresets[actionName]) {
            return this.defaultPresets[actionName];
        }
        const defaultPoses = {
            'home': [90, 90, 90, 90, 90, 90, 90, 90],
            'stand': [90, 90, 90, 90, 90, 90, 90, 90],
            'sit': [45, 135, 45, 135, 45, 135, 45, 135],
            'walk': [60, 120, 120, 60, 120, 60, 60, 120],
            'backwalk': [120, 60, 60, 120, 60, 120, 120, 60],
            'turnleft': [45, 135, 135, 45, 135, 45, 45, 135],
            'turnright': [135, 45, 45, 135, 45, 135, 135, 45]
        };
        return defaultPoses[actionName] || [90, 90, 90, 90, 90, 90, 90, 90];
    }

    setAsDefault() {
        if (!this.currentAction) return;
        this.defaultPresets[this.currentAction] = [...this.currentAngles];
        this.saveDefaultPresets();
        this.defaultAngles = [...this.currentAngles];
        
        const status = document.getElementById('tuningPresetStatus');
        status.textContent = `⭐ Default saved for ${this.currentAction}`;
        status.className = 'tuning-preset-status success';
        
        this.controller.log(`⭐ Set ${this.currentAction} as default tuning`, 'success');
    }

    resetToOriginal() {
        if (!this.currentAction) return;
        
        const originalAngles = this.getDefaultAngles(this.currentAction);
        this.currentAngles = [...originalAngles];
        this.defaultAngles = [...originalAngles];
        
        this.updateTuningUI();
        this.updateStatus('reset');
        
        const status = document.getElementById('tuningPresetStatus');
        status.textContent = `↺ Reset ${this.currentAction} to original values`;
        status.className = 'tuning-preset-status';
        
        this.controller.log(`↺ Reset ${this.currentAction} to original values`, 'info');
    }

    stopTuning() {
        this.stopRequested = true;
        this.isRunning = false;
        this.controller.log('🛑 Tuning stopped!', 'warning');
    }

    openTuning(actionName, angles) {
        this.currentAction = actionName;
        this.currentAngles = [...angles];
        this.defaultAngles = [...angles];
        this.originalAngles = [...angles];
        this.isOpen = true;
        this.stopRequested = false;

        const section = document.getElementById('servoTuningSection');
        section.classList.add('active');

        document.getElementById('tuningActionName').textContent = 
            actionName.charAt(0).toUpperCase() + actionName.slice(1);

        this.renderTuningCards();

        document.getElementById('tuningStatus').textContent = 
            `🔧 Tuning: ${actionName} - Adjust sliders and click "Apply Changes"`;
        document.getElementById('tuningStatus').className = 'tuning-status';

        this.controller.log(`🔧 Opened tuning for: ${actionName}`, 'info');
    }

    renderTuningCards() {
        const grid = document.getElementById('tuningCardsGrid');
        grid.innerHTML = '';

        const names = this.controller.servoNames;

        names.forEach((name, index) => {
            const card = document.createElement('div');
            card.className = 'tuning-card pop-in';
            card.dataset.index = index;

            const angle = this.currentAngles[index] || 90;

            card.innerHTML = `
                <div class="servo-label">
                    <span class="servo-name">${name.replace('_', ' ')}</span>
                    <span class="servo-value" id="tuningValue_${index}">${Math.round(angle)}°</span>
                </div>
                <input type="range" class="servo-slider" id="tuningSlider_${index}"
                       min="0" max="180" value="${angle}">
                <div style="display:flex; justify-content:space-between; font-size:0.6rem; color:var(--text-muted); margin-top:2px;">
                    <span>0°</span>
                    <span>90°</span>
                    <span>180°</span>
                </div>
            `;

            grid.appendChild(card);

            const slider = document.getElementById(`tuningSlider_${index}`);
            const valueDisplay = document.getElementById(`tuningValue_${index}`);

            slider.addEventListener('input', () => {
                const val = parseInt(slider.value);
                valueDisplay.textContent = `${val}°`;
                this.currentAngles[index] = val;
                this.updateStatus('modified');
            });

            card.style.animationDelay = `${index * 0.05}s`;
        });

        this.updateStatus('loaded');
    }

    updateStatus(state) {
        const status = document.getElementById('tuningStatus');
        switch(state) {
            case 'loaded':
                status.textContent = `📂 Loaded ${this.currentAction} - Make adjustments as needed`;
                status.className = 'tuning-status';
                break;
            case 'modified':
                status.textContent = `✏️ Modified - Click "Apply Changes" to save to robot`;
                status.className = 'tuning-status success';
                break;
            case 'applied':
                status.textContent = `✅ Changes applied to ${this.currentAction}!`;
                status.className = 'tuning-status success';
                break;
            case 'reset':
                status.textContent = `↺ Reset to default values`;
                status.className = 'tuning-status';
                break;
            case 'saved':
                status.textContent = `💾 Saved as preset for ${this.currentAction}`;
                status.className = 'tuning-status success';
                break;
            default:
                status.textContent = `💡 Adjust sliders and click "Apply Changes"`;
                status.className = 'tuning-status';
        }
    }

    applyChanges() {
        if (!this.currentAction) return;
        
        if (this.stopRequested) {
            this.controller.log('🛑 Apply cancelled - stop requested', 'warning');
            return;
        }

        const angles = this.currentAngles;
        
        if (this.controller.customPoses[this.currentAction]) {
            this.controller.customPoses[this.currentAction] = [...angles];
            this.controller.saveCustomPoses();
        } else {
            const defaultPoses = ['home', 'stand', 'sit', 'walk', 'backwalk', 'turnleft', 'turnright'];
            if (defaultPoses.includes(this.currentAction)) {
                const customName = `${this.currentAction}_custom`;
                this.controller.customPoses[customName] = [...angles];
                this.controller.saveCustomPoses();
                this.controller.log(`💾 Saved custom version of ${this.currentAction} as "${customName}"`, 'info');
            }
        }

        this.controller.executeAction(this.currentAction);
        this.updateStatus('applied');
        this.controller.log(`✅ Applied tuning changes to: ${this.currentAction}`, 'success');
    }

    resetToDefault() {
        if (!this.currentAction) return;

        const defaultPoses = {
            'home': [90, 90, 90, 90, 90, 90, 90, 90],
            'stand': [90, 90, 90, 90, 90, 90, 90, 90],
            'sit': [45, 135, 45, 135, 45, 135, 45, 135],
            'walk': [60, 120, 120, 60, 120, 60, 60, 120],
            'backwalk': [120, 60, 60, 120, 60, 120, 120, 60],
            'turnleft': [45, 135, 135, 45, 135, 45, 45, 135],
            'turnright': [135, 45, 45, 135, 45, 135, 135, 45]
        };

        if (this.controller.customPoses[this.currentAction]) {
            delete this.controller.customPoses[this.currentAction];
            this.controller.saveCustomPoses();
        }

        const defaultAngles = defaultPoses[this.currentAction] || [90, 90, 90, 90, 90, 90, 90, 90];
        this.currentAngles = [...defaultAngles];
        this.defaultAngles = [...defaultAngles];

        this.updateTuningUI();
        this.updateStatus('reset');
        this.controller.log(`↺ Reset ${this.currentAction} to default`, 'info');
    }

    saveAsPreset() {
        if (!this.currentAction) return;

        const presetName = `${this.currentAction}_preset`;
        this.controller.customPoses[presetName] = [...this.currentAngles];
        this.controller.saveCustomPoses();

        const actions = this.controller.getQuickActions();
        if (!actions.find(a => a.id === presetName)) {
            actions.push({
                id: presetName,
                name: `${this.currentAction} (Tuned)`,
                icon: '⚡',
                color: 'green',
                pose: presetName
            });
            this.controller.saveQuickActions(actions);
        }

        this.controller.renderQuickActions();
        this.controller.renderPoseCards();
        this.updateStatus('saved');
        this.controller.log(`💾 Saved tuning preset: ${presetName}`, 'success');
    }

    loadPreset() {
        const presets = Object.keys(this.controller.customPoses);
        if (presets.length === 0) {
            this.controller.log('No presets available', 'warning');
            return;
        }

        const presetList = presets.map((p, i) => `${i+1}. ${p}`).join('\n');
        const choice = prompt(`Available Presets:\n${presetList}\n\nEnter number to load:`);
        
        if (choice) {
            const index = parseInt(choice) - 1;
            if (index >= 0 && index < presets.length) {
                const presetName = presets[index];
                const angles = this.controller.customPoses[presetName];
                if (angles) {
                    this.currentAngles = [...angles];
                    this.defaultAngles = [...angles];
                    this.updateTuningUI();
                    this.updateStatus('loaded');
                    this.controller.log(`📂 Loaded preset: ${presetName}`, 'success');
                }
            }
        }
    }

    updateTuningUI() {
        this.currentAngles.forEach((angle, index) => {
            const slider = document.getElementById(`tuningSlider_${index}`);
            const valueDisplay = document.getElementById(`tuningValue_${index}`);
            if (slider && valueDisplay) {
                slider.value = angle;
                valueDisplay.textContent = `${Math.round(angle)}°`;
            }
        });
    }

    close() {
        this.isOpen = false;
        this.stopRequested = false;
        document.getElementById('servoTuningSection').classList.remove('active');
        this.controller.log(`🔧 Closed tuning for: ${this.currentAction}`, 'info');
        this.currentAction = null;
        this.currentAngles = [];
        this.defaultAngles = [];
        this.originalAngles = [];
    }
}

// =========================================================
// ACTION CODE EDITOR CLASS WITH STOP
// =========================================================

class ActionCodeEditor {
    constructor(controller) {
        this.controller = controller;
        this.currentAction = null;
        this.currentAngles = [];
        this.timingData = {};
        this.isOpen = false;
        this.isRunning = false;
        this.stopRequested = false;
        this.defaultTiming = {
            servoDelay: 50,
            speed: 3,
            pauseBetweenServos: 30,
            smoothMovement: true
        };
        this.defaultCode = {};
        this.loadDefaultCode();
        this.loadTimingData();
        
        this.moveServo = async (channel, angle) => {
            if (!this.controller.connected) {
                console.log('❌ Not connected to Arduino');
                return false;
            }
            
            if (this.stopRequested) {
                console.log('🛑 Stop requested!');
                return false;
            }
            
            try {
                const response = await fetch('/api/servo', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ channel, angle })
                });
                const data = await response.json();
                return data.success;
            } catch (error) {
                console.log(`❌ Move error: ${error.message}`);
                return false;
            }
        };
        
        this.delay = (ms) => {
            return new Promise(resolve => setTimeout(resolve, ms));
        };
    }

    loadTimingData() {
        try {
            const saved = localStorage.getItem('action_timing');
            if (saved) {
                this.timingData = JSON.parse(saved);
            }
        } catch (e) {
            this.timingData = {};
        }
    }

    saveTimingData() {
        try {
            localStorage.setItem('action_timing', JSON.stringify(this.timingData));
        } catch (e) {}
    }

    loadDefaultCode() {
        try {
            const saved = localStorage.getItem('default_code');
            if (saved) {
                this.defaultCode = JSON.parse(saved);
            }
        } catch (e) {
            this.defaultCode = {};
        }
    }

    saveDefaultCode() {
        try {
            localStorage.setItem('default_code', JSON.stringify(this.defaultCode));
        } catch (e) {}
    }

    getActionTiming(actionName) {
        if (this.timingData[actionName]) {
            return this.timingData[actionName];
        }
        return { ...this.defaultTiming };
    }

    setActionTiming(actionName, timing) {
        this.timingData[actionName] = timing;
        this.saveTimingData();
    }

    setAsDefaultCode() {
        if (!this.currentAction) return;
        const code = document.getElementById('customSequenceCode').value;
        this.defaultCode[this.currentAction] = code;
        this.saveDefaultCode();
        
        const status = document.getElementById('codePresetStatus');
        status.textContent = `⭐ Default code saved for ${this.currentAction}`;
        status.className = 'code-preset-status success';
        
        this.controller.log(`⭐ Set default code for ${this.currentAction}`, 'success');
    }

    resetToOriginalCode() {
        if (!this.currentAction) return;
        
        const originalCode = this.defaultCode[this.currentAction] || this.generateDefaultCode();
        document.getElementById('customSequenceCode').value = originalCode;
        
        const status = document.getElementById('codePresetStatus');
        status.textContent = `↺ Reset ${this.currentAction} to original code`;
        status.className = 'code-preset-status';
        
        this.controller.log(`↺ Reset ${this.currentAction} to original code`, 'info');
    }

    generateDefaultCode() {
        const timing = this.getActionTiming(this.currentAction);
        const angles = this.currentAngles;
        const names = this.controller.servoNames;

        let code = `// ${this.currentAction.toUpperCase()} - Generated Sequence\n`;
        code += `// Speed: ${timing.speed}, Smooth: ${timing.smoothMovement}\n\n`;
        
        code += `const servos = [\n`;
        names.forEach((name, i) => {
            const delay = this.getServoDelay(i);
            code += `  { name: "${name}", channel: ${this.controller.servoChannels[name]}, angle: ${angles[i]}, delay: ${delay} },\n`;
        });
        code += `];\n\n`;
        
        code += `for (const servo of servos) {\n`;
        code += `  await moveServo(servo.channel, servo.angle);\n`;
        if (timing.pauseBetweenServos > 0) {
            code += `  await delay(${timing.pauseBetweenServos});\n`;
        }
        code += `}\n`;
        
        return code;
    }

    stopExecution() {
        this.stopRequested = true;
        this.isRunning = false;
        document.getElementById('customSequenceCode').classList.remove('running');
        this.controller.log('🛑 Code execution stopped!', 'warning');
    }

    openEditor(actionName, angles) {
        this.currentAction = actionName;
        this.currentAngles = [...angles];
        this.isOpen = true;
        this.stopRequested = false;

        const section = document.getElementById('actionCodeEditor');
        section.classList.add('active');

        document.getElementById('editorActionName').textContent = 
            actionName.charAt(0).toUpperCase() + actionName.slice(1);

        this.renderTimingControls();
        this.generateCode();
        this.controller.log(`⚡ Opened Code Editor for: ${actionName}`, 'info');
    }

    renderTimingControls() {
        const container = document.getElementById('timingControls');
        container.innerHTML = '';

        const timing = this.getActionTiming(this.currentAction);
        const names = this.controller.servoNames;

        const presets = document.createElement('div');
        presets.className = 'timing-presets';
        presets.innerHTML = `
            <button class="timing-preset-btn" data-preset="fast">⚡ Fast</button>
            <button class="timing-preset-btn" data-preset="normal">🔄 Normal</button>
            <button class="timing-preset-btn" data-preset="smooth">🌊 Smooth</button>
            <button class="timing-preset-btn" data-preset="slow">🐢 Slow</button>
        `;
        container.appendChild(presets);

        presets.querySelectorAll('.timing-preset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.applyPreset(btn.dataset.preset);
            });
        });

        names.forEach((name, index) => {
            const control = document.createElement('div');
            control.className = 'timing-control';
            control.innerHTML = `
                <div class="timing-label">
                    <span>${name.replace('_', ' ')}</span>
                    <span class="timing-value" id="timingVal_${index}">${timing.servoDelay || 50}ms</span>
                </div>
                <input type="range" class="timing-slider" id="timingSlider_${index}"
                       min="0" max="500" value="${timing.servoDelay || 50}" step="5">
                <div style="display:flex; justify-content:space-between; font-size:0.5rem; color:var(--text-muted);">
                    <span>0ms</span>
                    <span>250ms</span>
                    <span>500ms</span>
                </div>
            `;
            container.appendChild(control);

            const slider = document.getElementById(`timingSlider_${index}`);
            const value = document.getElementById(`timingVal_${index}`);

            slider.addEventListener('input', () => {
                const val = parseInt(slider.value);
                value.textContent = `${val}ms`;
                this.updateTiming('servoDelay', val);
                this.generateCode();
            });
        });

        const globalControls = document.createElement('div');
        globalControls.className = 'timing-control';
        globalControls.style.gridColumn = '1 / -1';
        globalControls.innerHTML = `
            <div style="display:flex; flex-wrap:wrap; gap:12px; margin-top:4px;">
                <div style="flex:1; min-width:120px;">
                    <div class="timing-label">
                        <span>⏱️ Speed</span>
                        <span class="timing-value" id="speedValue">${timing.speed || 3}</span>
                    </div>
                    <input type="range" class="timing-slider" id="speedSlider"
                           min="1" max="10" value="${timing.speed || 3}" step="1">
                </div>
                <div style="flex:1; min-width:120px;">
                    <div class="timing-label">
                        <span>⏸️ Pause Between Servos</span>
                        <span class="timing-value" id="pauseValue">${timing.pauseBetweenServos || 30}ms</span>
                    </div>
                    <input type="range" class="timing-slider" id="pauseSlider"
                           min="0" max="200" value="${timing.pauseBetweenServos || 30}" step="5">
                </div>
                <div style="flex:1; min-width:120px; display:flex; align-items:center; gap:8px;">
                    <label style="font-size:0.7rem; color:var(--text-secondary);">
                        <input type="checkbox" id="smoothToggle" ${timing.smoothMovement ? 'checked' : ''}>
                        🌊 Smooth Movement
                    </label>
                </div>
            </div>
        `;
        container.appendChild(globalControls);

        document.getElementById('speedSlider').addEventListener('input', (e) => {
            const val = parseInt(e.target.value);
            document.getElementById('speedValue').textContent = val;
            this.updateTiming('speed', val);
            this.generateCode();
        });

        document.getElementById('pauseSlider').addEventListener('input', (e) => {
            const val = parseInt(e.target.value);
            document.getElementById('pauseValue').textContent = `${val}ms`;
            this.updateTiming('pauseBetweenServos', val);
            this.generateCode();
        });

        document.getElementById('smoothToggle').addEventListener('change', (e) => {
            this.updateTiming('smoothMovement', e.target.checked);
            this.generateCode();
        });
    }

    applyPreset(preset) {
        const presets = {
            fast: { servoDelay: 10, speed: 9, pauseBetweenServos: 5, smoothMovement: false },
            normal: { servoDelay: 50, speed: 5, pauseBetweenServos: 30, smoothMovement: true },
            smooth: { servoDelay: 80, speed: 3, pauseBetweenServos: 50, smoothMovement: true },
            slow: { servoDelay: 150, speed: 2, pauseBetweenServos: 80, smoothMovement: true }
        };

        const timing = presets[preset] || presets.normal;
        this.updateAllTiming(timing);
        this.renderTimingControls();
        this.generateCode();
        this.controller.log(`⚡ Applied ${preset} preset`, 'info');
    }

    updateAllTiming(timing) {
        const current = this.getActionTiming(this.currentAction);
        Object.assign(current, timing);
        this.setActionTiming(this.currentAction, current);
    }

    updateTiming(key, value) {
        const timing = this.getActionTiming(this.currentAction);
        timing[key] = value;
        this.setActionTiming(this.currentAction, timing);
    }

    generateCode() {
        const timing = this.getActionTiming(this.currentAction);
        const angles = this.currentAngles;
        const names = this.controller.servoNames;

        let code = `// ${this.currentAction.toUpperCase()} - Generated Sequence\n`;
        code += `// Speed: ${timing.speed}, Smooth: ${timing.smoothMovement}\n\n`;
        
        names.forEach((name, i) => {
            const channel = this.controller.servoChannels[name];
            const angle = angles[i] || 90;
            code += `await moveServo(${channel}, ${angle});\n`;
            if (timing.pauseBetweenServos > 0) {
                code += `await delay(${timing.pauseBetweenServos});\n`;
            }
        });
        
        code += `\nconsole.log('✅ ${this.currentAction} executed successfully!');\n`;

        document.getElementById('customSequenceCode').value = code;
        this.updatePreview(code);
        this.controller.log(`🔄 Generated code for ${this.currentAction}`, 'info');
    }

    getServoDelay(index) {
        const timing = this.getActionTiming(this.currentAction);
        const slider = document.getElementById(`timingSlider_${index}`);
        if (slider) {
            return parseInt(slider.value);
        }
        return timing.servoDelay || 50;
    }

    updatePreview(code) {
        const preview = document.getElementById('sequencePreviewText');
        if (!code || code.trim() === '') {
            preview.textContent = 'No sequence defined';
            preview.className = 'sequence-text';
            return;
        }
        
        const lines = code.split('\n').filter(line => line.includes('moveServo'));
        if (lines.length > 0) {
            const previewText = lines.slice(0, 3).map(line => {
                const match = line.match(/moveServo\((\d+),\s*(\d+)\)/);
                return match ? `CH${match[1]}→${match[2]}°` : '';
            }).filter(Boolean).join(' | ');
            preview.textContent = lines.length > 3 ? `${previewText} ... (${lines.length} commands)` : previewText;
            preview.className = 'sequence-text highlight';
        } else {
            preview.textContent = 'No move commands found';
            preview.className = 'sequence-text';
        }
    }

    async executeCustomCode() {
        const code = document.getElementById('customSequenceCode').value;
        
        if (!code || code.trim() === '') {
            this.controller.log('❌ No code to execute', 'error');
            return;
        }
        
        if (!this.controller.connected) {
            this.controller.log('❌ Not connected to Arduino', 'error');
            return;
        }
        
        this.stopRequested = false;
        this.isRunning = true;
        document.getElementById('customSequenceCode').classList.add('running');
        
        this.controller.log('⚡ Executing custom code...', 'info');
        
        try {
            const moveServoWithStop = async (channel, angle) => {
                if (this.stopRequested) {
                    console.log('🛑 Stop requested during move');
                    return false;
                }
                return await this.moveServo(channel, angle);
            };
            
            const delayWithStop = async (ms) => {
                const steps = Math.floor(ms / 50);
                for (let i = 0; i < steps; i++) {
                    if (this.stopRequested) {
                        console.log('🛑 Stop requested during delay');
                        return;
                    }
                    await new Promise(resolve => setTimeout(resolve, 50));
                }
                const remaining = ms % 50;
                if (remaining > 0 && !this.stopRequested) {
                    await new Promise(resolve => setTimeout(resolve, remaining));
                }
            };
            
            const asyncFunction = new Function(
                'moveServo',
                'delay',
                'console',
                `
                    return (async () => {
                        ${code}
                    })();
                `
            );
            
            await asyncFunction(moveServoWithStop, delayWithStop, console);
            
            if (!this.stopRequested) {
                this.controller.log('✅ Code execution complete!', 'success');
            } else {
                this.controller.log('🛑 Code execution stopped!', 'warning');
            }
            
        } catch (error) {
            this.controller.log(`❌ Code execution error: ${error.message}`, 'error');
            console.error('Code execution error:', error);
        }
        
        this.isRunning = false;
        this.stopRequested = false;
        document.getElementById('customSequenceCode').classList.remove('running');
    }

    saveCustomCode() {
        const code = document.getElementById('customSequenceCode').value;
        if (!code || code.trim() === '') {
            this.controller.log('❌ No code to save', 'warning');
            return;
        }
        
        const key = `action_code_${this.currentAction}`;
        try {
            localStorage.setItem(key, code);
            this.controller.log(`💾 Saved custom code for ${this.currentAction}`, 'success');
        } catch (error) {
            this.controller.log(`❌ Error saving code: ${error.message}`, 'error');
        }
    }

    loadCustomCode() {
        const key = `action_code_${this.currentAction}`;
        try {
            const saved = localStorage.getItem(key);
            if (saved) {
                document.getElementById('customSequenceCode').value = saved;
                this.controller.log(`📂 Loaded saved code for ${this.currentAction}`, 'info');
                this.updatePreview(saved);
            } else {
                this.generateCode();
                this.controller.log(`📂 Generated default code for ${this.currentAction}`, 'info');
            }
        } catch (error) {
            this.controller.log(`❌ Error loading code: ${error.message}`, 'error');
            this.generateCode();
        }
    }

    close() {
        this.isOpen = false;
        this.stopRequested = false;
        document.getElementById('actionCodeEditor').classList.remove('active');
        this.controller.log(`⚡ Closed Code Editor for: ${this.currentAction}`, 'info');
        this.currentAction = null;
        this.currentAngles = [];
    }
}

// =========================================================
// INITIALIZE
// =========================================================

document.addEventListener('DOMContentLoaded', () => {
    const controller = new RobotController();
    window.robotController = controller;
});
