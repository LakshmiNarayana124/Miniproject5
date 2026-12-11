# IntelliWatch
### Real-Time Anomaly Detection & Decision Support System

IntelliWatch is an AI/ML-powered condition-monitoring and decision-support platform designed to identify abnormal operating conditions in industrial equipment using sensor data, machine learning, and IoT integration.

The system combines vibration, temperature, and electrical-current monitoring with anomaly classification, predictive maintenance insights, alert management, equipment visualization, and remote monitoring.

IntelliWatch is developed as an academic hardware-software prototype demonstrating real-time monitoring, anomaly detection, predictive maintenance concepts, and IoT-based decision support.

---

## Live Deployment

| Component | URL |
|---|---|
| **Latest Vercel Production Deployment** | https://miniproject5-nt41n1fun-n0t7h1in-g.vercel.app/ |
| **Vercel Branch Alias** | https://miniproject5-git-deploy-intelliwatch-dec-2026-n0t7h1in-g.vercel.app/ |
| **Production URL** | https://miniproject5.vercel.app/ |
| **Backend API (Render)** | https://intelliwatch-backend.onrender.com/ |
| **Backend Health Check** | https://intelliwatch-backend.onrender.com/health |
| **API Documentation** | https://intelliwatch-backend.onrender.com/docs |
| **OpenAPI Specification** | https://intelliwatch-backend.onrender.com/openapi.json |
| **Registration Status** | https://intelliwatch-backend.onrender.com/auth/registration-status |

The Vercel branch alias and latest immutable deployment URL were verified against the Vercel deployment records. The Render service URL is the configured backend address.

---

## Table of Contents

1. Project Overview
2. Key Features
3. Research and Dataset
4. System Architecture
5. Hardware Components
6. Raspberry Pi 3B Setup
7. Raspberry Pi Terminal Configuration
8. Network Connectivity and Multi-Adapter Support
9. Machine Learning and Predictive Analytics
10. Monitoring and Decision Support
11. Safety and Control Logic
12. Application Modules
13. Technology Stack
14. Repository Structure
15. Local Development Setup
16. Backend Configuration
17. Frontend Configuration
18. Deployment
19. Testing and Verification
20. Security Considerations
21. Project Information
22. References

---

## 1. Project Overview

Industrial equipment can develop abnormal operating conditions due to excessive vibration, temperature variations, electrical irregularities, and changing operating conditions.

IntelliWatch provides a monitoring and decision-support environment that:

- Collects equipment condition data from connected sensors.
- Processes sensor readings for monitoring and analysis.
- Detects abnormal operating conditions using machine learning.
- Classifies equipment conditions into Normal, Warning, and Critical states.
- Provides predictive maintenance insights.
- Displays equipment status through a web-based dashboard.
- Supports IoT-based sensor integration and remote monitoring.

The platform combines a physical IoT prototype with an advanced software monitoring and analytics system.

## 2. Key Features

### Real-Time Monitoring
- Vibration monitoring.
- Temperature monitoring.
- Electrical-current monitoring.
- Live sensor-data visualization.
- Equipment condition indicators.

### AI/ML-Based Analysis
- XGBoost-based anomaly classification.
- Isolation Forest anomaly detection.
- Adaptive thresholding.
- Incremental learning concepts.
- Concept drift monitoring.
- ONNX-based GRU model integration.

### Predictive Maintenance
- Remaining Useful Life (RUL) estimation.
- Equipment health insights.
- Predictive maintenance indicators.
- Warning and critical condition identification.

### Application Features
- Dashboard and equipment overview.
- Sensor monitoring.
- Equipment Explorer.
- Vision module.
- Alert and history management.
- User profile and settings.
- Role-based administration.
- Multilingual interface.

## 3. Research and Dataset

The project uses publicly available research data to support machine learning development and experimentation.

**Research dataset:**

- Dataset: KAIST-related research dataset used in the project.
- Dataset reference: https://data.mendeley.com/datasets/ztmf3m7h5x
- Research DOI: https://doi.org/10.1016/j.dib.2023.109049

The dataset supports model development and experimentation. It should not be interpreted as a substitute for calibration and validation using the actual target equipment.

