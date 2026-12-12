const API_ENDPOINT = 'http://10.149.57.122:8000/get_data.php';
const POLL_INTERVAL_MS = 5000;

let currentChartInstance = null;
let pirRssiChartInstance = null;
let mapInstance = null;
let markerInstance = null;
let currentRecords = [];
let isFirstLoad = true;
let fetchInProgress = false;
let isMapExpanded = false;

function setMapExpanded(expanded) {
  isMapExpanded = expanded;
  document.getElementById('map-panel').classList.toggle('is-expanded', expanded);
  document.getElementById('map-backdrop').hidden = !expanded;
  document.body.classList.toggle('map-expanded', expanded);

  const expandButton = document.getElementById('btn-map-expand');
  expandButton.textContent = expanded ? 'Tutup peta' : 'Perbesar peta';
  expandButton.setAttribute('aria-expanded', String(expanded));
  window.setTimeout(() => mapInstance.invalidateSize(), 0);
}

function setConnectionStatus(state) {
  const labels = {
    checking: 'MEMERIKSA DATABASE...',
    connected: 'DATABASE CONNECTED',
    disconnected: 'API / DATABASE OFFLINE',
    queryError: 'DATABASE QUERY ERROR',
    timeout: 'API TIMEOUT'
  };
  const connectionStatus = document.querySelector('.connection-status');
  const statusText = document.getElementById('status-text');
  const statusDot = document.getElementById('status-dot');

  statusText.textContent = labels[state] || 'STATUS UNKNOWN';
  connectionStatus.classList.toggle('is-offline', state === 'disconnected');
  connectionStatus.classList.toggle('is-warning', state === 'checking' || state === 'queryError' || state === 'timeout');
  statusDot.classList.toggle('is-offline', state === 'disconnected');
  statusDot.classList.toggle('is-warning', state === 'checking' || state === 'queryError' || state === 'timeout');
}

function createCharts() {
  const chartTextColor = '#94a3b8';
  const gridColor = 'rgba(148, 163, 184, 0.12)';
  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { intersect: false, mode: 'index' },
    plugins: {
      legend: { labels: { color: chartTextColor } }
    },
    scales: {
      x: {
        ticks: { color: chartTextColor, maxTicksLimit: 8 },
        grid: { color: gridColor }
      }
    }
  };

  currentChartInstance = new Chart(document.getElementById('currentChart'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'Arus (mA)',
        data: [],
        borderColor: '#fbbf24',
        backgroundColor: 'rgba(251, 191, 36, 0.12)',
        fill: true,
        tension: 0.3
      }]
    },
    options: {
      ...commonOptions,
      scales: {
        ...commonOptions.scales,
        y: { beginAtZero: true, ticks: { color: chartTextColor }, grid: { color: gridColor } }
      }
    }
  });

  pirRssiChartInstance = new Chart(document.getElementById('pirRssiChart'), {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Objek PIR',
          data: [],
          borderColor: '#34d399',
          backgroundColor: 'rgba(52, 211, 153, 0.1)',
          yAxisID: 'y',
          tension: 0.3
        },
        {
          label: 'RSSI (dBm)',
          data: [],
          borderColor: '#22d3ee',
          backgroundColor: 'rgba(34, 211, 238, 0.1)',
          yAxisID: 'y1',
          tension: 0.3
        }
      ]
    },
    options: {
      ...commonOptions,
      scales: {
        ...commonOptions.scales,
        y: {
          type: 'linear',
          position: 'left',
          beginAtZero: true,
          ticks: { color: chartTextColor },
          grid: { color: gridColor }
        },
        y1: {
          type: 'linear',
          position: 'right',
          ticks: { color: chartTextColor },
          grid: { drawOnChartArea: false }
        }
      }
    }
  });
}

function createMap() {
  mapInstance = L.map('map').setView([-5.39714, 105.266789], 15);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(mapInstance);
  mapInstance.on('click', event => {
    const target = event.originalEvent.target;
    if (isMapExpanded || !(target instanceof Element)
      || target.closest('.leaflet-control, .leaflet-marker-icon, .leaflet-popup, .leaflet-interactive')) {
      return;
    }
    setMapExpanded(true);
  });
}

