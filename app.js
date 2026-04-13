// Initialize Lucide Icons
lucide.createIcons();

// DOM Elements
const themeToggleBtn = document.getElementById('theme-toggle');
const body = document.body;
const iconLight = document.getElementById('theme-icon-light');
const iconDark = document.getElementById('theme-icon-dark');
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const uploadBtn = document.querySelector('.upload-btn');
const uploadSection = document.getElementById('upload-section');
const dashboardSection = document.getElementById('dashboard-section');
const addChartBtn = document.getElementById('add-chart-btn');
const resetBtn = document.getElementById('reset-btn');
const summaryCards = document.getElementById('summary-cards');
const chartsContainer = document.getElementById('charts-container');
const promptInput = document.getElementById('chart-prompt-input');
const promptSubmitBtn = document.getElementById('prompt-submit-btn');

// State
let globalData = [];
let chartInstances = {};
let globalColumnStats = [];

// --- Theme Toggle ---
themeToggleBtn.addEventListener('click', () => {
    if (body.classList.contains('dark-theme')) {
        body.classList.replace('dark-theme', 'light-theme');
        iconDark.style.display = 'none';
        iconLight.style.display = 'block';
    } else {
        body.classList.replace('light-theme', 'dark-theme');
        iconLight.style.display = 'none';
        iconDark.style.display = 'block';
    }
    updateChartsTheme();
});

function getThemeColors() {
    const isDark = body.classList.contains('dark-theme');
    return {
        textColor: isDark ? '#ffffff' : '#212529',
        gridColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
        primaryBg: 'rgba(59, 130, 246, 0.6)',
        primaryBorder: '#3b82f6',
        secondaryBg: 'rgba(14, 165, 233, 0.6)',
        secondaryBorder: '#0ea5e9',
        pieColors: [
            '#2563eb', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
            '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1',
            '#14b8a6', '#f43f5e', '#eab308', '#a855f7', '#0ea5e9',
            '#4ade80', '#fb7185', '#fdba74', '#818cf8', '#34d399'
        ]
    };
}

function updateChartsTheme() {
    const colors = getThemeColors();
    Object.values(chartInstances).forEach(chart => {
        if (chart.options.scales && chart.options.scales.x) {
            chart.options.scales.x.ticks.color = colors.textColor;
            chart.options.scales.y.ticks.color = colors.textColor;
            chart.options.scales.x.grid.color = colors.gridColor;
            chart.options.scales.y.grid.color = colors.gridColor;
        }
        if (chart.options.plugins && chart.options.plugins.legend) {
            chart.options.plugins.legend.labels.color = colors.textColor;
        }
        chart.update();
    });
}

// --- File Upload Logic ---
uploadBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
});
dropZone.addEventListener('click', () => fileInput.click()); // Allow clicking anywhere on dropzone

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, preventDefaults, false);
});

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
});

['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
});

dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    handleFiles(files);
});

fileInput.addEventListener('change', function () {
    handleFiles(this.files);
});

resetBtn.addEventListener('click', () => {
    dashboardSection.classList.add('hidden');
    uploadSection.classList.remove('hidden');
    fileInput.value = '';
    globalData = [];
    Object.values(chartInstances).forEach(chart => chart.destroy());
    chartInstances = {};
    globalColumnStats = [];
    summaryCards.innerHTML = '';
    chartsContainer.innerHTML = '';
    promptInput.value = '';
});

// --- Add Chart Slot Logic ---
addChartBtn.addEventListener('click', () => {
    if (globalColumnStats.length === 0) return;

    let xCol, yCol;
    const numerics = globalColumnStats.filter(c => c.type === 'numeric');
    const categoricals = globalColumnStats.filter(c => c.type !== 'numeric');

    if (numerics.length > 0 && categoricals.length > 0) {
        xCol = categoricals[0].name;
        yCol = numerics[0].name;
    } else if (numerics.length >= 2) {
        xCol = numerics[0].name;
        yCol = numerics[1].name;
    } else if (numerics.length === 1) {
        xCol = numerics[0].name;
        yCol = numerics[0].name;
    } else {
        alert("Not enough numeric data available for a new chart.");
        return;
    }

    const numericColNames = numerics.map(c => c.name);
    const chartId = 'slot-chart-' + Date.now();
    createChartCard(xCol, yCol, chartId, numericColNames, 'bar', true);

    // Re-create icons for new elements
    lucide.createIcons();
});