## 4. System Architecture

IntelliWatch follows a hardware-to-cloud monitoring architecture.

```text
+-------------------------------+
|       Physical Equipment      |
+-------------------------------+
                |
                v
+-------------------------------+
|       Sensor Layer            |
|                               |
| ADXL345  - Vibration          |
| DS18B20  - Temperature        |
| ACS712  - Current             |
| ADS1115  - Analog Conversion  |
+-------------------------------+
                |
                v
+-------------------------------+
|      Raspberry Pi 3B          |
|                               |
| Sensor Acquisition            |
| Data Processing               |
| Network Communication         |
+-------------------------------+
                |
                v
+-------------------------------+
|       Secure Communication    |
|                               |
| Localhost / LAN / Wi-Fi       |
| Ethernet / Cloud              |
+-------------------------------+
                |
                v
+-------------------------------+
|       FastAPI Backend         |
|                               |
| API Services                  |
| Authentication                |
| Database                      |
| ML Inference                  |
| Decision Support              |
+-------------------------------+
                |
                v
+-------------------------------+
|       React Frontend          |
|                               |
| Dashboard                     |
| Sensor Monitoring             |
| Equipment Explorer            |
| Alerts and History            |
| Administration                |
+-------------------------------+
```

The Raspberry Pi is intended for sensor acquisition and communication. Computationally intensive ML inference remains on the backend, avoiding unnecessary heavy model installation on the Raspberry Pi.

## 5. Hardware Components

| Component | Purpose |
|---|---|
| Raspberry Pi 3B | IoT processing and sensor interface |
| ADXL345 | Vibration measurement |
| DS18B20 | Temperature measurement |
| ACS712 30A | Electrical-current sensing |
| ADS1115 | Analog-to-digital conversion |
| Relay Module | Hardware switching interface |
| Breadboard and Jumper Wires | Hardware connections |
| Power Supply | Raspberry Pi and sensor power |

### Sensor Responsibilities

- **ADXL345:** Measures acceleration and vibration-related signals.
- **DS18B20:** Measures temperature.
- **ACS712:** Provides current-sensing output.
- **ADS1115:** Provides analog-to-digital conversion for supported analog sensor signals.
- **Relay:** Provides a hardware switching interface for the prototype.

Actual wiring, voltage levels, sensor calibration, and electrical isolation must be checked against the component datasheets before connecting hardware.

## 6. Raspberry Pi 3B Setup

The Raspberry Pi 3B acts as the local IoT acquisition and communication device.

### Initial Setup

1. Install Raspberry Pi OS on the microSD card.
2. Boot the Raspberry Pi.
3. Connect it to the required network.
4. Enable SSH if remote terminal access is required.
5. Connect the sensor hardware using the verified wiring configuration.
6. Verify the sensor interfaces before starting acquisition.
7. Configure the device to communicate with the IntelliWatch backend using the project's supported communication implementation.

### Verify the Raspberry Pi

Run the following commands on the Raspberry Pi:

```bash
hostname
hostname -I
uname -m
cat /etc/os-release
python3 --version
python3 -m pip --version
```

### Check System Resources

```bash
free -h
df -h
lscpu
vcgencmd measure_temp
```

These commands help verify available memory, storage, CPU information, and device temperature.

### Enable Required Interfaces

For I2C:

```bash
sudo raspi-config
```

Navigate to:

```text
Interface Options
    -> I2C
    -> Enable
```

Verify I2C:

```bash
ls /dev/i2c*
sudo i2cdetect -y 1
```

For the DS18B20 One-Wire interface, verify:

```bash
ls /sys/bus/w1/devices/
```

Verify GPIO devices:

```bash
ls /dev/gpiochip*
```

The detected devices depend on the connected hardware, enabled interfaces, drivers, and wiring.

## 7. Raspberry Pi Terminal Configuration

All Raspberry Pi-specific commands should be executed in the Raspberry Pi Terminal or an authenticated SSH session connected to the Raspberry Pi.

### Step 1: Identify the Device

```bash
hostname
hostname -I
ip -br addr
ip route
```

### Step 2: Verify Network Connectivity

