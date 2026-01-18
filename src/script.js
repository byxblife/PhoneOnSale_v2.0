let chart;

const controls = {
    phonePrice: document.getElementById('phonePrice'),
    year1: document.getElementById('year1Depreciation'),
    year2: document.getElementById('year2Depreciation'),
    year3: document.getElementById('year3Depreciation'),
    installments: document.getElementById('installments'),
    // Investment
    enableInvestment: document.getElementById('enableInvestment'),
    downPayment: document.getElementById('downPayment'),
    annualReturn: document.getElementById('annualReturn'),
    // Rate & Baseline
    installmentRate: document.getElementById('installmentRate'),
    showBaseline: document.getElementById('showBaseline'),
    // Manual Payment
    manualPayEnabled: document.getElementById('enableManualMonthlyPay'),
    manualMonthlyPay: document.getElementById('manualMonthlyPay')
};

const displays = {
    year1: document.getElementById('year1Display'),
    year2: document.getElementById('year2Display'),
    year3: document.getElementById('year3Display'),
    installments: document.getElementById('installmentsDisplay'),
    downPayment: document.getElementById('downPaymentDisplay'),
    annualReturn: document.getElementById('annualReturnDisplay')
};

const investmentSettings = document.getElementById('investmentSettings');

// Piecewise depreciation
function calculateDepreciationValue(month, price, y1, y2, y3) {
    if (month <= 12) {
        return price * (1 - y1 / 100 * (month / 12));
    } else if (month <= 24) {
        return price * (1 - y1 / 100) * (1 - y2 / 100 * ((month - 12) / 12));
    }
    return price * (1 - y1 / 100) * (1 - y2 / 100) * (1 - y3 / 100 * ((month - 24) / 12));
}

// Annuity monthly payment logic
function calcMonthlyPayment(price, n, annualRate, manualEnabled, manualValue) {
    if (manualEnabled && manualValue > 0) {
        return manualValue;
    }
    const r = (annualRate / 100) / 12;
    if (r === 0) return price / n;
    return price * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
}

// Cumulative paid
function calculateCumulativePaid(month, monthlyPay, n) {
    return monthlyPay * Math.min(month, n);
}

// Baseline (0% interest)
function calculateCumulativePaidBaseline(month, price, n) {
    return price * (Math.min(month, n) / n);
}

// Investment return
function calculateInvestmentReturn(month, price, downPct, annualPct) {
    if (month <= 0) return 0;
    const investable = price * (1 - downPct / 100);
    const r = (annualPct / 100) / 12;
    if (r === 0) return 0;
    return investable * (Math.pow(1 + r, month) - 1);
}

function effectiveValue(month, price, y1, y2, y3, useInv, downPct, annualPct) {
    const v = calculateDepreciationValue(month, price, y1, y2, y3);
    if (!useInv) return v;
    return v + calculateInvestmentReturn(month, price, downPct, annualPct);
}

function findCrossoverPoint(price, y1, y2, y3, n, useInv, downPct, annualPct, monthlyPay) {
    for (let m = 0; m <= 36; m += 0.1) {
        const val = effectiveValue(m, price, y1, y2, y3, useInv, downPct, annualPct);
        const paid = calculateCumulativePaid(m, monthlyPay, n);
        if (val <= paid && m > 0) return m;
    }
    return null;
}

function updateDisplays() {
    displays.year1.textContent = `${controls.year1.value}%`;
    displays.year2.textContent = `${controls.year2.value}%`;
    displays.year3.textContent = `${controls.year3.value}%`;
    displays.installments.textContent = `${controls.installments.value}期`;
    displays.downPayment.textContent = `${controls.downPayment?.value || 0}%`;
    displays.annualReturn.textContent = `${controls.annualReturn?.value || 0}%`;

    if (controls.enableInvestment.checked) {
        investmentSettings.classList.remove('hidden');
    } else {
        investmentSettings.classList.add('hidden');
    }

    // Handle Manual Payment UI state
    const manualEnabled = controls.manualPayEnabled.checked;
    controls.manualMonthlyPay.disabled = !manualEnabled;
    if (manualEnabled) {
        controls.manualMonthlyPay.parentElement.style.opacity = '1';
    } else {
        controls.manualMonthlyPay.parentElement.style.opacity = '0.5';
    }
}