// --- NLP Prompt Handling ---
promptSubmitBtn.addEventListener('click', () => {
    handleNaturalLanguagePrompt(promptInput.value);
});

promptInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        handleNaturalLanguagePrompt(promptInput.value);
    }
});

function handleNaturalLanguagePrompt(text) {
    if (!text || globalData.length === 0) return;

    const lowerText = text.toLowerCase();

    // Detect type
    let targetType = 'bar';
    if (lowerText.includes('pie')) targetType = 'pie';
    else if (lowerText.includes('line') || lowerText.includes('trend')) targetType = 'line';
    else if (lowerText.includes('donut') || lowerText.includes('doughnut')) targetType = 'doughnut';

    // Detect columns
    let mentionedCols = globalColumnStats.filter(c => lowerText.includes(c.name.toLowerCase()));

    if (mentionedCols.length === 0) {
        alert("I couldn't detect any of your dataset's specific columns in that prompt. Try mentioning exact column names (e.g., 'Sales vs Region').");
        return;
    }

    let xCol, yCol;

    const numerics = mentionedCols.filter(c => c.type === 'numeric');
    const categoricals = mentionedCols.filter(c => c.type !== 'numeric');

    if (numerics.length > 0 && categoricals.length > 0) {
        xCol = categoricals[0].name;
        yCol = numerics[0].name;
    } else if (numerics.length >= 2) {
        xCol = numerics[0].name;
        yCol = numerics[1].name;
    } else if (numerics.length === 1) {
        yCol = numerics[0].name;
        // find a categorical column from ALL columns
        const allCats = globalColumnStats.filter(c => c.type !== 'numeric');
        xCol = allCats.length > 0 ? allCats[0].name : numerics[0].name;
    } else if (categoricals.length > 0) {
        // they only mentioned categorical. Meaningless without a metric, but let's just pick the first numeric
        xCol = categoricals[0].name;
        const allNums = globalColumnStats.filter(c => c.type === 'numeric');
        if (allNums.length > 0) yCol = allNums[0].name;
        else yCol = xCol;
    }

    if (xCol && yCol) {
        const numericColNames = globalColumnStats.filter(c => c.type === 'numeric').map(c => c.name);
        const chartId = 'prompt-chart-' + Date.now();
        createChartCard(xCol, yCol, chartId, numericColNames, targetType, true);
        promptInput.value = ''; // clear input
    }
}

// --- File Handling and Parsing ---
function handleFiles(files) {
    if (files.length === 0) return;
    const file = files[0];
    const fileName = file.name.toLowerCase();

    // Show simple browser loading state by cursor
    document.body.style.cursor = 'wait';

    if (fileName.endsWith('.csv')) {
        parseCSV(file);
    } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
        parseExcel(file);
    } else {
        alert('Unsupported file type. Please upload a .csv or .xlsx file.');
        document.body.style.cursor = 'default';
    }
}

function parseCSV(file) {
    Papa.parse(file, {
        header: true,
        dynamicTyping: false,
        skipEmptyLines: true,
        complete: function (results) {
            document.body.style.cursor = 'default';
            processData(results.data);
        },
        error: function (error) {
            document.body.style.cursor = 'default';
            alert("Error parsing CSV: " + error.message);
        }
    });
}

function parseExcel(file) {
    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array', cellDates: true });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const json = XLSX.utils.sheet_to_json(worksheet, { defval: null, raw: false, dateNF: 'mm/dd/yyyy' });

            document.body.style.cursor = 'default';
            processData(json);
        } catch (error) {
            document.body.style.cursor = 'default';
            alert("Error parsing Excel file: " + error.message);
        }
    };
    reader.readAsArrayBuffer(file);
}

// --- Data Analysis and Dashboard Generation ---
function processData(data) {
    if (!data || data.length === 0) {
        alert("The uploaded file contains no data.");
        return;
    }

    globalData = data;
    const columns = Object.keys(data[0]);
    globalColumnStats = analyzeColumns(columns, data);

    generateDashboard(globalColumnStats);
}