```bash
ping -c 4 <router-ip-address>
```

Replace the placeholder with the actual gateway address shown by:

```bash
ip route
```

### Step 3: Connect from a Windows PC

Open PowerShell:

```powershell
ssh <pi-username>@<raspberry-pi-ip>
```

Replace the placeholders with the configured Raspberry Pi username and current device IP address.

### Step 4: Verify Python Environment

```bash
python3 --version
python3 -m pip --version
```

Create an isolated environment for the Raspberry Pi acquisition software if required by the existing project:

```bash
python3 -m venv intelliwatch-venv
source intelliwatch-venv/bin/activate
```

Do not install the complete backend ML dependency set on the Raspberry Pi by default. The intended architecture keeps computationally intensive ML inference on the backend.

### Step 5: Access the Project

If the project repository is required on the Raspberry Pi:

```bash
git clone https://github.com/LakshmiNarayana124/Miniproject5.git
cd Miniproject5
```

Use the existing, verified sensor-acquisition entry point and configuration from the repository. Do not substitute an invented acquisition script or API endpoint.

### Step 6: Verify Backend Availability

```bash
curl -i https://intelliwatch-backend.onrender.com/health
```

A successful health response confirms backend availability. It does not, by itself, confirm that physical sensor telemetry is being received.

## 8. Network Connectivity and Multi-Adapter Support

IntelliWatch is designed to support different development, hardware communication, and deployment environments.

### Supported Network Environments

| Network Type | Intended Usage |
|---|---|
| Localhost | Frontend and backend running on the same machine |
| Wi-Fi | Wireless PC-to-device or local network communication |
| Wi-Fi 3 | Additional wireless adapter when available |
| Ethernet | Wired local network communication |
| vEthernet (WSL) | Virtual networking for WSL development environments |
| Raspberry Pi Wi-Fi | Wireless Raspberry Pi connectivity |
| Raspberry Pi Ethernet | Wired Raspberry Pi connectivity |
| Cloud / Internet | Remote frontend-to-backend communication |

### Localhost Configuration

Frontend:

```text
http://localhost:5173
```

Backend:

```text
http://localhost:8001
```

Frontend API configuration:

```env
VITE_API_URL=http://localhost:8001
```

### LAN Configuration

For devices on the same local network, use the actual reachable IP address of the computer hosting the backend.

Example:

```text
Frontend: https://<host-lan-ip>:5173
Backend:  https://<host-lan-ip>:8001
```

Configure the frontend API URL to match the actual backend address and protocol.

### Raspberry Pi Network Connectivity

The Raspberry Pi can connect through:

- Wi-Fi.
- Ethernet.

The connection method should be selected based on network availability and reliability.

### Multi-Adapter Considerations

A computer may have several network adapters simultaneously:

- Wi-Fi.
- Additional Wi-Fi adapters.
- Ethernet.
- vEthernet (WSL).
- Other virtual network interfaces.

The presence of an adapter does not prove that it can communicate with the Raspberry Pi or backend.

For every intended connection, verify:

1. The adapter is enabled and connected.
2. The correct network interface and IP address are identified.
3. The Raspberry Pi and host have a reachable network path.
4. Required firewall rules permit the connection.
5. The backend endpoint is reachable.
6. Actual authenticated application communication succeeds.

Avoid hardcoding a Raspberry Pi IP address because DHCP assignments can change. Use a stable device identity and secure configuration.

## 9. Machine Learning and Predictive Analytics

IntelliWatch combines multiple machine learning approaches for condition monitoring.

### XGBoost Classification

Classifies operating conditions into:

- Normal
- Warning
- Critical

### Isolation Forest

Provides an anomaly-detection approach for identifying unusual sensor patterns.

### Adaptive Thresholding

Supports adaptive monitoring boundaries based on the configured monitoring logic.

### Incremental Learning

Supports model updates using additional data where the implemented training workflow permits.

### Concept Drift

Supports monitoring for changes in the underlying data distribution.

### ONNX GRU

The project includes ONNX-based GRU integration for sequence-oriented analysis.

### Remaining Useful Life

The application uses the following RUL status categories:

