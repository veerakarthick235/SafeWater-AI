/**
 * SafeWater AI — Core Application Logic
 * View routing, API integration, DOM rendering, and state management.
 */

const API_BASE = '';

const App = {
    currentView: 'dashboard',
    lastResult: null,
    history: [],

    // ── Initialization ─────────────────────────────────────────────
    init() {
        this.bindNavigation();
        this.bindMobileMenu();
        this.syncSliders();
        this.loadDashboard();

        // Handle hash navigation
        const hash = window.location.hash.replace('#', '');
        if (hash && document.getElementById(`view-${hash}`)) {
            this.navigateTo(hash);
        }

        window.addEventListener('hashchange', () => {
            const h = window.location.hash.replace('#', '');
            if (h && h !== this.currentView) this.navigateTo(h);
        });
    },

    // ── Navigation ─────────────────────────────────────────────────
    bindNavigation() {
        document.querySelectorAll('.nav-item[data-view]').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                this.navigateTo(item.dataset.view);
                this.closeMobileMenu();
            });
        });
    },

    navigateTo(viewId) {
        // Hide all views
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

        // Show target
        const view = document.getElementById(`view-${viewId}`);
        const nav = document.querySelector(`.nav-item[data-view="${viewId}"]`);
        if (view) view.classList.add('active');
        if (nav) nav.classList.add('active');

        // Update header
        const titles = {
            dashboard: 'Dashboard',
            predict: 'New Prediction',
            results: 'Analysis Results',
            history: 'Prediction History',
            analytics: 'Analytics'
        };
        document.getElementById('page-title').textContent = titles[viewId] || viewId;
        document.getElementById('page-breadcrumb').textContent = `SafeWater AI / ${titles[viewId] || viewId}`;

        this.currentView = viewId;
        window.location.hash = viewId;

        // Trigger view-specific loads
        if (viewId === 'dashboard') this.loadDashboard();
        if (viewId === 'history') this.refreshHistory();
        if (viewId === 'analytics') this.loadAnalytics();
    },

    // ── Mobile Menu ────────────────────────────────────────────────
    bindMobileMenu() {
        const toggle = document.getElementById('mobile-toggle');
        const overlay = document.getElementById('mobile-overlay');
        toggle?.addEventListener('click', () => this.openMobileMenu());
        overlay?.addEventListener('click', () => this.closeMobileMenu());
    },

    openMobileMenu() {
        document.getElementById('sidebar')?.classList.add('open');
        document.getElementById('mobile-overlay')?.classList.add('show');
    },

    closeMobileMenu() {
        document.getElementById('sidebar')?.classList.remove('open');
        document.getElementById('mobile-overlay')?.classList.remove('show');
    },

    // ── Slider Sync ────────────────────────────────────────────────
    syncSliders() {
        document.querySelectorAll('.form-group input[type="range"]').forEach(slider => {
            const numInput = slider.previousElementSibling;
            if (numInput && numInput.type === 'number') {
                numInput.addEventListener('input', () => {
                    slider.value = numInput.value || 0;
                });
            }
        });
    },

    // ── API Calls ──────────────────────────────────────────────────
    async apiCall(endpoint, options = {}) {
        try {
            const response = await fetch(`${API_BASE}${endpoint}`, {
                headers: { 'Content-Type': 'application/json' },
                ...options
            });
            if (!response.ok) {
                const err = await response.json().catch(() => ({ detail: response.statusText }));
                throw new Error(err.detail || `HTTP ${response.status}`);
            }
            return await response.json();
        } catch (err) {
            if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
                throw new Error('Cannot connect to server. Is the backend running?');
            }
            throw err;
        }
    },

    // ── Dashboard ──────────────────────────────────────────────────
    async loadDashboard() {
        try {
            const stats = await this.apiCall('/api/stats');
            document.getElementById('stat-total').textContent = stats.total_predictions;
            document.getElementById('stat-safe').textContent = stats.safe_count;
            document.getElementById('stat-unsafe').textContent = stats.unsafe_count;
            document.getElementById('stat-accuracy').textContent =
                stats.model_accuracy ? `${(stats.model_accuracy * 100).toFixed(1)}%` : '—';

            // Recent predictions
            const history = await this.apiCall('/api/history?limit=5');
            this.renderDashboardRecent(history.predictions);
        } catch (e) {
            console.warn('Dashboard load:', e.message);
        }
    },

    renderDashboardRecent(predictions) {
        const container = document.getElementById('dashboard-recent');
        if (!predictions || predictions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🧪</div>
                    <h3>No predictions yet</h3>
                    <p>Start your first water quality analysis to see results here.</p>
                </div>`;
            return;
        }

        let html = '<div class="table-container"><table class="data-table"><thead><tr>';
        html += '<th>ID</th><th>Time</th><th>Verdict</th><th>Confidence</th><th>Risk</th><th>Violations</th>';
        html += '</tr></thead><tbody>';

        predictions.forEach(p => {
            const time = new Date(p.timestamp).toLocaleTimeString();
            const verdictClass = p.verdict === 'Safe' ? 'safe' : 'unsafe';
            html += `<tr>
                <td style="font-family:monospace;color:var(--text-muted)">${p.id}</td>
                <td>${time}</td>
                <td><span class="badge ${verdictClass}">${p.verdict === 'Safe' ? '✅' : '⚠️'} ${p.verdict}</span></td>
                <td>${(p.confidence * 100).toFixed(1)}%</td>
                <td><span class="badge ${p.risk_level}">${p.risk_level}</span></td>
                <td>${p.violations}</td>
            </tr>`;
        });

        html += '</tbody></table></div>';
        container.innerHTML = html;
    },

    // ── Prediction ─────────────────────────────────────────────────
    async handlePredict(event) {
        event.preventDefault();

        const form = document.getElementById('predict-form');
        const formData = new FormData(form);
        const params = {};
        for (const [key, value] of formData.entries()) {
            params[key] = parseFloat(value);
            if (isNaN(params[key])) {
                this.showToast(`Invalid value for ${key}`, 'error');
                return false;
            }
        }

        // Show loading
        this.showLoading(true);
        const submitBtn = document.getElementById('predict-submit-btn');
        submitBtn.disabled = true;

        try {
            const result = await this.apiCall('/api/predict', {
                method: 'POST',
                body: JSON.stringify(params)
            });

            this.lastResult = result;
            this.renderResults(result);
            this.navigateTo('results');
            this.showToast(
                result.final_verdict === 'Safe'
                    ? '✅ Water is predicted SAFE to drink'
                    : '⚠️ Water is predicted UNSAFE — see details',
                result.final_verdict === 'Safe' ? 'success' : 'error'
            );
        } catch (err) {
            this.showToast(err.message, 'error');
        } finally {
            this.showLoading(false);
            submitBtn.disabled = false;
        }

        return false;
    },

    // ── Results Rendering ──────────────────────────────────────────
    renderResults(result) {
        const container = document.getElementById('results-content');
        const isSafe = result.final_verdict === 'Safe';
        const verdictClass = isSafe ? 'safe' : 'unsafe';

        let html = '<div class="result-container">';

        // Verdict Card
        html += `
        <div class="verdict-card ${verdictClass}">
            <div class="verdict-icon">${isSafe ? '✅' : '⚠️'}</div>
            <div class="verdict-label">${result.final_verdict}</div>
            <div class="verdict-meta">
                <span>🎯 Confidence: <strong>${(result.confidence * 100).toFixed(1)}%</strong></span>
                <span>🔬 Consensus: <strong>${result.consensus}</strong></span>
                <span>📊 Risk: <strong class="badge ${result.risk_level}">${result.risk_level}</strong></span>
                <span>⏱️ ${result.processing_time_ms}ms</span>
            </div>
            <div class="consensus-note">${result.consensus_note}</div>
        </div>`;

        // Confidence Gauge + Engine Comparison
        html += `
        <div class="chart-grid mb-3">
            <div class="chart-card">
                <div class="card-header"><h3>Confidence Gauge</h3></div>
                <div class="gauge-container">
                    <canvas id="result-gauge" width="220" height="220"></canvas>
                </div>
            </div>
            <div class="chart-card">
                <div class="card-header"><h3>Engine Comparison</h3></div>
                <div style="display:flex;gap:16px;flex-wrap:wrap;padding:16px 0">
                    <div class="stat-card" style="flex:1;min-width:140px">
                        <div class="stat-icon">🤖</div>
                        <div class="stat-value" style="font-size:20px">${result.ml_result.label}</div>
                        <div class="stat-label">ML Prediction (${(result.ml_result.confidence * 100).toFixed(0)}%)</div>
                    </div>
                    <div class="stat-card" style="flex:1;min-width:140px">
                        <div class="stat-icon">📏</div>
                        <div class="stat-value" style="font-size:20px">${result.who_result.verdict}</div>
                        <div class="stat-label">WHO Validation (${result.who_result.passed_parameters}/${result.who_result.total_parameters} pass)</div>
                    </div>
                </div>
            </div>
        </div>`;

        // Parameter Breakdown
        html += `<div class="card mb-3">
            <div class="card-header">
                <h3>Parameter Breakdown</h3>
                <span class="card-badge" style="background:${isSafe ? 'var(--safe-bg)' : 'var(--unsafe-bg)'};color:${isSafe ? 'var(--safe)' : 'var(--unsafe)'};border:1px solid ${isSafe ? 'rgba(0,230,118,0.2)' : 'rgba(255,82,82,0.2)'}">
                    ${result.who_result.passed_parameters}/${result.who_result.total_parameters} Within WHO Limits
                </span>
            </div>
            <div class="params-grid">`;

        const paramNames = {
            ph: 'pH Level', hardness: 'Hardness', solids: 'Total Dissolved Solids',
            chloramines: 'Chloramines', sulfate: 'Sulfate', conductivity: 'Conductivity',
            organic_carbon: 'Organic Carbon', trihalomethanes: 'Trihalomethanes', turbidity: 'Turbidity'
        };

        for (const [key, data] of Object.entries(result.parameter_breakdown)) {
            const status = data.is_safe ? 'pass' : 'fail';
            const barPct = data.range_position !== undefined ? Math.min(data.range_position * 100, 100) : 50;
            const barColor = data.is_safe ? 'safe' : 'unsafe';

            html += `
            <div class="param-card ${status}">
                <div class="param-card-header">
                    <span class="param-name">${data.name || paramNames[key] || key}</span>
                    <span class="param-status ${status}">${data.is_safe ? '✓ Pass' : '✗ Fail'}</span>
                </div>
                <div class="param-value">${data.value !== undefined ? data.value : '—'} <span style="font-size:12px;color:var(--text-muted)">${data.unit || ''}</span></div>
                <div class="param-bar-track">
                    <div class="param-bar-fill ${barColor}" style="width:${barPct}%"></div>
                </div>
                <div class="param-limits">
                    <span>Min: ${data.who_min !== undefined ? data.who_min : '—'}</span>
                    <span>Max: ${data.who_max !== undefined ? data.who_max : '—'}</span>
                </div>
                <div class="param-message">${data.message || ''}</div>
                ${data.risk ? `<div class="param-message text-unsafe" style="margin-top:4px">⚠️ ${data.risk}</div>` : ''}
            </div>`;
        }

        html += '</div></div>';

        // Recommendations
        if (result.recommendations && result.recommendations.length > 0) {
            html += `<div class="card mb-3">
                <div class="card-header"><h3>Recommendations</h3></div>
                <ul class="recommendations-list">`;
            result.recommendations.forEach(rec => {
                html += `<li>${rec}</li>`;
            });
            html += '</ul></div>';
        }

        // Action buttons
        html += `<div class="flex gap-2 mt-2">
            <button class="btn btn-primary" onclick="App.navigateTo('predict')">🔬 New Prediction</button>
            <button class="btn btn-secondary" onclick="App.navigateTo('history')">🕐 View History</button>
        </div>`;

        html += '</div>';
        container.innerHTML = html;

        // Draw gauge after DOM update
        setTimeout(() => {
            Charts.drawGauge(
                'result-gauge',
                result.confidence,
                'Confidence',
                isSafe ? Charts.colors.safe : Charts.colors.unsafe
            );
        }, 100);
    },

    // ── History ────────────────────────────────────────────────────
    async refreshHistory() {
        try {
            const data = await this.apiCall('/api/history?limit=100');
            this.history = data.predictions || [];
            this.renderHistory(this.history);
        } catch (e) {
            console.warn('History load:', e.message);
        }
    },

    renderHistory(predictions) {
        const container = document.getElementById('history-content');
        if (!predictions || predictions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🕐</div>
                    <h3>No history yet</h3>
                    <p>Predictions will appear here as you analyze water samples.</p>
                </div>`;
            return;
        }

        let html = '<div class="table-container"><table class="data-table"><thead><tr>';
        html += '<th>ID</th><th>Timestamp</th><th>pH</th><th>Hardness</th><th>Solids</th><th>Verdict</th><th>Confidence</th><th>Risk</th><th>Violations</th><th>Time (ms)</th>';
        html += '</tr></thead><tbody>';

        predictions.forEach(p => {
            const time = new Date(p.timestamp).toLocaleString();
            const verdictClass = p.verdict === 'Safe' ? 'safe' : 'unsafe';
            html += `<tr>
                <td style="font-family:monospace;color:var(--text-muted)">${p.id}</td>
                <td>${time}</td>
                <td>${p.params?.ph?.toFixed(1) || '—'}</td>
                <td>${p.params?.hardness?.toFixed(0) || '—'}</td>
                <td>${p.params?.solids?.toFixed(0) || '—'}</td>
                <td><span class="badge ${verdictClass}">${p.verdict === 'Safe' ? '✅' : '⚠️'} ${p.verdict}</span></td>
                <td>${(p.confidence * 100).toFixed(1)}%</td>
                <td><span class="badge ${p.risk_level}">${p.risk_level}</span></td>
                <td>${p.violations}</td>
                <td>${p.processing_time_ms?.toFixed(1) || '—'}</td>
            </tr>`;
        });

        html += '</tbody></table></div>';
        container.innerHTML = html;
    },

    async clearHistory() {
        if (!confirm('Clear all prediction history?')) return;
        try {
            await this.apiCall('/api/history', { method: 'DELETE' });
            this.history = [];
            this.renderHistory([]);
            this.showToast('History cleared', 'info');
        } catch (e) {
            this.showToast(e.message, 'error');
        }
    },

    // ── Analytics ──────────────────────────────────────────────────
    async loadAnalytics() {
        try {
            const stats = await this.apiCall('/api/stats');
            const history = await this.apiCall('/api/history?limit=100');

            if (stats.total_predictions === 0) {
                document.getElementById('analytics-charts').classList.add('hidden');
                document.getElementById('analytics-stats').classList.add('hidden');
                document.getElementById('analytics-empty').classList.remove('hidden');
                return;
            }

            document.getElementById('analytics-charts').classList.remove('hidden');
            document.getElementById('analytics-stats').classList.remove('hidden');
            document.getElementById('analytics-empty').classList.add('hidden');

            // Stats cards
            const statsHtml = `
                <div class="stat-card">
                    <div class="stat-icon">📊</div>
                    <div class="stat-value">${stats.total_predictions}</div>
                    <div class="stat-label">Total Analyses</div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon">🎯</div>
                    <div class="stat-value">${(stats.avg_confidence * 100).toFixed(1)}%</div>
                    <div class="stat-label">Avg Confidence</div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon">⚡</div>
                    <div class="stat-value">${stats.avg_processing_time_ms.toFixed(0)}ms</div>
                    <div class="stat-label">Avg Response Time</div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon">${stats.safe_percentage >= 50 ? '😊' : '😟'}</div>
                    <div class="stat-value">${stats.safe_percentage}%</div>
                    <div class="stat-label">Safe Rate</div>
                </div>`;
            document.getElementById('analytics-stats').innerHTML = statsHtml;

            // Charts
            setTimeout(() => {
                // Pie chart
                Charts.drawPie('chart-pie', [
                    { label: 'Safe', value: stats.safe_count, color: Charts.colors.safe },
                    { label: 'Unsafe', value: stats.unsafe_count, color: Charts.colors.unsafe }
                ]);

                // Risk bar chart
                const rd = stats.risk_distribution || {};
                Charts.drawBars('chart-risk', [
                    { label: 'Low', value: rd.low || 0, color: Charts.colors.low },
                    { label: 'Medium', value: rd.medium || 0, color: Charts.colors.medium },
                    { label: 'High', value: rd.high || 0, color: Charts.colors.high },
                    { label: 'Critical', value: rd.critical || 0, color: Charts.colors.critical }
                ]);

                // Confidence line chart
                const preds = (history.predictions || []).slice().reverse();
                Charts.drawLine('chart-confidence', preds.map((p, i) => ({
                    label: `#${i + 1}`,
                    value: p.confidence
                })), 'Confidence');

                // Parameter compliance - compute from history
                this.renderParamCompliance(history.predictions || []);
            }, 200);

        } catch (e) {
            console.warn('Analytics load:', e.message);
        }
    },

    renderParamCompliance(predictions) {
        if (predictions.length === 0) return;

        // For each parameter, count how many times it violated WHO limits
        // We'll use the most recent predictions' params and check against WHO thresholds
        const whoLimits = {
            ph: { min: 6.5, max: 8.5 }, hardness: { min: 50, max: 300 },
            solids: { min: 500, max: 35000 }, chloramines: { min: 1, max: 4 },
            sulfate: { min: 20, max: 250 }, conductivity: { min: 100, max: 600 },
            organic_carbon: { min: 1, max: 15 }, trihalomethanes: { min: 0, max: 80 },
            turbidity: { min: 0, max: 4 }
        };

        const paramNames = {
            ph: 'pH', hardness: 'Hardness', solids: 'TDS',
            chloramines: 'Chlor.', sulfate: 'Sulfate', conductivity: 'Cond.',
            organic_carbon: 'TOC', trihalomethanes: 'THMs', turbidity: 'Turb.'
        };

        const compliance = {};
        Object.keys(whoLimits).forEach(k => { compliance[k] = { pass: 0, fail: 0 }; });

        predictions.forEach(p => {
            if (!p.params) return;
            Object.keys(whoLimits).forEach(key => {
                const val = p.params[key];
                if (val === undefined) return;
                const lim = whoLimits[key];
                if (val >= lim.min && val <= lim.max) compliance[key].pass++;
                else compliance[key].fail++;
            });
        });

        const data = Object.keys(compliance).map(key => {
            const total = compliance[key].pass + compliance[key].fail;
            const pct = total > 0 ? Math.round((compliance[key].pass / total) * 100) : 0;
            return {
                label: paramNames[key] || key,
                value: pct,
                color: pct >= 70 ? Charts.colors.safe : pct >= 40 ? Charts.colors.warning : Charts.colors.unsafe
            };
        });

        Charts.drawBars('chart-params', data);
    },

    // ── Sample Data ────────────────────────────────────────────────
    fillSampleData() {
        const samples = [
            { ph: 7.2, hardness: 196, solids: 18420, chloramines: 3.2, sulfate: 210, conductivity: 385, organic_carbon: 10.6, trihalomethanes: 52, turbidity: 2.8 },
            { ph: 5.1, hardness: 410, solids: 42000, chloramines: 0.3, sulfate: 380, conductivity: 850, organic_carbon: 22, trihalomethanes: 120, turbidity: 7.5 },
            { ph: 8.1, hardness: 150, solids: 12000, chloramines: 2.8, sulfate: 180, conductivity: 320, organic_carbon: 8, trihalomethanes: 45, turbidity: 1.9 }
        ];

        const sample = samples[Math.floor(Math.random() * samples.length)];

        Object.keys(sample).forEach(key => {
            const input = document.getElementById(`input-${key}`);
            if (input) {
                input.value = sample[key];
                // Sync slider
                const slider = input.nextElementSibling;
                if (slider && slider.type === 'range') {
                    slider.value = sample[key];
                }
            }
        });

        this.showToast('Sample data loaded — click Analyze to predict', 'info');
    },

    // ── Loading ────────────────────────────────────────────────────
    showLoading(show) {
        const overlay = document.getElementById('loading-overlay');
        if (show) overlay.classList.add('show');
        else overlay.classList.remove('show');
    },

    // ── Toasts ─────────────────────────────────────────────────────
    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        toast.addEventListener('click', () => toast.remove());
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 4000);
    }
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