function analyzeColumns(columns, data) {
    return columns.map(col => {
        let numericCount = 0;
        let stringCount = 0;
        let dateCount = 0;
        let nullCount = 0;
        let uniqueValues = new Set();

        // Sample up to 1000 rows for performance
        const sampleSize = Math.min(data.length, 1000);
        const dateRegex = /^(\d{1,4}[-\/]\d{1,2}[-\/]\d{1,4}|\d{1,2}[-\/]\d{1,2}[-\/]\d{1,4})/;

        let prefix = '';
        let suffix = '';
        let hasCommas = false;
        let maxDecimals = 0;

        for (let i = 0; i < sampleSize; i++) {
            const val = data[i][col];
            if (val === null || val === undefined || val === '') {
                nullCount++;
            } else if (val instanceof Date) {
                dateCount++;
            } else if (typeof val === 'string' && dateRegex.test(val) && !isNaN(Date.parse(val))) {
                dateCount++;
            } else {
                const strVal = String(val).trim();
                const cleaned = strVal.replace(/[$, €£%]/g, '');
                const num = Number(cleaned);

                if (!isNaN(num) && cleaned !== '') {
                    numericCount++;

                    if (strVal.includes(',')) hasCommas = true;

                    const matchPrefix = strVal.match(/^[^\d.\- ]+/);
                    if (matchPrefix && !prefix) prefix = matchPrefix[0].trim();

                    const matchSuffix = strVal.match(/[^\d. ]+$/);
                    if (matchSuffix && !suffix) suffix = matchSuffix[0].trim();

                    const parts = cleaned.split('.');
                    if (parts.length > 1) {
                        maxDecimals = Math.max(maxDecimals, parts[1].length);
                    }
                } else {
                    stringCount++;
                }
            }
            if (val !== null && val !== undefined) {
                uniqueValues.add(val);
            }
        }

        let type = 'categorical';
        if (dateCount > stringCount && dateCount > numericCount) {
            type = 'date';
        } else if (numericCount > stringCount) {
            type = 'numeric';
        }

        return {
            name: col,
            type: type,
            uniqueCount: uniqueValues.size,
            isUnique: uniqueValues.size === (sampleSize - nullCount),
            format: { prefix, suffix, hasCommas, maxDecimals }
        };
    });
}

function generateDashboard(columns) {
    uploadSection.classList.add('hidden');
    dashboardSection.classList.remove('hidden');

    summaryCards.innerHTML = '';
    chartsContainer.innerHTML = '';

    const numericCols = columns.filter(c => c.type === 'numeric');
    const categoricalCols = columns.filter(c => c.type === 'categorical' && c.uniqueCount > 1 && c.uniqueCount < 100);
    const dateCols = columns.filter(c => c.type === 'date');

    // 1. Generate Summary Cards (up to 4 numeric columns)
    const limitedNumeric = numericCols.slice(0, 4);
    limitedNumeric.forEach((col, idx) => {
        const cardHTML = `
            <div class="stat-card">
                <div class="stat-header">
                    <div class="stat-title" style="display:flex; align-items:center; gap: 8px;">
                        <span>${col.name}</span>
                        <select class="chart-select stat-select" data-col="${col.name}" data-idx="${idx}" style="padding: 2px 6px;">
                            <option value="sum">Sum</option>
                            <option value="mean">Mean</option>
                            <option value="median">Median</option>
                            <option value="mode">Mode</option>
                            <option value="min">Min</option>
                            <option value="max">Max</option>
                        </select>
                    </div>
                    <div class="stat-icon"><i data-lucide="hash"></i></div>
                </div>
                <div class="stat-value" id="stat-val-${idx}"></div>
            </div>
        `;
        summaryCards.insertAdjacentHTML('beforeend', cardHTML);
        updateStatCard(col.name, 'sum', idx);
    });

    document.querySelectorAll('.stat-select').forEach(select => {
        select.addEventListener('change', (e) => {
            updateStatCard(e.target.dataset.col, e.target.value, e.target.dataset.idx);
        });
    });

    lucide.createIcons();

    // 2. Generate Chart Combinations
    if (dateCols.length > 0 && numericCols.length > 0) {
        // Default line charts for dates first
        dateCols.slice(0, 2).forEach((dCol, index) => {
            const defaultNumCol = numericCols[0];
            createChartCard(dCol.name, defaultNumCol.name, `chart-date-${index}`, numericCols.map(c => c.name), 'line');
        });

        if (categoricalCols.length > 0) {
            createChartCard(categoricalCols[0].name, numericCols[0].name, `chart-cat-0`, numericCols.map(c => c.name), 'bar');
        }
    } else if (categoricalCols.length > 0 && numericCols.length > 0) {
        // Create one chart per categorical column showing the first numeric column
        categoricalCols.slice(0, 4).forEach((catCol, index) => {
            const defaultNumCol = numericCols[0];
            createChartCard(catCol.name, defaultNumCol.name, `chart-${index}`, numericCols.map(c => c.name));
        });
    } else if (numericCols.length >= 2) {
        // Scatter / Line plotting logic for just numeric columns
        const xCol = numericCols[0];
        const yCols = numericCols.slice(1, 4);

        yCols.forEach((yCol, index) => {
            createChartCard(xCol.name, yCol.name, `chart-${index}`, numericCols.map(c => c.name));
        });
    } else {
        const noDataHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">Not enough variable data points to generate meaningful charts automatically.</p>`;
        chartsContainer.innerHTML = noDataHTML;
    }
}