| Status | Project Indicator |
|---|---|
| Stable | Normal predicted condition |
| Warning | Less than 72 hours |
| Soon | Less than 24 hours |
| Imminent | Less than 4 hours |

These are project-level prediction categories and should not be treated as guaranteed equipment failure times.

## 10. Monitoring and Decision Support

### Sensor Monitoring

The platform provides monitoring for:

- Vibration.
- Temperature.
- Electrical current.

### Configured Project Thresholds

| Parameter | Project Threshold |
|---|---:|
| Vibration | 4.5 mm/s |
| Temperature | 80°C |
| Current | 16.5 A |

The temperature and current values are project-configured simulation and monitoring boundaries. They are not universal industrial safety limits or verified operating limits for every motor.

### Calibration

The application may display a calibration state while collecting the required initial readings.

The current project calibration indicator uses 12 readings before transitioning from the initial calibration state.

## 11. Safety and Control Logic

IntelliWatch includes a decision-support and safety-oriented control architecture.

### Operating States

| Condition | Decision State |
|---|---|
| Normal | RUN |
| Warning | DE_RATE |
| Critical | SHUTDOWN |

### Safety Features

- Role-based access to control operations.
- Critical-state latching.
- Authorized reset workflow.
- Shadow-only hardware integration mode.
- Physical GPIO actuation disabled in shadow-only mode.

### Authorized Roles

- ADMIN
- OPERATOR
- MAINTENANCE_ENGINEER

The prototype demonstrates monitoring and decision-support behavior. It is not a certified industrial safety controller or a replacement for independent emergency-stop and protection systems.

## 12. Application Modules

| Module | Purpose |
|---|---|
| Dashboard | Overall equipment condition and system overview |
| Sensors | Sensor monitoring and live readings |
| Equipment Explorer | Equipment analysis and ML insights |
| Vision | Vision-related monitoring functionality |
| History | Historical monitoring information |
| Profile | User profile management |
| Settings | Application preferences |
| User Management | Administrative user management |
| Chatbot | Application assistance interface |
| About | Project information |

The application also includes multilingual interface support for:

- English
- Hindi
- Kannada
- Tamil
- Telugu

## 13. Technology Stack

### Frontend

- React
- Vite
- JavaScript
- CSS
- Three.js

### Backend

- Python
- FastAPI
- Pydantic
- Uvicorn

### Machine Learning

- XGBoost
- Scikit-learn
- NumPy
- Pandas
- ONNX Runtime
- GRU-based sequence model integration

### Database and Authentication

- SQLite local database support
- PostgreSQL support
- Firebase Authentication integration

### Hardware and IoT

- Raspberry Pi 3B
- ADXL345
- DS18B20
- ACS712
- ADS1115
- Relay module

### Deployment

- Vercel — Frontend
- Render — Backend
- GitHub — Source control

## 14. Repository Structure

```text
Miniproject5/
│
├── Backend/
│   ├── main application and API services
│   ├── database/
│   ├── models/
│   ├── authentication/
│   ├── monitoring/
│   └── ML-related modules
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   └── application modules
│   ├── public/
│   └── package.json
│
├── README.md
└── project configuration files
```

The repository may contain additional files and modules as development progresses.

## 15. Local Development Setup

### Prerequisites

- Git
- Node.js and npm
- Python
- A supported browser
- Required environment configuration

### Clone the Repository

```bash
git clone https://github.com/LakshmiNarayana124/Miniproject5.git
cd Miniproject5
```

### Backend Setup

Open a terminal:

```bash
cd Backend
python -m venv venv
```

Activate the environment on Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Install the dependencies specified by the project's backend requirements file:

```powershell
pip install -r requirements.txt
```

Start the backend using the repository's configured application entry point. The local API is expected at:

```text
http://localhost:8001
```

### Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Configure the frontend API URL:

```env
VITE_API_URL=http://localhost:8001
```

Start the development server:

```bash
npm run dev
```

The local frontend is expected at:

```text
http://localhost:5173
```

Use the actual configured HTTPS development setup when working with local certificates.

## 16. Backend Configuration

The backend provides API services for:

