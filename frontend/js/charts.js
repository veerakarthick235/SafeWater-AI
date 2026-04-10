/**
 * SafeWater AI — Custom Canvas Charts
 * Zero-dependency chart rendering for gauges, bars, pies, and lines.
 */

const Charts = {

    // Color palette
    colors: {
        safe: '#00e676',
        unsafe: '#ff5252',
        warning: '#ffab40',
        accent: '#00d4ff',
        accentAlt: '#00b894',
        bg: '#141b2d',
        border: 'rgba(255,255,255,0.08)',
        text: '#8892a4',
        textLight: '#e8ecf4',
        low: '#00e676',
        medium: '#ffab40',
        high: '#ff5252',
        critical: '#ff1744'
    },

    /**
     * Draw a confidence gauge (radial arc)
     */
    drawGauge(canvasId, value, label, color) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const size = Math.min(canvas.parentElement.clientWidth, 240);
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        canvas.style.width = size + 'px';
        canvas.style.height = size + 'px';
        ctx.scale(dpr, dpr);

        const cx = size / 2;
        const cy = size / 2;
        const radius = size * 0.38;
        const lineWidth = size * 0.08;
        const startAngle = 0.75 * Math.PI;
        const endAngle = 2.25 * Math.PI;
        const range = endAngle - startAngle;

        // Background arc
        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Animated fill arc
        const fillEnd = startAngle + range * Math.min(value, 1);
        const gradient = ctx.createLinearGradient(0, 0, size, size);
        gradient.addColorStop(0, color || this.colors.accent);
        gradient.addColorStop(1, color === this.colors.safe ? this.colors.accentAlt : (color || this.colors.accentAlt));

        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle, fillEnd);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Center text
        ctx.fillStyle = this.colors.textLight;
        ctx.font = `800 ${size * 0.18}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.round(value * 100)}%`, cx, cy - 4);

        ctx.fillStyle = this.colors.text;
        ctx.font = `500 ${size * 0.07}px Inter, sans-serif`;
        ctx.fillText(label || 'Confidence', cx, cy + size * 0.12);
    },

    /**
     * Draw a horizontal bar chart (parameter breakdown)
     */
    drawParamBars(canvasId, params) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.parentElement.clientWidth - 48;
        const barHeight = 26;
        const gap = 12;
        const labelWidth = 140;
        const h = params.length * (barHeight + gap) + 40;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        ctx.scale(dpr, dpr);

        params.forEach((p, i) => {
            const y = i * (barHeight + gap) + 20;
            const barW = w - labelWidth - 80;

            // Label
            ctx.fillStyle = this.colors.text;
            ctx.font = '500 12px Inter, sans-serif';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.name, labelWidth - 10, y + barHeight / 2);

            // Background bar
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            this._roundRect(ctx, labelWidth, y, barW, barHeight, 4);

            // Fill bar
            const pct = Math.min(p.value / (p.max || 1), 1);
            const fillW = barW * pct;
            ctx.fillStyle = p.safe ? this.colors.safe : this.colors.unsafe;
            ctx.globalAlpha = 0.8;
            this._roundRect(ctx, labelWidth, y, fillW, barHeight, 4);
            ctx.globalAlpha = 1;

            // WHO threshold marker
            if (p.whoMax) {
                const threshX = labelWidth + barW * Math.min(p.whoMax / (p.max || 1), 1);
                ctx.strokeStyle = this.colors.warning;
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.moveTo(threshX, y - 2);
                ctx.lineTo(threshX, y + barHeight + 2);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            // Value text
            ctx.fillStyle = this.colors.textLight;
            ctx.font = '600 12px Inter, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(p.valueText || p.value.toFixed(1), labelWidth + barW + 8, y + barHeight / 2);
        });
    },

    /**
     * Draw a pie/donut chart
     */
    drawPie(canvasId, data) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const size = Math.min(canvas.parentElement.clientWidth - 48, 280);
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        canvas.style.width = size + 'px';
        canvas.style.height = size + 'px';
        ctx.scale(dpr, dpr);

        const cx = size / 2;
        const cy = size / 2;
        const radius = size * 0.35;
        const innerRadius = radius * 0.6;
        const total = data.reduce((sum, d) => sum + d.value, 0);

        if (total === 0) {
            ctx.fillStyle = this.colors.text;
            ctx.font = '500 14px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('No data', cx, cy);
            return;
        }

        let startAngle = -Math.PI / 2;

        data.forEach((d, i) => {
            const sliceAngle = (d.value / total) * 2 * Math.PI;
            const endAngle = startAngle + sliceAngle;

            ctx.beginPath();
            ctx.arc(cx, cy, radius, startAngle, endAngle);
            ctx.arc(cx, cy, innerRadius, endAngle, startAngle, true);
            ctx.closePath();
            ctx.fillStyle = d.color;
            ctx.fill();

            // Label
            if (d.value > 0) {
                const midAngle = startAngle + sliceAngle / 2;
                const labelR = radius + 20;
                const lx = cx + Math.cos(midAngle) * labelR;
                const ly = cy + Math.sin(midAngle) * labelR;
                ctx.fillStyle = this.colors.textLight;
                ctx.font = '600 12px Inter, sans-serif';
                ctx.textAlign = midAngle > Math.PI / 2 && midAngle < 1.5 * Math.PI ? 'right' : 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(`${d.label} (${d.value})`, lx, ly);
            }

            startAngle = endAngle;
        });

        // Center text
        ctx.fillStyle = this.colors.textLight;
        ctx.font = '800 22px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(total, cx, cy - 6);
        ctx.fillStyle = this.colors.text;
        ctx.font = '500 11px Inter, sans-serif';
        ctx.fillText('Total', cx, cy + 14);
    },

    /**
     * Draw a vertical bar chart
     */
    drawBars(canvasId, data) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.parentElement.clientWidth - 48;
        const h = 250;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        ctx.scale(dpr, dpr);

        const padding = { top: 20, right: 20, bottom: 40, left: 40 };
        const chartW = w - padding.left - padding.right;
        const chartH = h - padding.top - padding.bottom;
        const maxVal = Math.max(...data.map(d => d.value), 1);
        const barWidth = Math.min(chartW / data.length * 0.6, 50);
        const gap = (chartW - barWidth * data.length) / (data.length + 1);

        // Grid lines
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = padding.top + chartH - (chartH / 4 * i);
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(w - padding.right, y);
            ctx.stroke();

            ctx.fillStyle = this.colors.text;
            ctx.font = '500 10px Inter, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(Math.round(maxVal / 4 * i), padding.left - 6, y + 3);
        }

        // Bars
        data.forEach((d, i) => {
            const x = padding.left + gap + i * (barWidth + gap);
            const barH = (d.value / maxVal) * chartH;
            const y = padding.top + chartH - barH;

            const gradient = ctx.createLinearGradient(x, y, x, y + barH);
            gradient.addColorStop(0, d.color);
            gradient.addColorStop(1, d.color + '40');
            ctx.fillStyle = gradient;
            this._roundRect(ctx, x, y, barWidth, barH, 4);

            // Label
            ctx.fillStyle = this.colors.text;
            ctx.font = '500 11px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(d.label, x + barWidth / 2, h - padding.bottom + 16);

            // Value on top
            ctx.fillStyle = this.colors.textLight;
            ctx.font = '600 11px Inter, sans-serif';
            ctx.fillText(d.value, x + barWidth / 2, y - 6);
        });
    },

    /**
     * Draw a line chart
     */
    drawLine(canvasId, data, label) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.parentElement.clientWidth - 48;
        const h = 250;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        ctx.scale(dpr, dpr);

        if (!data || data.length === 0) {
            ctx.fillStyle = this.colors.text;
            ctx.font = '500 14px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('No data available', w / 2, h / 2);
            return;
        }

        const padding = { top: 20, right: 20, bottom: 40, left: 50 };
        const chartW = w - padding.left - padding.right;
        const chartH = h - padding.top - padding.bottom;
        const maxVal = Math.max(...data.map(d => d.value), 1);
        const minVal = Math.min(...data.map(d => d.value), 0);
        const range = maxVal - minVal || 1;

        // Grid
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = padding.top + chartH - (chartH / 4 * i);
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(w - padding.right, y);
            ctx.stroke();

            const val = minVal + (range / 4 * i);
            ctx.fillStyle = this.colors.text;
            ctx.font = '500 10px Inter, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(val.toFixed(val < 1 ? 2 : 0), padding.left - 6, y + 3);
        }

        // Line
        const stepX = data.length > 1 ? chartW / (data.length - 1) : chartW;
        const gradient = ctx.createLinearGradient(0, padding.top, 0, h - padding.bottom);
        gradient.addColorStop(0, this.colors.accent + '30');
        gradient.addColorStop(1, 'transparent');

        // Fill area
        ctx.beginPath();
        ctx.moveTo(padding.left, padding.top + chartH);
        data.forEach((d, i) => {
            const x = padding.left + i * stepX;
            const y = padding.top + chartH - ((d.value - minVal) / range * chartH);
            ctx.lineTo(x, y);
        });
        ctx.lineTo(padding.left + (data.length - 1) * stepX, padding.top + chartH);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();

        // Line stroke
        ctx.beginPath();
        data.forEach((d, i) => {
            const x = padding.left + i * stepX;
            const y = padding.top + chartH - ((d.value - minVal) / range * chartH);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = this.colors.accent;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Dots
        data.forEach((d, i) => {
            const x = padding.left + i * stepX;
            const y = padding.top + chartH - ((d.value - minVal) / range * chartH);
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fillStyle = this.colors.accent;
            ctx.fill();
            ctx.strokeStyle = this.colors.bg;
            ctx.lineWidth = 2;
            ctx.stroke();
        });

        // X labels
        const labelStep = Math.max(1, Math.floor(data.length / 8));
        data.forEach((d, i) => {
            if (i % labelStep === 0 || i === data.length - 1) {
                const x = padding.left + i * stepX;
                ctx.fillStyle = this.colors.text;
                ctx.font = '500 10px Inter, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(d.label || `#${i + 1}`, x, h - padding.bottom + 16);
            }
        });
    },

    // Utility: rounded rectangle
    _roundRect(ctx, x, y, w, h, r) {
        if (w <= 0 || h <= 0) return;
        r = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fill();
    }
};