function updateChart() {
    const price = parseInt(controls.phonePrice.value || '0', 10);
    const y1 = parseFloat(controls.year1.value), y2 = parseFloat(controls.year2.value), y3 = parseFloat(controls.year3.value);
    const n = parseInt(controls.installments.value, 10);
    const useInv = controls.enableInvestment.checked;
    const downPct = parseFloat(controls.downPayment?.value || '0');
    const annualPct = parseFloat(controls.annualReturn?.value || '0');
    const annualRate = parseFloat(controls.installmentRate.value || '0');
    const showBaseline = controls.showBaseline.checked;

    const manualEnabled = controls.manualPayEnabled.checked;
    const manualValue = parseFloat(controls.manualMonthlyPay.value || '0');

    const months = [], vData = [], paidData = [], viData = [], paidBaseline = [];
    const monthlyPay = calcMonthlyPayment(price, n, annualRate, manualEnabled, manualValue);

    for (let m = 0; m <= 36; m++) {
        months.push(m);
        const v = calculateDepreciationValue(m, price, y1, y2, y3);
        const paid = calculateCumulativePaid(m, monthlyPay, n);
        vData.push(v);
        paidData.push(paid);
        viData.push(effectiveValue(m, price, y1, y2, y3, true, downPct, annualPct));
        paidBaseline.push(calculateCumulativePaidBaseline(m, price, n));
    }

    chart.data.labels = months;
    chart.data.datasets[0].data = vData;            // 殘值
    chart.data.datasets[1].data = paidData;         // 累積償還
    chart.data.datasets[2].data = viData;           // 殘值+投資
    chart.data.datasets[2].hidden = !useInv;
    chart.data.datasets[3].data = paidBaseline;     // 0% 基準
    chart.data.datasets[3].hidden = !showBaseline;
    chart.update('none');

    updateResults(price, y1, y2, y3, n, useInv, downPct, annualPct, monthlyPay);
    updateTable(price, y1, y2, y3, n, useInv, downPct, annualPct, monthlyPay);
}

function updateResults(price, y1, y2, y3, n, useInv, downPct, annualPct, monthlyPay) {
    const cross = findCrossoverPoint(price, y1, y2, y3, n, useInv, downPct, annualPct, monthlyPay);
    const crossEl = document.getElementById('crossoverTime');

    if (cross) {
        crossEl.textContent = `${cross.toFixed(1)} mo`;
    } else {
        crossEl.textContent = '> 36 mo';
    }

    const opt = Math.min(cross || 36, 18);
    document.getElementById('optimalTime').textContent = `${Math.max(6, Math.floor(opt * 0.6))} - ${Math.floor(opt * 0.9)} mo`;

    let maxProfit = -Infinity;
    for (let m = 1; m <= 36; m++) {
        const val = effectiveValue(m, price, y1, y2, y3, useInv, downPct, annualPct);
        const paid = calculateCumulativePaid(m, monthlyPay, n);
        const diff = val - paid;
        if (diff > maxProfit) maxProfit = diff;
    }

    const maxEl = document.getElementById('maxProfit');
    if (maxProfit > 0) {
        maxEl.textContent = `NT$ ${Math.round(maxProfit).toLocaleString()}`;
        maxEl.parentElement.classList.add('accent-green');
        maxEl.parentElement.classList.remove('accent-alert');
    } else {
        maxEl.textContent = 'NT$ 0';
        maxEl.parentElement.classList.remove('accent-green');
        // maxEl.parentElement.classList.add('accent-alert'); // Optional: Add red style for 0
    }

    const statusEl = document.getElementById('currentStatus');
    if (maxProfit > 5000) {
        statusEl.textContent = 'RECOMMENDED';
        statusEl.style.color = 'var(--color-accent-green)'; // Force color or use class
    } else if (maxProfit > 0) {
        statusEl.textContent = 'CONSIDER';
        statusEl.style.color = '#FFA500';
    } else {
        statusEl.textContent = 'NOT ADVISED';
        statusEl.style.color = 'var(--color-accent-alert)';
    }
}