function updateKPIs(latest, previous) {
  const pirObjects = Number(latest.pir_objects) || 0;
  const currentMa = Number(latest.current_ma) || 0;
  const rssi = Number(latest.rssi_dbm);
  const latitude = Number(latest.latitude);
  const longitude = Number(latest.longitude);
  const pirElement = document.getElementById('kpi-pir');
  const pirBadge = document.getElementById('pir-badge');

  pirElement.textContent = String(pirObjects);
  pirBadge.textContent = pirObjects > 0 ? 'Terdeteksi' : 'Standby';
  pirBadge.className = pirObjects > 0
    ? 'self-start px-2 py-1 text-[10px] sm:text-xs font-semibold rounded-full bg-emerald-500/10 text-emerald-400'
    : 'self-start px-2 py-1 text-[10px] sm:text-xs font-semibold rounded-full bg-slate-800 text-slate-400';

  document.getElementById('kpi-current').textContent = currentMa.toFixed(2);
  document.getElementById('kpi-power').textContent = `${(currentMa * 3.3).toFixed(2)} mW`;
  document.getElementById('kpi-rssi').textContent = Number.isFinite(rssi) ? String(rssi) : '--';
  document.getElementById('kpi-rssi-label').textContent = !Number.isFinite(rssi)
    ? '--'
    : rssi >= -70 ? 'Sangat baik' : rssi >= -85 ? 'Baik' : rssi >= -100 ? 'Lemah' : 'Sangat lemah';
  document.getElementById('kpi-lat').textContent = `Lat: ${Number.isFinite(latitude) ? latitude.toFixed(6) : '--'}`;
  document.getElementById('kpi-lng').textContent = `Lng: ${Number.isFinite(longitude) ? longitude.toFixed(6) : '--'}`;
  document.getElementById('last-timestamp').textContent = latest.timestamp || '--';

  const delta = pirObjects - (Number(previous.pir_objects) || 0);
  if (delta > 0) {
    pirBadge.title = `Naik ${delta} dari data sebelumnya`;
  } else if (delta < 0) {
    pirBadge.title = `Turun ${Math.abs(delta)} dari data sebelumnya`;
  } else {
    pirBadge.removeAttribute('title');
  }

  const bars = document.getElementById('rssi-bars').children;
  const strength = !Number.isFinite(rssi) ? 0 : rssi >= -70 ? 4 : rssi >= -85 ? 3 : rssi >= -100 ? 2 : 1;
  Array.from(bars).forEach((bar, index) => {
    bar.classList.toggle('bg-cyan-400', index < strength);
    bar.classList.toggle('bg-slate-700', index >= strength);
  });
}

function updateCharts(records) {
  const labels = records.map(record => record.timestamp || '');
  currentChartInstance.data.labels = labels;
  currentChartInstance.data.datasets[0].data = records.map(record => Number(record.current_ma) || 0);
  currentChartInstance.update();

  pirRssiChartInstance.data.labels = labels;
  pirRssiChartInstance.data.datasets[0].data = records.map(record => Number(record.pir_objects) || 0);
  pirRssiChartInstance.data.datasets[1].data = records.map(record => Number(record.rssi_dbm));
  pirRssiChartInstance.update();
}