function updateStatCard(colName, type, idx) {
    const colStat = globalColumnStats.find(c => c.name === colName);
    if (!colStat) return;

    let rawVals = globalData.map(row => {
        let raw = row[colName];
        if (typeof raw === 'string') raw = raw.replace(/[$, €£%]/g, '');
        return Number(raw);
    }).filter(v => !isNaN(v));

    if (rawVals.length === 0) return;

    let res = 0;
    if (type === 'sum') {
        res = rawVals.reduce((acc, v) => acc + v, 0);
    } else if (type === 'min') {
        res = Math.min(...rawVals);
    } else if (type === 'max') {
        res = Math.max(...rawVals);
    } else if (type === 'mean') {
        res = rawVals.reduce((acc, v) => acc + v, 0) / rawVals.length;
    } else if (type === 'median') {
        rawVals.sort((a, b) => a - b);
        const mid = Math.floor(rawVals.length / 2);
        res = rawVals.length % 2 !== 0 ? rawVals[mid] : (rawVals[mid - 1] + rawVals[mid]) / 2;
    } else if (type === 'mode') {
        const counts = {};
        rawVals.forEach(v => counts[v] = (counts[v] || 0) + 1);
        let maxCount = 0;
        let mode = rawVals[0];
        for (let k in counts) {
            if (counts[k] > maxCount) {
                maxCount = counts[k];
                mode = Number(k);
            }
        }
        res = mode;
    }

    let displayValue = res.toLocaleString(undefined, {
        minimumFractionDigits: colStat.format.maxDecimals,
        maximumFractionDigits: colStat.format.maxDecimals
    });

    displayValue = `${colStat.format.prefix}${displayValue}${colStat.format.suffix}`;

    const valEl = document.getElementById(`stat-val-${idx}`);
    if (valEl) valEl.innerText = displayValue;
}

function createChartCard(xColName, initialYColName, chartId, availableNumericCols, initialChartType = 'bar', prepend = false) {
    const card = document.createElement('div');
    card.className = 'chart-card';

    const metricOptions = availableNumericCols.map(col =>
        `<option value="${col}" ${col === initialYColName ? 'selected' : ''}>${col}</option>`
    ).join('');

    card.innerHTML = `
        <div class="chart-header">
            <h3 class="chart-title">Analysis of ${xColName}</h3>
            <div class="chart-controls">
                <select class="chart-select y-axis-select">
                    ${metricOptions}
                </select>
                <select class="chart-select type-select">
                    <option value="bar" ${initialChartType === 'bar' ? 'selected' : ''}>Bar Chart</option>
                    <option value="line" ${initialChartType === 'line' ? 'selected' : ''}>Line Graph</option>
                    <option value="pie" ${initialChartType === 'pie' ? 'selected' : ''}>Pie Chart</option>
                    <option value="doughnut" ${initialChartType === 'doughnut' ? 'selected' : ''}>Donut Chart</option>
                </select>
                <button class="icon-btn delete-chart-btn" title="Delete Chart" style="width: 34px; height: 34px; margin-left: 0.5rem; background: transparent; border: 1px solid var(--border-color);">
                    <i data-lucide="trash-2" style="width: 18px; height: 18px; color: #ef4444;"></i>
                </button>
            </div>
        </div>
        <div class="chart-body">
            <canvas id="${chartId}"></canvas>
        </div>
    `;

    if (prepend && chartsContainer.firstChild) {
        chartsContainer.insertBefore(card, chartsContainer.firstChild);
    } else {
        chartsContainer.appendChild(card);
    }

    const ySelect = card.querySelector('.y-axis-select');
    const typeSelect = card.querySelector('.type-select');
    const ctx = document.getElementById(chartId).getContext('2d');

    // Render initial chart
    renderChart(ctx, chartId, xColName, initialYColName, initialChartType);

    // Listeners for selectors
    ySelect.addEventListener('change', (e) => {
        renderChart(ctx, chartId, xColName, e.target.value, typeSelect.value);
    });

    typeSelect.addEventListener('change', (e) => {
        renderChart(ctx, chartId, xColName, ySelect.value, e.target.value);
    });

    const deleteBtn = card.querySelector('.delete-chart-btn');
    deleteBtn.addEventListener('click', () => {
        if (chartInstances[chartId]) {
            chartInstances[chartId].destroy();
            delete chartInstances[chartId];
        }
        card.remove();
    });

    // Ensure the trash icon and any other icons inside the new card are rendered
    lucide.createIcons();
}