function updateTable(price, y1, y2, y3, n, useInv, downPct, annualPct, monthlyPay) {
    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = '';
    const cross = findCrossoverPoint(price, y1, y2, y3, n, useInv, downPct, annualPct, monthlyPay);

    for (let m = 0; m <= 36; m += 3) {
        const v = calculateDepreciationValue(m, price, y1, y2, y3);
        const paid = calculateCumulativePaid(m, monthlyPay, n);
        const vi = useInv ? effectiveValue(m, price, y1, y2, y3, true, downPct, annualPct) : null;
        const base = useInv ? vi : v;
        const diff = base - paid;
        const baselinePaid = calculateCumulativePaidBaseline(m, price, n);
        const totalInterestSoFar = Math.max(0, paid - baselinePaid);

        const tr = document.createElement('tr');
        const isCross = cross && Math.abs(m - cross) < 1.5;

        if (isCross) tr.style.border = '2px solid var(--color-accent-alert)';

        let advice = '';
        if (isCross) advice = '⚠️ CROSS';
        else if (diff > 5000) advice = '✅ BEST';
        else if (diff > 0) advice = 'OK';
        else advice = '❌ NO';

        tr.innerHTML = `
      <td>${m}</td>
      <td>${Math.round(v).toLocaleString()}</td>
      <td>${Math.round(monthlyPay).toLocaleString()}</td>
      <td>${Math.round(paid).toLocaleString()}</td>
      <td>${useInv ? Math.round(vi).toLocaleString() : '—'}</td>
      <td>${Math.round(totalInterestSoFar).toLocaleString()}</td>
      <td>${Math.round(diff).toLocaleString()}</td>
      <td>${advice}</td>
    `;
        tbody.appendChild(tr);
    }
}

function initChart() {
    const ctx = document.getElementById('depreciationChart').getContext('2d');

    // Custom Swiss Style Chart Config
    Chart.defaults.font.family = "'Courier New', monospace";
    Chart.defaults.color = '#000000';

    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'RESALE VALUE',
                    data: [],
                    borderColor: '#F8552F', // Updated to Orange-Red
                    backgroundColor: 'rgba(248, 85, 47, 0.1)',
                    borderWidth: 3,
                    tension: 0.1,
                    pointRadius: 0,
                    pointHoverRadius: 6
                },
                {
                    label: 'PAID (CUMULATIVE)',
                    data: [],
                    borderColor: '#0066FF', // Blue
                    backgroundColor: 'rgba(0,102,255,0.1)',
                    borderWidth: 3,
                    tension: 0.1,
                    pointRadius: 0
                },
                {
                    label: 'RESALE + INVEST',
                    data: [],
                    borderColor: '#CCFF00', // Neon Green
                    backgroundColor: 'rgba(204,255,0,0.1)',
                    borderWidth: 3,
                    borderDash: [5, 5],
                    tension: 0.1,
                    pointRadius: 0
                },
                {
                    label: '0% BASELINE',
                    data: [],
                    borderColor: '#999999',
                    borderWidth: 1,
                    borderDash: [2, 2],
                    pointRadius: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                intersect: false,
                mode: 'index'
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        boxWidth: 12,
                        font: {
                            weight: 'bold'
                        }
                    }
                },
                tooltip: {
                    backgroundColor: '#000000',
                    titleFont: { family: "'Inter', sans-serif" },
                    padding: 12,
                    cornerRadius: 0, // Brutalist
                    displayColors: true
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false,
                        drawBorder: true,
                        color: '#000000'
                    },
                    ticks: {
                        color: '#000000',
                        font: { weight: 'bold' }
                    }
                },
                y: {
                    grid: {
                        color: '#E0E0E0',
                        borderDash: [2, 2]
                    },
                    ticks: {
                        color: '#000000',
                        font: { weight: 'bold' }
                    }
                }
            }
        }
    });
}

function bindEvents() {
    Object.values(controls).forEach(ctrl => {
        ctrl.addEventListener('input', () => {
            updateDisplays();
            updateChart();
        });
    });

    // Manual payment smart-fill logic
    controls.manualPayEnabled.addEventListener('change', () => {
        updateDisplays();
        if (controls.manualPayEnabled.checked) {
            const price = parseInt(controls.phonePrice.value || '0', 10);
            const n = parseInt(controls.installments.value || '24', 10);
            const annualRate = parseFloat(controls.installmentRate.value || '0');
            const guess = calcMonthlyPayment(price, n, annualRate, false, 0);

            // Auto-fill a starting value if empty or zero
            if (!controls.manualMonthlyPay.value || parseFloat(controls.manualMonthlyPay.value) <= 0) {
                controls.manualMonthlyPay.value = Math.round(guess);
            }
        }
        updateChart();
    });
}

function init() {
    initChart();
    bindEvents();
    updateDisplays();
    updateChart();
}

document.addEventListener('DOMContentLoaded', init);