function updateMap(latitudeValue, longitudeValue, nodeId, nodeName) {
  const latitude = Number(latitudeValue);
  const longitude = Number(longitudeValue);
  document.getElementById('map-node-label').textContent = nodeName || nodeId || '--';
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return;
  }

  const position = [latitude, longitude];
  if (!markerInstance) {
    markerInstance = L.marker(position).addTo(mapInstance);
  } else {
    markerInstance.setLatLng(position);
  }
  markerInstance.bindPopup(`${nodeName || nodeId || 'Node'}<br>${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
  mapInstance.setView(position, mapInstance.getZoom() || 15);
  window.setTimeout(() => mapInstance.invalidateSize(), 0);
}

function updateTable(records) {
  const tableBody = document.getElementById('telemetry-table-body');
  tableBody.replaceChildren();

  records.slice().reverse().forEach(record => {
    const row = document.createElement('tr');
    const values = [
      record.timestamp || '--',
      record.node_id || '--',
      record.pir_objects ?? '--',
      Number.isFinite(Number(record.current_ma)) ? Number(record.current_ma).toFixed(2) : '--',
      record.rssi_dbm ?? '--',
      `${record.latitude ?? '--'}, ${record.longitude ?? '--'}`
    ];

    values.forEach(value => {
      const cell = document.createElement('td');
      cell.className = 'py-3 px-3 text-slate-300';
      cell.textContent = String(value);
      row.appendChild(cell);
    });
    tableBody.appendChild(row);
  });
}

function resetEmptyDisplay(nodeId) {
  document.getElementById('kpi-pir').textContent = '0';
  document.getElementById('kpi-current').textContent = '0.00';
  document.getElementById('kpi-power').textContent = '0.00 mW';
  document.getElementById('kpi-rssi').textContent = '--';
  document.getElementById('kpi-rssi-label').textContent = '--';
  document.getElementById('kpi-lat').textContent = 'Lat: --';
  document.getElementById('kpi-lng').textContent = 'Lng: --';
  document.getElementById('last-timestamp').textContent = '--';
  document.getElementById('telemetry-table-body').replaceChildren();
  document.getElementById('map-node-label').textContent = nodeId || '--';
  currentChartInstance.data.labels = [];
  currentChartInstance.data.datasets[0].data = [];
  currentChartInstance.update();
  pirRssiChartInstance.data.labels = [];
  pirRssiChartInstance.data.datasets.forEach(dataset => { dataset.data = []; });
  pirRssiChartInstance.update();
}

function syncNodeDropdown(nodes, currentSelection) {
  if (!nodes || nodes.length === 0) return;
  const selector = document.getElementById('node-selector');
  selector.replaceChildren();

  nodes.forEach(node => {
    const option = document.createElement('option');
    option.value = node.node_id;
    option.textContent = node.node_name && node.node_name !== node.node_id
      ? `${node.node_name} (${node.node_id})`
      : node.node_id;
    selector.appendChild(option);
  });
  selector.value = currentSelection;
}

async function fetchTelemetryData() {
  if (fetchInProgress) return;
  fetchInProgress = true;

  const selector = document.getElementById('node-selector');
  const query = new URLSearchParams();
  if (!isFirstLoad && selector.value) query.set('node_id', selector.value);
  query.set('t', String(Date.now()));
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(`${API_ENDPOINT}?${query.toString()}`, {
      cache: 'no-store',
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    if (data.status !== 'success' || !Array.isArray(data.records)) {
      setConnectionStatus('queryError');
      throw new Error(data.message || 'Respons API tidak sesuai format');
    }

    currentRecords = data.records;
    setConnectionStatus('connected');
    if (currentRecords.length === 0) {
      if (Array.isArray(data.nodes) && data.nodes.length > 0) {
        syncNodeDropdown(data.nodes, selector.value);
      }
      resetEmptyDisplay(selector.value);
      isFirstLoad = false;
      return;
    }

    const latestRecord = currentRecords[currentRecords.length - 1];
    const selectedNode = isFirstLoad ? latestRecord.node_id : selector.value;
    syncNodeDropdown(data.nodes, selectedNode);
    isFirstLoad = false;

    const deviceRecords = currentRecords.filter(record => record.node_id === selectedNode);
    if (deviceRecords.length === 0) {
      resetEmptyDisplay(selectedNode);
      return;
    }

    const latest = deviceRecords[deviceRecords.length - 1];
    const previous = deviceRecords.length > 1 ? deviceRecords[deviceRecords.length - 2] : latest;
    updateKPIs(latest, previous);
    updateCharts(deviceRecords);
    updateMap(latest.latitude, latest.longitude, latest.node_id, latest.node_name);
    updateTable(deviceRecords);
  } catch (error) {
    console.error('Gagal mengambil data telemetri:', error);
    setConnectionStatus(error.name === 'AbortError'
      ? 'timeout'
      : error instanceof TypeError ? 'disconnected' : 'queryError');
  } finally {
    window.clearTimeout(timeoutId);
    fetchInProgress = false;
  }
}

function exportCsv() {
  if (currentRecords.length === 0) return;
  const selector = document.getElementById('node-selector');
  const rows = currentRecords
    .filter(record => !selector.value || record.node_id === selector.value)
    .map(record => [
      record.timestamp,
      record.node_id,
      record.pir_objects,
      record.current_ma,
      record.rssi_dbm,
      record.latitude,
      record.longitude
    ]);
  const csv = [
    ['Timestamp', 'Node', 'Objek PIR', 'Arus (mA)', 'RSSI (dBm)', 'Latitude', 'Longitude'],
    ...rows
  ].map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'telemetry.csv';
  link.click();
  URL.revokeObjectURL(url);
}

document.addEventListener('DOMContentLoaded', () => {
  createCharts();
  createMap();
  setConnectionStatus('checking');

  document.getElementById('btn-refresh').addEventListener('click', fetchTelemetryData);
  document.getElementById('node-selector').addEventListener('change', fetchTelemetryData);
  document.getElementById('btn-export-csv').addEventListener('click', exportCsv);
  document.getElementById('btn-map-expand').addEventListener('click', () => {
    setMapExpanded(!isMapExpanded);
  });
  document.getElementById('map-backdrop').addEventListener('click', () => setMapExpanded(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isMapExpanded) setMapExpanded(false);
  });
  document.getElementById('btn-copy-gps').addEventListener('click', async () => {
    const latitude = document.getElementById('kpi-lat').textContent.replace('Lat: ', '');
    const longitude = document.getElementById('kpi-lng').textContent.replace('Lng: ', '');
    const feedback = document.getElementById('copy-feedback');
    try {
      await navigator.clipboard.writeText(`${latitude}, ${longitude}`);
      feedback.textContent = 'Koordinat berhasil disalin';
    } catch (error) {
      console.error('Gagal menyalin koordinat:', error);
      feedback.textContent = 'Gagal menyalin koordinat';
    }
  });

  fetchTelemetryData();
  window.setInterval(fetchTelemetryData, POLL_INTERVAL_MS);
});
