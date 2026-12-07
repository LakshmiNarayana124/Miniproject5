import { useEffect, useMemo, useState } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import './HistoryPage.css'
import { getLang, subscribeLang } from '../i18n'

const API = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).trim().replace(/\/+$/, '')

const SENSOR_OPTIONS = [
  { value: 'all', label: 'All sensors' },
  { value: 'vibration', label: 'Vibration' },
  { value: 'temperature', label: 'Temperature' },
  { value: 'current', label: 'Current' },
]

const SENSOR_UNITS = {
  vibration: 'mm/s',
  temperature: '°C',
  current: 'A',
}

function formatTimestamp(value) {
  if (!value) return '-'
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString()
}

function getSessionRows(data) {
  const rows = []

  for (const sensor of Object.keys(SENSOR_UNITS)) {
    for (const point of data?.[sensor] || []) {
      if (
        point?.value === null ||
        point?.value === undefined ||
        !Number.isFinite(Number(point.value))
      ) continue

      rows.push({
        id: `${sensor}-${point.ts}`,
        timestamp: point.ts,
        sensor_name: sensor,
        value: Number(point.value),
        unit: SENSOR_UNITS[sensor],
        quality: point.status || 'SESSION',
        source: point.source || 'session',
      })
    }
  }

  return rows.sort(
    (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
  )
}

function filterSessionRows(rows, sensor, startDate, endDate) {
  let filtered = rows

  if (sensor !== 'all') {
    filtered = filtered.filter(row => row.sensor_name === sensor)
  }

  if (startDate) {
    const start = new Date(`${startDate}T00:00:00`)
    filtered = filtered.filter(
      row => new Date(row.timestamp) >= start
    )
  }

  if (endDate) {
    const end = new Date(`${endDate}T00:00:00`)
    end.setDate(end.getDate() + 1)

    filtered = filtered.filter(
      row => new Date(row.timestamp) < end
    )
  }

  return filtered
}


const HISTORY_TRANSLATIONS = {
  en: {
    eyebrow: 'SENSOR DATA', title: 'Sensor History',
    description: 'Review your sensor readings and historical trends.',
    sensor: 'Sensor', allSensors: 'All Sensors',
    vibration: 'Vibration', temperature: 'Temperature', current: 'Current',
    from: 'From', to: 'To', clearFilters: 'Clear filters',
    total: 'Total matching readings', displayed: 'Displayed readings',
    dataSource: 'Data source', trend: 'Reading trend',
    selectOne: 'Select one sensor to view its trend.',
    details: 'Detailed readings', newest: 'Newest first',
    timestamp: 'Timestamp', value: 'Value', unit: 'Unit',
    quality: 'Quality', source: 'Source', loading: 'Loading…',
    empty: 'No readings found.', previous: 'Previous', next: 'Next',
    of: 'of', reading: 'Reading',
    sessionNotice: 'These readings belong to the current session only. They are not permanent database history.',
    offlineDemo: 'Offline Demo · Current session only',
    simulation: 'Simulation · Current session only',
    iot: 'IoT · Persisted sensor records',
    zeroRecords: '0 records',
    persisted: 'Persisted records',
    dateError: 'Start date cannot be later than end date.',
    authRequired: 'An authenticated session is required.',
    unauthorized: 'Your session is not authorized to view sensor history.',
    requestFailed: 'History request failed',
    loadFailed: 'Unable to load sensor history.'
  },
  hi: {
    eyebrow: 'सेंसर डेटा', title: '\u0907\u0924\u093f\u0939\u093e\u0938',
    description: '\u0905\u092a\u0928\u0947 \u0938\u0947\u0902\u0938\u0930 \u0930\u0940\u0921\u093f\u0902\u0917 \u0914\u0930 \u092a\u0941\u0930\u093e\u0928\u0947 \u0930\u0941\u091d\u093e\u0928 \u0926\u0947\u0916\u0947\u0902\u0964',
    sensor: '\u0938\u0947\u0902\u0938\u0930', allSensors: '\u0938\u092d\u0940 \u0938\u0947\u0902\u0938\u0930',
    vibration: '\u0915\u0902\u092a\u0928', temperature: '\u0924\u093e\u092a\u092e\u093e\u0928', current: '\u0915\u0930\u0902\u091f',
    from: '\u0938\u0947', to: '\u0924\u0915', clearFilters: '\u092b\u093c\u093f\u0932\u094d\u091f\u0930 \u0939\u091f\u093e\u090f\u0901',
    total: '\u0915\u0941\u0932 \u092e\u093f\u0932\u093e\u0928 \u0930\u0940\u0921\u093f\u0902\u0917', displayed: '\u0926\u093f\u0916\u093e\u0908 \u0917\u0908 \u0930\u0940\u0921\u093f\u0902\u0917',
    dataSource: '\u0921\u0947\u091f\u093e \u0938\u094d\u0930\u094b\u0924', trend: '\u0930\u0940\u0921\u093f\u0902\u0917 \u0915\u093e \u0930\u0941\u091d\u093e\u0928',
    selectOne: '\u0930\u0941\u091d\u093e\u0928 \u0926\u0947\u0916\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f \u090f\u0915 \u0938\u0947\u0902\u0938\u0930 \u091a\u0941\u0928\u0947\u0902\u0964',
    details: '\u0935\u093f\u0938\u094d\u0924\u0943\u0924 \u0930\u0940\u0921\u093f\u0902\u0917', newest: '\u0928\u0935\u0940\u0928\u0924\u092e \u092a\u0939\u0932\u0947',
    timestamp: '\u0938\u092e\u092f', value: '\u092e\u093e\u0928', unit: '\u0907\u0915\u093e\u0908',
    quality: '\u0917\u0941\u0923\u0935\u0924\u094d\u0924\u093e', source: '\u0938\u094d\u0930\u094b\u0924', loading: '\u0932\u094b\u0921 \u0939\u094b \u0930\u0939\u093e \u0939\u0948\u2026',
    empty: '\u0915\u094b\u0908 \u0930\u0940\u0921\u093f\u0902\u0917 \u0928\u0939\u0940\u0902 \u092e\u093f\u0932\u0940\u0964',
    previous: '\u092a\u093f\u091b\u0932\u093e', next: '\u0905\u0917\u0932\u093e', of: '\u092e\u0947\u0902 \u0938\u0947',
    reading: '\u0930\u0940\u0921\u093f\u0902\u0917',
    sessionNotice: '\u092f\u0947 \u0930\u0940\u0921\u093f\u0902\u0917 \u0915\u0947\u0935\u0932 \u0935\u0930\u094d\u0924\u092e\u093e\u0928 \u0938\u0924\u094d\u0930 \u0915\u0940 \u0939\u0948\u0902\u0964 \u092f\u0947 \u0938\u094d\u0925\u093e\u092f\u0940 \u0921\u0947\u091f\u093e\u092c\u0947\u0938 \u0907\u0924\u093f\u0939\u093e\u0938 \u0928\u0939\u0940\u0902 \u0939\u0948\u0902\u0964',
    offlineDemo: '\u0911\u092b\u093c\u0932\u093e\u0907\u0928 \u0921\u0947\u092e\u094b \u00b7 \u0915\u0947\u0935\u0932 \u0935\u0930\u094d\u0924\u092e\u093e\u0928 \u0938\u0924\u094d\u0930',
    simulation: '\u0938\u093f\u092e\u0941\u0932\u0947\u0936\u0928 \u00b7 \u0915\u0947\u0935\u0932 \u0935\u0930\u094d\u0924\u092e\u093e\u0928 \u0938\u0924\u094d\u0930',
    iot: 'IoT \u00b7 \u0938\u0939\u0947\u091c\u0947 \u0917\u090f \u0938\u0947\u0902\u0938\u0930 \u0930\u093f\u0915\u0949\u0930\u094d\u0921',
    zeroRecords: '0 \u0930\u093f\u0915\u0949\u0930\u094d\u0921',
    persisted: '\u0938\u0939\u0947\u091c\u0947 \u0917\u090f \u0930\u093f\u0915\u0949\u0930\u094d\u0921',
    dateError: '\u0936\u0941\u0930\u0941\u0906\u0924 \u0915\u0940 \u0924\u093e\u0930\u0940\u0916 \u0938\u092e\u093e\u092a\u094d\u0924\u093f \u0915\u0940 \u0924\u093e\u0930\u0940\u0916 \u0938\u0947 \u092c\u093e\u0926 \u0928\u0939\u0940\u0902 \u0939\u094b \u0938\u0915\u0924\u0940\u0964',
    authRequired: '\u0938\u0947\u0902\u0938\u0930 \u0907\u0924\u093f\u0939\u093e\u0938 \u0926\u0947\u0916\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f \u092a\u094d\u0930\u092e\u093e\u0923\u093f\u0924 \u0938\u0924\u094d\u0930 \u0906\u0935\u0936\u094d\u092f\u0915 \u0939\u0948\u0964',
    unauthorized: '\u0906\u092a\u0915\u093e \u0938\u0924\u094d\u0930 \u0938\u0947\u0902\u0938\u0930 \u0907\u0924\u093f\u0939\u093e\u0938 \u0926\u0947\u0916\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f \u0905\u0927\u093f\u0915\u0943\u0924 \u0928\u0939\u0940\u0902 \u0939\u0948\u0964',
    requestFailed: '\u0907\u0924\u093f\u0939\u093e\u0938 \u0905\u0928\u0941\u0930\u094b\u0927 \u0935\u093f\u092b\u0932 \u0939\u0941\u0906',
    loadFailed: '\u0938\u0947\u0902\u0938\u0930 \u0907\u0924\u093f\u0939\u093e\u0938 \u0932\u094b\u0921 \u0928\u0939\u0940\u0902 \u0939\u094b \u0938\u0915\u093e\u0964'
  },
  kn: {
    eyebrow: 'ಸಂವೇದಕ ದತ್ತಾಂಶ',
    title: 'ಸಂವೇದಕ ಇತಿಹಾಸ',
    description: 'ನಿಮ್ಮ ಸಂವೇದಕ ಅಳತೆಗಳು ಮತ್ತು ಹಿಂದಿನ ಪ್ರವೃತ್ತಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
    sensor: 'ಸಂವೇದಕ',
    allSensors: 'ಎಲ್ಲಾ ಸಂವೇದಕಗಳು',
    vibration: 'ಕಂಪನ',
    temperature: 'ತಾಪಮಾನ',
    current: 'ವಿದ್ಯುತ್ ಪ್ರವಾಹ',
    from: 'ಇಂದ',
    to: 'ವರೆಗೆ',
    clearFilters: 'ಫಿಲ್ಟರ್‌ಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ',
    total: 'ಒಟ್ಟು ಅಳತೆಗಳು',
    displayed: 'ಪ್ರದರ್ಶಿತ ಅಳತೆಗಳು',
    dataSource: 'ದತ್ತಾಂಶದ ಮೂಲ',
    trend: 'ಅಳತೆಗಳ ಪ್ರವೃತ್ತಿ',
    selectOne: 'ಪ್ರವೃತ್ತಿಯನ್ನು ವೀಕ್ಷಿಸಲು ಒಂದು ಸಂವೇದಕವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
    details: 'ಅಳತೆಗಳ ಸಂಪೂರ್ಣ ವಿವರಗಳು',
    newest: 'ಹೊಸ ದಾಖಲೆಗಳು ಮೊದಲು',
    timestamp: 'ದಿನಾಂಕ ಮತ್ತು ಸಮಯ',
    value: 'ಮೌಲ್ಯ',
    unit: 'ಘಟಕ',
    quality: 'ಗುಣಮಟ್ಟ',
    source: 'ಮೂಲ',
    loading: 'ದತ್ತಾಂಶವನ್ನು ತರಲಾಗುತ್ತಿದೆ…',
    empty: 'ಯಾವುದೇ ಅಳತೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
    previous: 'ಹಿಂದಿನದು',
    next: 'ಮುಂದಿನದು',
    of: 'ರಲ್ಲಿ',
    reading: 'ಅಳತೆ',
    sessionNotice: 'ಈ ಅಳತೆಗಳು ಪ್ರಸ್ತುತ ಅಧಿವೇಶನಕ್ಕೆ ಮಾತ್ರ ಸೇರಿವೆ. ಇವು ಶಾಶ್ವತ ದತ್ತಸಂಚಯದ ಇತಿಹಾಸದ ಭಾಗವಲ್ಲ.',
    offlineDemo: 'ಆಫ್‌ಲೈನ್ ಪ್ರದರ್ಶನ · ಪ್ರಸ್ತುತ ಅಧಿವೇಶನ ಮಾತ್ರ',
    simulation: 'ಸಿಮ್ಯುಲೇಶನ್ · ಪ್ರಸ್ತುತ ಅಧಿವೇಶನ ಮಾತ್ರ',
    iot: 'ಐಒಟಿ · ಸಂಗ್ರಹಿತ ಸಂವೇದಕ ದಾಖಲೆಗಳು',
    zeroRecords: '0 ದಾಖಲೆಗಳು',
    persisted: 'ಸಂಗ್ರಹಿತ ದಾಖಲೆಗಳು',
    dateError: 'ಆರಂಭದ ದಿನಾಂಕವು ಅಂತಿಮ ದಿನಾಂಕಕ್ಕಿಂತ ನಂತರ ಇರಬಾರದು.',
    authRequired: 'ಸಂವೇದಕ ಇತಿಹಾಸವನ್ನು ವೀಕ್ಷಿಸಲು ದೃಢೀಕೃತ ಅಧಿವೇಶನ ಅಗತ್ಯವಿದೆ.',
    unauthorized: 'ನಿಮ್ಮ ಅಧಿವೇಶನಕ್ಕೆ ಸಂವೇದಕ ಇತಿಹಾಸವನ್ನು ವೀಕ್ಷಿಸಲು ಅನುಮತಿಯಿಲ್ಲ.',
    requestFailed: 'ಇತಿಹಾಸದ ವಿನಂತಿ ವಿಫಲವಾಗಿದೆ',
    loadFailed: 'ಸಂವೇದಕ ಇತಿಹಾಸವನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
  },
  ta: {
    eyebrow: 'சென்சார் தரவு', title: '\u0bb5\u0bb0\u0bb2\u0bbe\u0bb1\u0bc1',
    description: '\u0b89\u0b99\u0bcd\u0b95\u0bb3\u0bcd \u0b9a\u0bc6\u0ba9\u0bcd\u0b9a\u0bbe\u0bb0\u0bcd \u0b85\u0bb3\u0bb5\u0bc0\u0b9f\u0bc1\u0b95\u0bb3\u0bcd \u0bae\u0bb1\u0bcd\u0bb1\u0bc1\u0bae\u0bcd \u0bae\u0bc1\u0ba8\u0bcd\u0ba4\u0bc8\u0baf \u0baa\u0bcb\u0b95\u0bcd\u0b95\u0bc1\u0b95\u0bb3\u0bc8\u0baa\u0bcd \u0baa\u0bbe\u0bb0\u0bcd\u0b95\u0bcd\u0b95\u0bb5\u0bc1\u0bae\u0bcd.',
    sensor: '\u0b9a\u0bc6\u0ba9\u0bcd\u0b9a\u0bbe\u0bb0\u0bcd', allSensors: '\u0b85\u0ba9\u0bc8\u0ba4\u0bcd\u0ba4\u0bc1 \u0b9a\u0bc6\u0ba9\u0bcd\u0b9a\u0bbe\u0bb0\u0bcd\u0b95\u0bb3\u0bcd',
    vibration: '\u0b85\u0ba4\u0bbf\u0bb0\u0bcd\u0bb5\u0bc1', temperature: '\u0bb5\u0bc6\u0baa\u0bcd\u0baa\u0ba8\u0bbf\u0bb2\u0bc8', current: '\u0bae\u0bbf\u0ba9\u0bcd\u0ba9\u0bcb\u0b9f\u0bcd\u0b9f\u0bae\u0bcd',
    from: '\u0b87\u0bb0\u0bc1\u0ba8\u0bcd\u0ba4\u0bc1', to: '\u0bb5\u0bb0\u0bc8', clearFilters: '\u0bb5\u0b9f\u0bbf\u0baa\u0bcd\u0baa\u0bbe\u0ba9\u0bcd\u0b95\u0bb3\u0bc8 \u0b85\u0bb4\u0bbf\u0b95\u0bcd\u0b95\u0bb5\u0bc1\u0bae\u0bcd',
    total: '\u0bae\u0bca\u0ba4\u0bcd\u0ba4 \u0baa\u0bca\u0bb0\u0bc1\u0ba8\u0bcd\u0ba4\u0bc1\u0bae\u0bcd \u0b85\u0bb3\u0bb5\u0bc0\u0b9f\u0bc1\u0b95\u0bb3\u0bcd', displayed: '\u0b95\u0bbe\u0b9f\u0bcd\u0b9f\u0baa\u0bcd\u0baa\u0b9f\u0bcd\u0b9f \u0b85\u0bb3\u0bb5\u0bc0\u0b9f\u0bc1\u0b95\u0bb3\u0bcd',
    dataSource: '\u0ba4\u0bb0\u0bb5\u0bc1 \u0bae\u0bc2\u0bb2\u0bae\u0bcd', trend: '\u0b85\u0bb3\u0bb5\u0bc0\u0b9f\u0bcd\u0b9f\u0bc1\u0baa\u0bcd \u0baa\u0bcb\u0b95\u0bcd\u0b95\u0bc1',
    selectOne: '\u0baa\u0bcb\u0b95\u0bcd\u0b95\u0bc8\u0b95\u0bcd \u0b95\u0bbe\u0ba3 \u0b92\u0bb0\u0bc1 \u0b9a\u0bc6\u0ba9\u0bcd\u0b9a\u0bbe\u0bb0\u0bc8\u0ba4\u0bcd \u0ba4\u0bc7\u0bb0\u0bcd\u0ba8\u0bcd\u0ba4\u0bc6\u0b9f\u0bc1\u0b95\u0bcd\u0b95\u0bb5\u0bc1\u0bae\u0bcd.',
    details: '\u0bb5\u0bbf\u0bb0\u0bbf\u0bb5\u0bbe\u0ba9 \u0b85\u0bb3\u0bb5\u0bc0\u0b9f\u0bc1\u0b95\u0bb3\u0bcd', newest: '\u0baa\u0bc1\u0ba4\u0bbf\u0baf\u0bb5\u0bc8 \u0bae\u0bc1\u0ba4\u0bb2\u0bbf\u0bb2\u0bcd',
    timestamp: '\u0ba8\u0bc7\u0bb0\u0bae\u0bc1\u0ba4\u0bcd\u0ba4\u0bbf\u0bb0\u0bc8', value: '\u0bae\u0ba4\u0bbf\u0baa\u0bcd\u0baa\u0bc1', unit: '\u0b85\u0bb2\u0b95\u0bc1',
    quality: '\u0ba4\u0bb0\u0bae\u0bcd', source: '\u0bae\u0bc2\u0bb2\u0bae\u0bcd', loading: '\u0b8f\u0bb1\u0bcd\u0bb1\u0baa\u0bcd\u0baa\u0b9f\u0bc1\u0b95\u0bbf\u0bb1\u0ba4\u0bc1\u2026',
    empty: '\u0b85\u0bb3\u0bb5\u0bc0\u0b9f\u0bc1\u0b95\u0bb3\u0bcd \u0b8e\u0ba4\u0bc1\u0bb5\u0bc1\u0bae\u0bcd \u0b87\u0bb2\u0bcd\u0bb2\u0bc8.',
    previous: '\u0bae\u0bc1\u0ba8\u0bcd\u0ba4\u0bc8\u0baf\u0ba4\u0bc1', next: '\u0b85\u0b9f\u0bc1\u0ba4\u0bcd\u0ba4\u0bc1', of: '\u0b87\u0bb2\u0bcd',
    reading: '\u0b85\u0bb3\u0bb5\u0bc0\u0b9f\u0bc1',
    sessionNotice: '\u0b87\u0ba8\u0bcd\u0ba4 \u0b85\u0bb3\u0bb5\u0bc0\u0b9f\u0bc1\u0b95\u0bb3\u0bcd \u0ba4\u0bb1\u0bcd\u0baa\u0bcb\u0ba4\u0bc8\u0baf \u0b85\u0bae\u0bb0\u0bcd\u0bb5\u0bc1\u0b95\u0bcd\u0b95\u0bc1 \u0bae\u0b9f\u0bcd\u0b9f\u0bc1\u0bae\u0bc7 \u0b9a\u0bc6\u0bbe\u0ba8\u0bcd\u0ba4\u0bae\u0bbe\u0ba9\u0bb5\u0bc8\u0bcd\u0964 \u0b87\u0bb5\u0bc8 \u0ba8\u0bbf\u0bb0\u0ba8\u0bcd\u0ba4\u0bb0 \u0ba4\u0bb0\u0bb5\u0bc1\u0ba4\u0bcd\u0ba4\u0bb3 \u0bb5\u0bb0\u0bb2\u0bbe\u0bb1\u0bc1 \u0b85\u0bb2\u0bcd\u0bb2\u0964',
    offlineDemo: '\u0b86\u0b83\u0baa\u0bcd\u0bb2\u0bc8\u0ba9\u0bcd \u0b9f\u0bc6\u0bae\u0bcb \u00b7 \u0ba4\u0bb1\u0bcd\u0baa\u0bcb\u0ba4\u0bc8\u0baf \u0b85\u0bae\u0bb0\u0bcd\u0bb5\u0bc1 \u0bae\u0b9f\u0bcd\u0b9f\u0bc1\u0bae\u0bcd',
    simulation: '\u0b9a\u0bbf\u0bae\u0bc1\u0bb2\u0bc7\u0bb7\u0ba9\u0bcd \u00b7 \u0ba4\u0bb1\u0bcd\u0baa\u0bcb\u0ba4\u0bc8\u0baf \u0b85\u0bae\u0bb0\u0bcd\u0bb5\u0bc1 \u0bae\u0b9f\u0bcd\u0b9f\u0bc1\u0bae\u0bcd',
    iot: 'IoT \u00b7 \u0b9a\u0bc7\u0bae\u0bbf\u0b95\u0bcd\u0b95\u0baa\u0bcd\u0baa\u0b9f\u0bcd\u0b9f \u0b9a\u0bc6\u0ba9\u0bcd\u0b9a\u0bbe\u0bb0\u0bcd \u0baa\u0ba4\u0bbf\u0bb5\u0bc1\u0b95\u0bb3\u0bcd',
    zeroRecords: '0 \u0baa\u0ba4\u0bbf\u0bb5\u0bc1\u0b95\u0bb3\u0bcd',
    persisted: '\u0b9a\u0bc7\u0bae\u0bbf\u0b95\u0bcd\u0b95\u0baa\u0bcd\u0baa\u0b9f\u0bcd\u0b9f \u0baa\u0ba4\u0bbf\u0bb5\u0bc1\u0b95\u0bb3\u0bcd',
    dateError: '\u0ba4\u0bca\u0b9f\u0b95\u0bcd\u0b95\u0ba4\u0bcd \u0ba4\u0bc7\u0ba4\u0bbf \u0bae\u0bc1\u0b9f\u0bbf\u0bb5\u0bc1\u0ba4\u0bcd \u0ba4\u0bc7\u0ba4\u0bbf\u0b95\u0bcd\u0b95\u0bc1\u0baa\u0bcd \u0baa\u0bbf\u0bb1\u0b95\u0bc1 \u0b87\u0bb0\u0bc1\u0b95\u0bcd\u0b95\u0b95\u0bcd\u0b95\u0bc2\u0b9f\u0bbe\u0ba4\u0bc1.',
    authRequired: '\u0b9a\u0bc6\u0ba9\u0bcd\u0b9a\u0bbe\u0bb0\u0bcd \u0bb5\u0bb0\u0bb2\u0bbe\u0bb1\u0bcd\u0bb1\u0bc8\u0baa\u0bcd \u0baa\u0bbe\u0bb0\u0bcd\u0b95\u0bcd\u0b95 \u0b85\u0b99\u0bcd\u0b95\u0bc0\u0b95\u0bb0\u0bbf\u0b95\u0bcd\u0b95\u0baa\u0bcd\u0baa\u0b9f\u0bcd\u0b9f \u0b85\u0bae\u0bb0\u0bcd\u0bb5\u0bc1 \u0ba4\u0bc7\u0bb5\u0bc8.',
    unauthorized: '\u0b9a\u0bc6\u0ba9\u0bcd\u0b9a\u0bbe\u0bb0\u0bcd \u0bb5\u0bb0\u0bb2\u0bbe\u0bb1\u0bcd\u0bb1\u0bc8\u0baa\u0bcd \u0baa\u0bbe\u0bb0\u0bcd\u0b95\u0bcd\u0b95 \u0b89\u0b99\u0bcd\u0b95\u0bb3\u0bcd \u0b85\u0bae\u0bb0\u0bcd\u0bb5\u0bc1\u0b95\u0bcd\u0b95\u0bc1 \u0b85\u0ba9\u0bc1\u0bae\u0ba4\u0bbf \u0b87\u0bb2\u0bcd\u0bb2\u0bc8.',
    requestFailed: '\u0bb5\u0bb0\u0bb2\u0bbe\u0bb1\u0bc1 \u0b95\u0bcb\u0bb0\u0bbf\u0b95\u0bcd\u0b95\u0bc8 \u0ba4\u0bcb\u0bb2\u0bcd\u0bb5\u0bbf\u0baf\u0b9f\u0bc8\u0ba8\u0bcd\u0ba4\u0ba4\u0bc1',
    loadFailed: '\u0b9a\u0bc6\u0ba9\u0bcd\u0b9a\u0bbe\u0bb0\u0bcd \u0bb5\u0bb0\u0bb2\u0bbe\u0bb1\u0bcd\u0bb1\u0bc8 \u0b8f\u0bb1\u0bcd\u0bb1 \u0bae\u0bc1\u0b9f\u0bbf\u0baf\u0bb5\u0bbf\u0bb2\u0bcd\u0bb2\u0bc8.'
  },
  te: {
    eyebrow: 'సెన్సార్ డేటా', title: '\u0c1a\u0c30\u0c3f\u0c24\u0c4d\u0c30',
    description: '\u0c2e\u0c40 \u0c38\u0c46\u0c28\u0c4d\u0c38\u0c3e\u0c30\u0c4d \u0c30\u0c40\u0c21\u0c3f\u0c02\u0c17\u0c4d\u200c\u0c32\u0c41 \u0c2e\u0c30\u0c3f\u0c2f\u0c41 \u0c17\u0c24 \u0c27\u0c4b\u0c30\u0c23\u0c32\u0c28\u0c41 \u0c35\u0c40\u0c15\u0c4d\u0c37\u0c3f\u0c02\u0c1a\u0c02\u0c21\u0c3f.',
    sensor: '\u0c38\u0c46\u0c28\u0c4d\u0c38\u0c3e\u0c30\u0c4d', allSensors: '\u0c05\u0c28\u0c4d\u0c28\u0c3f \u0c38\u0c46\u0c28\u0c4d\u0c38\u0c3e\u0c30\u0c4d\u0c32\u0c41',
    vibration: '\u0c15\u0c02\u0c2a\u0c28\u0c02', temperature: '\u0c09\u0c37\u0c4d\u0c23\u0c4b\u0c17\u0c4d\u0c30\u0c24', current: '\u0c15\u0c30\u0c46\u0c02\u0c1f\u0c4d',
    from: '\u0c28\u0c41\u0c02\u0c21\u0c3f', to: '\u0c35\u0c30\u0c15\u0c41', clearFilters: '\u0c2b\u0c3f\u0c32\u0c4d\u0c1f\u0c30\u0c4d\u200c\u0c32\u0c28\u0c41 \u0c15\u0c4d\u0c32\u0c3f\u0c2f\u0c30\u0c4d \u0c1a\u0c47\u0c2f\u0c02\u0c21\u0c3f',
    total: '\u0c38\u0c30\u0c3f\u0c2a\u0c4b\u0c32\u0c3f\u0c28 \u0c2e\u0c4a\u0c24\u0c4d\u0c24\u0c02 \u0c30\u0c40\u0c21\u0c3f\u0c02\u0c17\u0c4d\u200c\u0c32\u0c41', displayed: '\u0c1a\u0c42\u0c2a\u0c3f\u0c28 \u0c30\u0c40\u0c21\u0c3f\u0c02\u0c17\u0c4d\u200c\u0c32\u0c41',
    dataSource: '\u0c21\u0c47\u0c1f\u0c3e \u0c2e\u0c42\u0c32\u0c02', trend: '\u0c30\u0c40\u0c21\u0c3f\u0c02\u0c17\u0c4d \u0c27\u0c4b\u0c30\u0c23\u0c3f',
    selectOne: '\u0c27\u0c4b\u0c30\u0c23\u0c3f\u0c28\u0c3f \u0c1a\u0c42\u0c21\u0c1f\u0c3e\u0c28\u0c3f\u0c15\u0c3f \u0c12\u0c15 \u0c38\u0c46\u0c28\u0c4d\u0c38\u0c3e\u0c30\u0c4d\u200c\u0c28\u0c41 \u0c0e\u0c02\u0c1a\u0c41\u0c15\u0c4b\u0c02\u0c21\u0c3f.',
    details: '\u0c35\u0c3f\u0c35\u0c30\u0c2e\u0c48\u0c28 \u0c30\u0c40\u0c21\u0c3f\u0c02\u0c17\u0c4d\u200c\u0c32\u0c41', newest: '\u0c15\u0c4a\u0c24\u0c4d\u0c24\u0c35\u0c3f \u0c2e\u0c41\u0c02\u0c26\u0c41\u0c17\u0c3e',
    timestamp: '\u0c38\u0c2e\u0c2f \u0c2e\u0c41\u0c26\u0c4d\u0c30', value: '\u0c35\u0c3f\u0c32\u0c41\u0c35', unit: '\u0c2f\u0c42\u0c28\u0c3f\u0c1f\u0c4d',
    quality: '\u0c28\u0c3e\u0c23\u0c4d\u0c2f\u0c24', source: '\u0c2e\u0c42\u0c32\u0c02', loading: '\u0c32\u0c4b\u0c21\u0c4d \u0c05\u0c35\u0c41\u0c24\u0c4b\u0c02\u0c26\u0c3f\u2026',
    empty: '\u0c30\u0c40\u0c21\u0c3f\u0c02\u0c17\u0c4d\u200c\u0c32\u0c41 \u0c0f\u0c35\u0c40 \u0c15\u0c28\u0c41\u0c17\u0c4a\u0c28\u0c2c\u0c21\u0c32\u0c47\u0c26\u0c41.',
    previous: '\u0c2e\u0c41\u0c28\u0c41\u0c2a\u0c1f\u0c3f', next: '\u0c24\u0c26\u0c41\u0c2a\u0c30\u0c3f', of: '\u0c32\u0c4b',
    reading: '\u0c30\u0c40\u0c21\u0c3f\u0c02\u0c17\u0c4d',
    sessionNotice: '\u0c08 \u0c30\u0c40\u0c21\u0c3f\u0c02\u0c17\u0c4d\u200c\u0c32\u0c41 \u0c2a\u0c4d\u0c30\u0c38\u0c4d\u0c24\u0c41\u0c24 \u0c38\u0c46\u0c37\u0c28\u0c4d\u200c\u0c15\u0c41 \u0c2e\u0c3e\u0c24\u0c4d\u0c30\u0c2e\u0c47 \u0c1a\u0c46\u0c02\u0c26\u0c3f\u0c28\u0c35\u0c3f\u0964 \u0c07\u0c35\u0c3f \u0c36\u0c3e\u0c36\u0c4d\u0c35\u0c24 \u0c21\u0c47\u0c1f\u0c3e\u0c2c\u0c47\u0c38\u0c4d \u0c1a\u0c30\u0c3f\u0c24\u0c4d\u0c30 \u0c15\u0c3e\u0c26\u0c41\u0964',
    offlineDemo: '\u0c06\u0c2b\u0c4d\u200c\u0c32\u0c48\u0c28\u0c4d \u0c21\u0c46\u0c2e\u0c4b \u00b7 \u0c2a\u0c4d\u0c30\u0c38\u0c4d\u0c24\u0c41\u0c24 \u0c38\u0c46\u0c37\u0c28\u0c4d \u0c2e\u0c3e\u0c24\u0c4d\u0c30\u0c2e\u0c47',
    simulation: '\u0c38\u0c3f\u0c2e\u0c4d\u0c2f\u0c41\u0c32\u0c47\u0c37\u0c28\u0c4d \u00b7 \u0c2a\u0c4d\u0c30\u0c38\u0c4d\u0c24\u0c41\u0c24 \u0c38\u0c46\u0c37\u0c28\u0c4d \u0c2e\u0c3e\u0c24\u0c4d\u0c30\u0c2e\u0c47',
    iot: 'IoT \u00b7 \u0c28\u0c3f\u0c32\u0c4d\u0c35 \u0c1a\u0c47\u0c38\u0c3f\u0c28 \u0c38\u0c46\u0c28\u0c4d\u0c38\u0c3e\u0c30\u0c4d \u0c30\u0c3f\u0c15\u0c3e\u0c30\u0c4d\u0c21\u0c41\u0c32\u0c41',
    zeroRecords: '0 \u0c30\u0c3f\u0c15\u0c3e\u0c30\u0c4d\u0c21\u0c41\u0c32\u0c41',
    persisted: '\u0c28\u0c3f\u0c32\u0c4d\u0c35 \u0c1a\u0c47\u0c38\u0c3f\u0c28 \u0c30\u0c3f\u0c15\u0c3e\u0c30\u0c4d\u0c21\u0c41\u0c32\u0c41',
    dateError: '\u0c2a\u0c4d\u0c30\u0c3e\u0c30\u0c02\u0c2d \u0c24\u0c47\u0c26\u0c40 \u0c2e\u0c41\u0c17\u0c3f\u0c02\u0c2a\u0c41 \u0c24\u0c47\u0c26\u0c40 \u0c24\u0c30\u0c4d\u0c35\u0c3e\u0c24 \u0c09\u0c02\u0c21\u0c15\u0c42\u0c21\u0c26\u0c41.',
    authRequired: '\u0c38\u0c46\u0c28\u0c4d\u0c38\u0c3e\u0c30\u0c4d \u0c1a\u0c30\u0c3f\u0c24\u0c4d\u0c30\u0c28\u0c41 \u0c1a\u0c42\u0c21\u0c1f\u0c3e\u0c28\u0c3f\u0c15\u0c3f \u0c27\u0c43\u0c35\u0c40\u0c15\u0c30\u0c3f\u0c02\u0c1a\u0c2c\u0c21\u0c3f\u0c28 \u0c38\u0c46\u0c37\u0c28\u0c4d \u0c05\u0c35\u0c38\u0c30\u0c02.',
    unauthorized: '\u0c2e\u0c40 \u0c38\u0c46\u0c37\u0c28\u0c4d\u200c\u0c15\u0c41 \u0c38\u0c46\u0c28\u0c4d\u0c38\u0c3e\u0c30\u0c4d \u0c1a\u0c30\u0c3f\u0c24\u0c4d\u0c30\u0c28\u0c41 \u0c1a\u0c42\u0c38\u0c47 \u0c05\u0c27\u0c3f\u0c15\u0c3e\u0c30\u0c02 \u0c32\u0c47\u0c26\u0c41.',
    requestFailed: '\u0c1a\u0c30\u0c3f\u0c24\u0c4d\u0c30 \u0c05\u0c2d\u0c4d\u0c2f\u0c30\u0c4d\u0c25\u0c28 \u0c35\u0c3f\u0c2b\u0c32\u0c2e\u0c48\u0c02\u0c26\u0c3f',
    loadFailed: '\u0c38\u0c46\u0c28\u0c4d\u0c38\u0c3e\u0c30\u0c4d \u0c1a\u0c30\u0c3f\u0c24\u0c4d\u0c30\u0c28\u0c41 \u0c32\u0c4b\u0c21\u0c4d \u0c1a\u0c47\u0c2f\u0c32\u0c47\u0c15\u0c2a\u0c4b\u0c2f\u0c3e\u0c2e\u0c41.'
  }
}
export default function HistoryPage({
  token,
  operatingMode = 'iot',
  isDemoSession = false,
  data,
}) {
  const [language, setLanguage] = useState(getLang())
  useEffect(() => subscribeLang(setLanguage), [])
  const copy = HISTORY_TRANSLATIONS[language] || HISTORY_TRANSLATIONS.en

  const sessionMode = isDemoSession
    ? 'offline-demo'
    : operatingMode === 'simulation' ? 'simulation' : null

  const [sensor, setSensor] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const pageSize = 100

  const localRows = useMemo(
    () => getSessionRows(data),
    [data]
  )

  // Simulation and Offline Demo: current-session readings only.
  useEffect(() => {
    if (!sessionMode) return

    const filtered = filterSessionRows(
      localRows,
      sensor,
      startDate,
      endDate
    )

    setTotal(filtered.length)
    setItems(filtered.slice(offset, offset + pageSize))
    setLoading(false)
    setError('')
  }, [
    sessionMode,
    localRows,
    sensor,
    startDate,
    endDate,
    offset,
  ])

  // IoT: authenticated persisted database history.
  // Deliberately independent of live in-memory sensor data.
  useEffect(() => {
    if (sessionMode) return

    if (!token) {
      setItems([])
      setTotal(0)
      setError(copy.authRequired)
      return
    }

    const controller = new AbortController()

    async function loadHistory() {
      setLoading(true)
      setError('')

      try {
        const params = new URLSearchParams({
          limit: String(pageSize),
          offset: String(offset),
        })

        if (sensor !== 'all') {
          params.set('sensor', sensor)
        }

        if (startDate) {
          params.set(
            'start',
            new Date(`${startDate}T00:00:00`).toISOString()
          )
        }

        if (endDate) {
          const end = new Date(`${endDate}T00:00:00`)
          end.setDate(end.getDate() + 1)
          params.set('end', end.toISOString())
        }

        const response = await fetch(
          `${API}/sensors/history?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        )

        if (!response.ok) {
          throw new Error(
            response.status === 401 || response.status === 403
              ? copy.unauthorized
              : `${copy.requestFailed} (${response.status}).`
          )
        }

        const result = await response.json()

        setItems(
          Array.isArray(result.items) ? result.items : []
        )
        setTotal(Number(result.total) || 0)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || copy.loadFailed)
          setItems([])
          setTotal(0)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadHistory()

    return () => controller.abort()
  }, [
    token,
    sessionMode,
    sensor,
    startDate,
    endDate,
    offset,
  ])

  const chartRows = useMemo(
    () => [...items]
      .filter(row => Number.isFinite(Number(row.value)))
      .reverse()
      .map(row => ({
        ...row,
        chartTime: new Date(row.timestamp).toLocaleTimeString(),
        chartValue: Number(row.value),
      })),
    [items]
  )

  function resetFilters() {
    setSensor('all')
    setStartDate('')
    setEndDate('')
    setOffset(0)
  }

  function changeSensor(value) {
    setSensor(value)
    setOffset(0)
  }

  const sourceLabel = sessionMode === 'offline-demo'
    ? copy.offlineDemo
    : sessionMode === 'simulation'
      ? copy.simulation
      : copy.iot

  const selectedUnit = sensor === 'all'
    ? ''
    : SENSOR_UNITS[sensor]

  return (
    <main className="history-page">
      <header className="history-header">
        <div>
          <p className="history-eyebrow">{copy.eyebrow}</p>
          <h1>{copy.title}</h1>
          <p className="history-description">{copy.description}</p>
        </div>

        <div className="history-source">{sourceLabel}</div>
      </header>

      {sessionMode && (
        <div className="history-notice">
          {copy.sessionNotice}
        </div>
      )}

      <section className="history-filters">
        <label>
          {copy.sensor}
          <select
            value={sensor}
            onChange={event => changeSensor(event.target.value)}
          >
            {SENSOR_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>
                {option.value === 'all'
                  ? copy.allSensors
                  : copy[option.value] || option.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          {copy.from}
          <input
            type="date"
            value={startDate}
            onChange={event => {
              setStartDate(event.target.value)
              setOffset(0)
            }}
          />
        </label>

        <label>
          {copy.to}
          <input
            type="date"
            value={endDate}
            onChange={event => {
              setEndDate(event.target.value)
              setOffset(0)
            }}
          />
        </label>

        <button type="button" onClick={resetFilters}>
          {copy.clearFilters}
        </button>
      </section>

      {startDate && endDate && startDate > endDate && (
        <div className="history-error" role="alert">
          {copy.dateError}
        </div>
      )}

      {error && (
        <div className="history-error" role="alert">{error}</div>
      )}

      <section className="history-summary">
        <div>
          <span>{copy.total}</span>
          <strong>{total}</strong>
        </div>

        <div>
          <span>{copy.displayed}</span>
          <strong>{items.length}</strong>
        </div>

        <div>
          <span>{copy.dataSource}</span>
          <strong>{sessionMode ? (sessionMode === 'offline-demo' ? copy.offlineDemo : copy.simulation) : copy.persisted}</strong>
        </div>
      </section>

      <section className="history-panel">
        <div className="history-panel-heading">
          <h2>{copy.trend}</h2>
          <span>
            {sensor === 'all'
              ? copy.selectOne
              : `${sensor} · ${selectedUnit}`}
          </span>
        </div>

        {sensor === 'all' ? (
          <div className="history-empty">
            {copy.selectOne}
          </div>
        ) : chartRows.length ? (
          <div className="history-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartRows}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--history-grid)"
                />
                <XAxis dataKey="chartTime" />
                <YAxis />
                <Tooltip
                  labelFormatter={(label, payload) =>
                    payload?.[0]?.payload?.timestamp
                      ? formatTimestamp(payload[0].payload.timestamp)
                      : label
                  }
                  formatter={value => [
                    `${value} ${selectedUnit}`,
                    copy.reading,
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="chartValue"
                  stroke="#0e7490"
                  fill="#0e7490"
                  fillOpacity={0.16}
                  name={copy.reading}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="history-empty">
            {loading
              ? copy.loading
              : copy.empty}
          </div>
        )}
      </section>

      <section className="history-panel">
        <div className="history-panel-heading">
          <h2>{copy.details}</h2>
          <span>{copy.newest}</span>
        </div>

        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>{copy.timestamp}</th>
                <th>{copy.sensor}</th>
                <th>{copy.value}</th>
                <th>{copy.unit}</th>
                <th>{copy.quality}</th>
                <th>{copy.source}</th>
              </tr>
            </thead>

            <tbody>
              {items.map(row => (
                <tr key={row.id}>
                  <td>{formatTimestamp(row.timestamp)}</td>
                  <td>{copy[row.sensor_name] || row.sensor_name}</td>
                  <td>{Number(row.value).toFixed(3)}</td>
                  <td>{row.unit || '-'}</td>
                  <td>{row.quality || '-'}</td>
                  <td>{row.source || 'session'}</td>
                </tr>
              ))}

              {!items.length && (
                <tr>
                  <td colSpan="6" className="history-empty-cell">
                    {loading ? copy.loading : copy.empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="history-pagination">
          <span>
            {total
              ? `${offset + 1}-${Math.min(offset + items.length, total)} ${copy.of} ${total}`
              : copy.zeroRecords}
          </span>

          <div>
            <button
              type="button"
              disabled={offset === 0 || loading}
              onClick={() => setOffset(value => Math.max(0, value - pageSize))}
            >
              {copy.previous}
            </button>

            <button
              type="button"
              disabled={offset + pageSize >= total || loading}
              onClick={() => setOffset(value => value + pageSize)}
            >
              {copy.next}
            </button>
          </div>
        </div>
      </section>
    </main>
  )
}