- Authentication.
- Sensor data processing.
- Equipment monitoring.
- ML inference.
- Alerts and decision support.
- Database operations.
- Administrative functionality.

### Environment Variables

Configure the environment variables required by the existing backend configuration.

Examples of configuration names include:

```env
DATABASE_URL=
FIREBASE_PROJECT_ID=
```

Additional authentication, security, database, and service configuration values may be required.

Do not commit credentials, private keys, service-account files, or production secrets to GitHub.

## 17. Frontend Configuration

The frontend communicates with the backend through its configured API base URL.

Example:

```env
VITE_API_URL=https://intelliwatch-backend.onrender.com
```

For local development:

```env
VITE_API_URL=http://localhost:8001
```

Use the appropriate configuration for the target environment and ensure the backend permits the intended frontend origin.

## 18. Deployment

### Frontend — Vercel

**Latest verified Production deployment:**

https://miniproject5-nt41n1fun-n0t7h1in-g.vercel.app/

**Production URL:**

https://miniproject5.vercel.app/

**Branch alias:**

https://miniproject5-git-deploy-intelliwatch-dec-2026-n0t7h1in-g.vercel.app/

### Backend — Render

**Backend service:**

https://intelliwatch-backend.onrender.com/

**Health endpoint:**

https://intelliwatch-backend.onrender.com/health

**API documentation:**

https://intelliwatch-backend.onrender.com/docs

### Source Repository

https://github.com/LakshmiNarayana124/Miniproject5

### Deployment Branch

https://github.com/LakshmiNarayana124/Miniproject5/tree/deploy/intelliwatch-dec-2026

The Vercel frontend and Render backend are deployed independently. A successful frontend deployment does not automatically confirm that the backend has completed its deployment or that frontend-to-backend communication is functioning.

## 19. Testing and Verification

Recommended verification areas:

### Frontend

- Application loads successfully.
- Navigation works.
- Dashboard components render.
- Sensor and equipment pages load.
- Profile and settings pages work.
- Authentication flows work.

### Backend

- Health endpoint responds.
- API documentation loads.
- Database initialization succeeds.
- Authentication endpoints respond as expected.
- Sensor and monitoring APIs behave correctly.

### Hardware

- Raspberry Pi boots successfully.
- Sensor interfaces are detected.
- Sensor readings are available.
- Network communication is established.
- Backend telemetry reception is verified.

### Integration

- Frontend connects to the configured backend.
- Authentication works across the deployed environment.
- Sensor data reaches the intended backend service.
- Monitoring and alert workflows operate correctly.

A successful HTTP response alone does not establish complete hardware-to-cloud integration.

## 20. Security Considerations

- Keep production secrets outside source control.
- Use secure communication for remote connections.
- Restrict administrative and maintenance operations by role.
- Validate incoming sensor data.
- Protect authentication and API endpoints.
- Configure allowed frontend origins appropriately.
- Avoid exposing Raspberry Pi credentials.
- Use authorized SSH access.
- Verify hardware actuation permissions before enabling physical control.

## 21. Project Information

**Project Name:** IntelliWatch

**Project Category:** AI/ML, IoT, Predictive Maintenance

**Project Type:** Academic Hardware-Software Prototype

**Primary Objective:** Real-time equipment condition monitoring and anomaly-based decision support.

**Hardware Platform:** Raspberry Pi 3B

**Frontend Deployment:** Vercel

**Backend Deployment:** Render

**Source Repository:** https://github.com/LakshmiNarayana124/Miniproject5

## 22. References

1. ISO 10816-3 — Mechanical vibration evaluation of machine vibration.
2. ISO 13373-1 — Condition monitoring and diagnostics of machines.
3. ISO 13381-1 — Condition monitoring and diagnostics of machines — Prognostics.
4. IEC 60034-1 — Rotating electrical machines.
5. IEC 62443 — Industrial communication networks and security.
6. Research dataset: https://data.mendeley.com/datasets/ztmf3m7h5x
7. Research DOI: https://doi.org/10.1016/j.dib.2023.109049

---

## License

This project is developed for academic and prototype demonstration purposes. Refer to the repository for applicable licensing and usage information.
