# IntelliWatch — Real-Time Anomaly Detection & Decision Support System

**AI-powered condition monitoring, anomaly detection, predictive maintenance, and operational decision support for rotating machinery.**

[![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-blue)](https://react.dev/)
[![Backend](https://img.shields.io/badge/Backend-FastAPI-green)](https://fastapi.tiangolo.com/)
[![Machine Learning](https://img.shields.io/badge/ML-XGBoost%20%7C%20Isolation%20Forest-orange)](https://xgboost.readthedocs.io/)
[![Edge Computing](https://img.shields.io/badge/Edge-Raspberry%20Pi-red)](https://www.raspberrypi.com/)

---

## 1. Project Overview

IntelliWatch is a real-time monitoring and decision-support platform designed to demonstrate intelligent condition monitoring of rotating machinery.

The system collects sensor measurements, processes telemetry, identifies abnormal operating patterns, estimates equipment health, and presents actionable information through a centralized web dashboard.

### Key features

- IoT-based sensor monitoring
- Real-time telemetry visualization
- Machine-learning-based anomaly detection
- Predictive maintenance and Remaining Useful Life (RUL) estimation
- Equipment health monitoring
- Role-based authentication and access control
- Maintenance history and service reporting
- Multilingual dashboard support
- Local and cloud-based application access

**Project objective:** Demonstrate how IoT, machine learning, and a centralized dashboard can support equipment condition monitoring and maintenance decisions.

> **Safety and validation notice:** IntelliWatch is an academic, simulation-first research and demonstration project. It is not a certified industrial safety controller, protective relay, or substitute for professionally validated machinery protection systems. Model predictions and thresholds require validation against actual equipment and operating conditions before practical use.

---

## 2. Quick Access — Live Applications

### Cloud deployment

| Component | URL |
|---|---|
| Frontend — latest known Vercel preview | https://miniproject5-dp6j9dncc-n0t7h1in-g.vercel.app/ |
| Backend — Render | https://intelliwatch-backend.onrender.com |
| Backend health endpoint | https://intelliwatch-backend.onrender.com/health |
| Registration status | https://intelliwatch-backend.onrender.com/auth/registration-status |
| FastAPI API documentation | https://intelliwatch-backend.onrender.com/docs |
| GitHub repository | https://github.com/LakshmiNarayana124/Miniproject5 |
| Render dashboard | https://dashboard.render.com/ |
| Vercel dashboard | https://vercel.com/dashboard |

**Deployment information**

- GitHub repository: `LakshmiNarayana124/Miniproject5`
- Render service: `intelliwatch-backend`
- Render branch: `main`
- Render backend: `https://intelliwatch-backend.onrender.com`
- Vercel project: `miniproject5`
- Frontend preview URL: latest previously known deployment URL.

**Deployment protocol:** All public cloud application links use HTTPS. The Vercel preview URL may change when a new deployment is created. Check the Vercel dashboard for the latest deployment URL.

---

## 3. Local and Network Access

Cloud deployment uses HTTPS. Local development addresses below use HTTP unless local HTTPS certificates have been configured.

### 3.1 Local development — same computer

| Service | URL |
|---|---|
| Frontend — Vite | http://localhost:5173 |
| Backend — FastAPI | http://localhost:8000 |
| Backend API documentation | http://localhost:8000/docs |
| Backend health endpoint | http://localhost:8000/health |

### 3.2 LAN / Wi-Fi access — other devices

Replace `<PC-LAN-IP>` with the development computer's actual local IPv4 address.

| Service | URL |
|---|---|
| Frontend | http://<PC-LAN-IP>:5173 |
| Backend | http://<PC-LAN-IP>:8000 |
| API documentation | http://<PC-LAN-IP>:8000/docs |

Find the local IPv4 address using PowerShell:

```powershell
ipconfig
```

Look for the active Wi-Fi or Ethernet adapter's IPv4 Address.

For LAN development:

- The Vite development server must bind to an appropriate network interface.
- FastAPI/Uvicorn must bind to an appropriate network interface.
- Windows Firewall must allow the required development ports.
- Both devices must be connected to a network that permits communication between them.
- The frontend API configuration must point to the reachable backend address.

### 3.3 Raspberry Pi access

Replace `<PI-LAN-IP>` with the Raspberry Pi's actual LAN IPv4 address.

| Component | Address |
|---|---|
| Raspberry Pi | http://<PI-LAN-IP> |
| Backend, if hosted on Pi | http://<PI-LAN-IP>:8000 |
| Backend API documentation | http://<PI-LAN-IP>:8000/docs |

These are local-network development addresses. Use HTTPS if local TLS certificates and HTTPS hosting have been configured.

---

## 4. Quick Source-Code Access

### 4.1 GitHub repository

**Permanent repository:**

https://github.com/LakshmiNarayana124/Miniproject5

| Resource | Direct link |
|---|---|
| Backend source | [Backend](https://github.com/LakshmiNarayana124/Miniproject5/tree/main/Backend) |
| Frontend source | [Frontend](https://github.com/LakshmiNarayana124/Miniproject5/tree/main/frontend) |
| Backend tests | [Backend tests](https://github.com/LakshmiNarayana124/Miniproject5/tree/main/Backend/tests) |
| Frontend components | [React components](https://github.com/LakshmiNarayana124/Miniproject5/tree/main/frontend/src/components) |
| Frontend assets | [Public assets](https://github.com/LakshmiNarayana124/Miniproject5/tree/main/frontend/public) |
| Project README | [README.md](https://github.com/LakshmiNarayana124/Miniproject5/blob/main/README.md) |

### 4.2 Important backend modules

| File | Responsibility |
|---|---|
| `Backend/server.py` | FastAPI application and API routes |
| `Backend/auth.py` | Authentication, Firebase integration, and role validation |
| `Backend/database.py` | Database connectivity and shared database helpers |
| `Backend/auth_security_store.py` | Authentication security and rate-limiting storage |
| `Backend/inference.py` | Machine-learning inference integration |
| `Backend/equipment_controller.py` | Equipment control and safety-related logic |
| `Backend/lcd_relay_module.py` | LCD and relay integration |
| `Backend/iot_layer.py` | IoT communication and sensor integration |

### 4.3 Important frontend modules

| File | Responsibility |
|---|---|
| `frontend/src/App.jsx` | Main React application |
| `frontend/src/App.css` | Main application styling |
| `frontend/src/i18n.js` | Language and localization support |
| `frontend/src/sensors.js` | Sensor-related frontend logic |
| `frontend/src/components/LoginPage.jsx` | Authentication interface |
| `frontend/src/components/SensorPage.jsx` | Sensor monitoring interface |
| `frontend/src/components/MLStatusPanel.jsx` | ML status and equipment health |
| `frontend/src/components/Chatbot.jsx` | Assistant interface |
| `frontend/src/components/ServiceReport.jsx` | Service reporting interface |
| `frontend/src/components/HistoryPage.jsx` | Monitoring history interface |
| `frontend/src/components/ProfilePage.jsx` | User profile interface |
| `frontend/src/components/SettingsPage.jsx` | Application settings |

---

## 5. System Architecture

```text
        PHYSICAL / SIMULATED EQUIPMENT
                     |
                     v
           IoT SENSOR ACQUISITION
                     |
        +------------+-------------+
        |            |             |
        v            v