function renderChart(ctx, chartId, xCol, yCol, type) {
    if (chartInstances[chartId]) {
        chartInstances[chartId].destroy();
    }

    // Aggregate Data
    let aggregated = {};
    const colStat = globalColumnStats.find(c => c.name === xCol);
    const isDate = colStat && colStat.type === 'date';

    globalData.forEach(row => {
        let xVal = row[xCol];
        if (isDate && xVal) {
            const d = new Date(xVal);
            if (!isNaN(d)) {
                xVal = d.toLocaleDateString();
            }
        }
        xVal = xVal || 'Unknown';

        let rawY = row[yCol];
        if (typeof rawY === 'string') rawY = rawY.replace(/[$, €£%]/g, '');
        const yVal = Number(rawY) || 0;

        if (!aggregated[xVal]) {
            aggregated[xVal] = 0;
        }
        aggregated[xVal] += yVal;
    });

    let sortedKeys;
    if (isDate) {
        // Chronological sort
        sortedKeys = Object.keys(aggregated).sort((a, b) => {
            if (a === 'Unknown') return 1;
            if (b === 'Unknown') return -1;
            return new Date(a).getTime() - new Date(b).getTime();
        }).slice(0, 100); // Allow more points for timeseries than categorical top 20
    } else {
        // Top 20 items by value to avoid messy charts
        sortedKeys = Object.keys(aggregated).sort((a, b) => aggregated[b] - aggregated[a]).slice(0, 20);
    }

    const labels = sortedKeys;
    const dataPoints = sortedKeys.map(k => aggregated[k]);

    const colors = getThemeColors();
    const yColStat = globalColumnStats.find(c => c.name === yCol);

    const formatNum = (val) => {
        if (!yColStat || yColStat.type !== 'numeric') return val;
        let s = val.toLocaleString(undefined, {
            minimumFractionDigits: yColStat.format.maxDecimals,
            maximumFractionDigits: yColStat.format.maxDecimals
        });
        return `${yColStat.format.prefix}${s}${yColStat.format.suffix}`;
    };

    let dataset = {
        label: `${yCol} by ${xCol}`,
        data: dataPoints,
        backgroundColor: type === 'pie' || type === 'doughnut' ? colors.pieColors : colors.primaryBg,
        borderColor: type === 'pie' || type === 'doughnut' ? colors.pieColors : colors.primaryBorder,
        borderWidth: 1,
        tension: 0.3,
        fill: type === 'line' ? { target: 'origin', above: 'rgba(124, 58, 237, 0.2)' } : false
    };

    const config = {
        type: type,
        data: {
            labels: labels,
            datasets: [dataset]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: colors.textColor }
                },
                title: { display: false },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            let label = context.dataset.label || '';
                            if (label) {
                                label += ': ';
                            }
                            if (context.parsed.y !== null) {
                                label += formatNum(context.parsed.y);
                            } else if (context.parsed !== null && type === 'pie' || type === 'doughnut') {
                                label += formatNum(context.parsed);
                            }
                            return label;
                        }
                    }
                }
            }
        }
    };

    // Add grid lines configuration only for bar/line charts
    if (type === 'bar' || type === 'line') {
        config.options.scales = {
            x: {
                ticks: { color: colors.textColor },
                grid: { color: colors.gridColor }
            },
            y: {
                ticks: {
                    color: colors.textColor,
                    callback: function (value, index, values) {
                        return formatNum(value);
                    }
                },
                grid: { color: colors.gridColor },
                beginAtZero: true
            }
        };
    }

    chartInstances[chartId] = new Chart(ctx, config);
}
