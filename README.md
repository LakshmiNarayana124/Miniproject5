# IntelliWatch
### Real-Time Anomaly Detection & Decision Support System

**IntelliWatch** is an AI/ML-powered condition-monitoring and decision-support platform designed to identify abnormal operating conditions in industrial equipment using sensor data, machine learning, and IoT integration.

The system combines vibration, temperature, and electrical-current monitoring with anomaly classification, predictive maintenance insights, alert management, equipment visualization, and remote monitoring.

Developed as an academic hardware-software prototype, IntelliWatch demonstrates real-time monitoring, anomaly detection, predictive maintenance concepts, and IoT-based decision support.

---

## Live Deployment

| Component | URL |
|---|---|
| Latest Vercel Deployment | https://miniproject5-58xh4ht35-n0t7h1in-g.vercel.app/ |
| Vercel Branch Alias | https://miniproject5-git-deploy-intelliwatch-dec-2026-n0t7h1in-g.vercel.app/ |
| Production Application | https://miniproject5.vercel.app/ |
| Backend API (Render) | https://intelliwatch-backend.onrender.com/ |
| Backend Health Check | https://intelliwatch-backend.onrender.com/health |
| API Documentation | https://intelliwatch-backend.onrender.com/docs |
| OpenAPI Specification | https://intelliwatch-backend.onrender.com/openapi.json |
| Registration Status | https://intelliwatch-backend.onrender.com/auth/registration-status |

The Vercel deployment URLs and branch alias are provided as project deployment references. The Render URL is the configured backend address.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Key Features](#2-key-features)
3. [Research and Dataset](#3-research-and-dataset)
4. [System Architecture](#4-system-architecture)
5. [Hardware Components](#5-hardware-components)
6. [Raspberry Pi 3B Setup](#6-raspberry-pi-3b-setup)
7. [Raspberry Pi Terminal Configuration](#7-raspberry-pi-terminal-configuration)
8. [Network Connectivity and Multi-Adapter Support](#8-network-connectivity-and-multi-adapter-support)
9. [Machine Learning and Predictive Analytics](#9-machine-learning-and-predictive-analytics)
10. [Monitoring and Decision Support](#10-monitoring-and-decision-support)
11. [Safety and Control Logic](#11-safety-and-control-logic)
12. [Application Modules](#12-application-modules)
13. [Technology Stack](#13-technology-stack)
14. [Repository Structure](#14-repository-structure)
15. [Local Development Setup](#15-local-development-setup)
16. [Backend Configuration](#16-backend-configuration)
17. [Frontend Configuration](#17-frontend-configuration)
18. [Deployment](#18-deployment)
19. [Testing and Verification](#19-testing-and-verification)
20. [Security Considerations](#20-security-considerations)
21. [Project Information](#21-project-information)
22. [References](#22-references)

---

## 1. Project Overview

Industrial equipment can develop abnormal operating conditions due to excessive vibration, temperature variations, electrical irregularities, and changing operating conditions.

IntelliWatch provides an integrated monitoring and decision-support environment that:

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
- Hardware and simulation monitoring modes.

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
- Historical condition analysis.

### Application Features

- Interactive dashboard and equipment overview.
- Sensor monitoring.
- Equipment Explorer.
- Vision module.
- Alert and history management.
- User profile and settings.
- Role-based administration.
- Multilingual interface.

## 3. Research and Dataset

The project uses publicly available research data to support machine learning development and experimentation.

**Research Dataset**

- Dataset: KAIST-related research dataset used in the project.
- Dataset reference: https://data.mendeley.com/datasets/ztmf3m7h5x
- Research DOI: https://doi.org/10.1016/j.dib.2023.109049

The dataset supports model development and experimentation. It should not be interpreted as a substitute for calibration and validation using the actual target equipment.

## 4. System Architecture

IntelliWatch follows a hardware-to-cloud monitoring architecture.

```text
+--------------------------------+
|        Physical Equipment      |
+--------------------------------+
                 |
                 v
+--------------------------------+
|          Sensor Layer          |
|                                |
| ADXL345  - Vibration           |
| DS18B20  - Temperature         |
| ACS712   - Current             |
| ADS1115  - Analog Conversion   |
+--------------------------------+
                 |
                 v
+--------------------------------+
|         Raspberry Pi 3B        |
|                                |
| Sensor Acquisition             |
| Data Processing                |
| Network Communication          |
+--------------------------------+
                 |
                 v
+--------------------------------+
|      Secure Communication      |
|                                |
| Localhost / LAN / Wi-Fi        |
| Ethernet / Cloud               |
+--------------------------------+
                 |
                 v
+--------------------------------+
|         FastAPI Backend        |
|                                |
| API Services                   |
| Authentication                 |
| Database                       |
| ML Inference                   |
| Decision Support               |
+--------------------------------+
                 |
                 v
+--------------------------------+
|         React Frontend         |
|                                |
| Dashboard                      |
| Sensor Monitoring              |
| Equipment Explorer              |
| Alerts and History             |
| Administration                 |
+--------------------------------+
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
| 4-Channel Relay Module | Hardware switching interface |
| LCD 16x2 HD44780 | Local status display |
| PCF8574 | LCD I²C interface |
| LDR | Light detection |
| Breadboard and Jumper Wires | Hardware connections |
| Power Supply | Raspberry Pi and sensor power |

### Sensor Responsibilities

- **ADXL345:** Measures acceleration and vibration-related signals.
- **DS18B20:** Measures temperature.
- **ACS712:** Provides current-sensing output.
- **ADS1115:** Provides analog-to-digital conversion for supported analog sensor signals.
- **Relay Module:** Provides a hardware switching interface.
- **LCD:** Displays local equipment condition and sensor information.
- **LDR:** Provides light-level detection through its digital output.

### Hardware Interface Configuration

| Component | Interface | Configuration |
|---|---|---|
| ADXL345 | I²C | I²C bus |
| ADS1115 | I²C | Address `0x48` |
| DS18B20 | 1-Wire | GPIO4 |
| LCD PCF8574 | I²C | Address `0x27` |
| Relay MAIN | GPIO | GPIO17 |
| Relay DERATE | GPIO | GPIO27 |
| Relay LIGHT_ZONE_1 | GPIO | GPIO22 |
| Relay LIGHT_ZONE_2 | GPIO | GPIO23 |
| LDR Digital Output | GPIO | GPIO24 |

The ADS1115 supports analog acquisition, including the ACS712 current signal and the configured analog temperature input.

Actual wiring, voltage levels, sensor calibration, and electrical isolation must be checked against the component datasheets before connecting hardware.

## 6. Raspberry Pi 3B Setup

The Raspberry Pi 3B acts as the local IoT acquisition and communication device.

### Initial Setup

1. Install Raspberry Pi OS on the microSD card.
2. Boot the Raspberry Pi.
3. Connect it to Wi-Fi or Ethernet.
4. Enable I²C and 1-Wire interfaces.
5. Enable SSH for remote administration.
6. Install Python and the required libraries.
7. Connect the supported sensors.
8. Verify sensor communication.
9. Configure the IntelliWatch acquisition service.
10. Connect the Raspberry Pi to the backend through the configured network interface.

### Interface Verification

Enable the required interfaces through Raspberry Pi configuration.

Verify I²C devices:

```bash
i2cdetect -y 1
```

Expected addresses:

- `0x48` — ADS1115.
- `0x27` — LCD PCF8574.

Verify the 1-Wire sensor:

```bash
ls /sys/bus/w1/devices/
```

The Raspberry Pi should identify the connected DS18B20 device.

### Sensor Acquisition

The acquisition layer should:

- Validate sensor availability.
- Identify hardware-originated readings.
- Handle communication errors.
- Avoid silently substituting simulated readings for failed hardware readings.
- Maintain appropriate sensor calibration and conversion.

## 7. Raspberry Pi Terminal Configuration

The Raspberry Pi can be administered remotely using SSH.

### Connect through SSH

```powershell
ssh raj@<RASPBERRY_PI_IP>
```

### Verify Raspberry Pi Status

```bash
hostname
hostname -I
uname -a
free -h
df -h
vcgencmd measure_temp
vcgencmd get_throttled
```

### Verify I²C

```bash
i2cdetect -y 1
```

### Verify 1-Wire

```bash
ls /sys/bus/w1/devices/
```

### Python Virtual Environment

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
```

Install the required dependencies using the appropriate project requirements file.

### Hardware Library Verification

```bash
python -c "import smbus2; print('I2C available')"
```

Hardware libraries should be installed in the appropriate isolated environment.

## 8. Network Connectivity and Multi-Adapter Support

IntelliWatch supports network communication between the Raspberry Pi, backend, and frontend.

### Supported Network Types

- Wi-Fi connectivity.
- Ethernet connectivity.
- Localhost development.
- Local Area Network (LAN).
- Cloud-based communication.

### Network Architecture

```text
             Windows PC
                 |
          Wi-Fi / Ethernet
                 |
             LAN Network
                 |
        +--------+--------+
        |                 |
   Raspberry Pi       Mobile Device
        |                 |
        +--------+--------+
                 |
           FastAPI Backend
                 |
            Cloud Services
                 |
           React Frontend
```

### Network Configuration Requirements

1. The Raspberry Pi must have network connectivity.
2. The backend must expose the required API endpoints.
3. The frontend must use the correct backend URL.
4. CORS must permit authorized frontend origins.
5. WebSocket communication must use the correct network address.
6. Firewall rules must permit required traffic.
7. Localhost URLs must not be used by remote devices to access the PC backend.
8. HTTPS should be used for production communication.

### Multi-Adapter Support

The system is designed to accommodate multiple network adapters, including Wi-Fi and Ethernet.

Network configuration should identify the active interface and use the appropriate reachable IP address rather than assuming a fixed adapter.

## 9. Machine Learning and Predictive Analytics

IntelliWatch combines machine learning techniques with sensor-based condition monitoring.

### XGBoost

XGBoost is used for supervised anomaly classification based on extracted sensor features.

Its role includes:

- Identifying abnormal operating patterns.
- Classifying equipment conditions.
- Supporting condition-based decision-making.

### Isolation Forest

Isolation Forest provides an unsupervised anomaly-detection approach.

It helps identify unusual sensor patterns that differ from the learned normal operating distribution.

### Adaptive Thresholding

Adaptive thresholding supports condition evaluation using operating measurements and configured limits.

This helps the monitoring system account for variations in equipment operating conditions.

### Incremental Learning

Incremental learning concepts support the possibility of updating model knowledge as additional sensor observations become available.

### Concept Drift Monitoring

Concept drift monitoring helps identify changes in data distributions that could affect model reliability.

### ONNX-Based GRU Integration

The project incorporates an ONNX-based Gated Recurrent Unit (GRU) model for sequence-based analysis.

GRU models are useful for learning temporal relationships in sensor data.

### Remaining Useful Life (RUL)

The RUL component provides predictive maintenance estimates.

| RUL Estimate | Interpretation |
|---|---|
| Stable | Normal estimated condition |
| Below 72 hours | Warning |
| Below 24 hours | Soon |
| Below 4 hours | Imminent |

RUL estimates are predictive indicators, not guaranteed equipment failure times.

## 10. Monitoring and Decision Support

The monitoring layer combines sensor readings, ML predictions, and configured thresholds.

### Sensor Monitoring

The system monitors:

- Vibration.
- Temperature.
- Electrical current.
- Additional supported sensor channels.

### Equipment Condition Classification

| Condition | Description |
|---|---|
| NORMAL | Equipment measurements remain within configured operating conditions. |
| WARNING | Abnormal measurements or developing equipment issues require attention. |
| CRITICAL | Severe abnormal conditions require immediate investigation and appropriate action. |

### Decision Support

The backend combines:

- Sensor measurements.
- Threshold evaluation.
- ML anomaly predictions.
- Equipment condition information.
- Historical observations.
- Predictive maintenance indicators.

The resulting information is presented through the dashboard to assist users in making maintenance decisions.

## 11. Safety and Control Logic

IntelliWatch is an academic hardware-software prototype and decision-support platform. It is not a certified industrial safety controller.

### Configured Reference Thresholds

| Parameter | Reference Threshold |
|---|---:|
| Vibration | 4.5 mm/s |
| Temperature | 80°C |
| Electrical Current | 16.5 A |

These values are project configuration references and must be validated against the actual equipment, sensor calibration, and operating specifications.

### Relay Interface

The prototype includes a four-channel active-low relay interface.

| Relay | GPIO |
|---|---:|
| MAIN | 17 |
| DERATE | 27 |
| LIGHT_ZONE_1 | 22 |
| LIGHT_ZONE_2 | 23 |

### Local Display

The LCD interface provides local equipment-status information.

The intended status presentation includes:

- RUN / NORMAL
- DE_RATE / WARNING
- SHUTDOWN / CRITICAL

It can also display abbreviated temperature, vibration, current, and other supported sensor measurements.

### Shadow-Only Operation

The decision-support architecture separates software recommendations from physical actuation.

Physical actuation must remain disabled unless explicitly configured, reviewed, and independently validated.

An ML prediction must not be treated as an automatically authorized industrial control command.

## 12. Application Modules

| Module | Purpose |
|---|---|
| Dashboard | Overall equipment and system overview |
| Sensor Monitoring | Sensor readings and condition visualization |
| Equipment Explorer | Equipment discovery and analysis |
| Vision Module | Equipment visualization and vision-related functionality |
| Alerts | Warning and critical notifications |
| History | Historical equipment observations |
| User Management | Role-based user administration |
| User Profile | Personal account information |
| Settings | Application configuration |
| Multilingual Interface | Language selection and localization |

### User Roles

- **ADMIN:** Administrative operations and user management.
- **OPERATOR:** Equipment monitoring and operational visibility.
- **MAINTENANCE_ENGINEER:** Equipment condition analysis and maintenance-related operations.

Access should be enforced by the backend, not merely hidden in the frontend.

## 13. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Frontend Build Tool | Vite |
| Backend | Python |
| API Framework | FastAPI |
| Machine Learning | XGBoost |
| Anomaly Detection | Isolation Forest |
| Sequence Modeling | GRU |
| Model Interoperability | ONNX |
| IoT Hardware | Raspberry Pi 3B |
| Sensor Communication | I²C, GPIO, 1-Wire |
| Database | Configured application database |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Model Storage | Backblaze B2 |
| Version Control | Git and GitHub |

## 14. Repository Structure

The repository contains the frontend, backend, machine-learning components, hardware integration, and supporting configuration.

Conceptual structure:

```text
IntelliWatch/
│
├── Backend/
│   ├── API/
│   ├── Models/
│   ├── Services/
│   ├── Database/
│   ├── Authentication/
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── assets/
│   │   ├── services/
│   │   └── apiConfig.js
│   ├── public/
│   └── package.json
│
├── Hardware/
│   ├── RaspberryPi/
│   ├── Sensors/
│   └── Configuration/
│
├── ML/
│   ├── Training/
│   ├── Inference/
│   └── Models/
│
├── README.md
└── .gitignore
```

This is a conceptual overview. Actual directory names and files should be verified against the current repository.

## 15. Local Development Setup

### Prerequisites

- Windows, Linux, or macOS.
- Python.
- Node.js and npm.
- Git.
- A compatible browser.

### Clone the Repository

```powershell
git clone https://github.com/LakshmiNarayana124/Miniproject5.git

cd Miniproject5
```

### Backend Setup

```powershell
cd Backend

python -m venv .venv

.\.venv\Scripts\Activate.ps1

python -m pip install --upgrade pip

pip install -r requirements.txt
```

Start the backend using the repository's configured FastAPI entry point and startup command.

### Frontend Setup

Open another PowerShell terminal:

```powershell
cd frontend

npm install

npm run dev
```

The Vite development server commonly uses:

```text
http://localhost:5173
```

The backend development port must match the configured API settings.

## 16. Backend Configuration

The FastAPI backend handles the application's business logic and data processing.

### Main Responsibilities

- Authentication and authorization.
- Sensor-data processing.
- Equipment analysis.
- ML inference.
- Alert generation.
- Predictive maintenance.
- Database operations.
- API communication.

### Important API Endpoints

| Endpoint | Purpose |
|---|---|
| `/health` | Backend health check |
| `/docs` | Interactive API documentation |
| `/openapi.json` | OpenAPI specification |
| `/auth/registration-status` | Registration availability |

Additional API routes depend on the implemented backend modules.

### Environment Variables

Configuration values should be stored in environment variables rather than hardcoded into source files.

Sensitive values include:

- API keys.
- Authentication secrets.
- Database credentials.
- Cloud-storage credentials.
- External AI service credentials.

Never publish secret values in GitHub, frontend code, screenshots, or logs.

## 17. Frontend Configuration

The frontend is developed using React and Vite.

### Main Responsibilities

- Dashboard rendering.
- Sensor visualization.
- Equipment condition presentation.
- API communication.
- Authentication interfaces.
- User administration.
- Alerts and historical data.
- Multilingual presentation.

### API Configuration

The frontend uses a centralized API configuration module.

The configuration should support:

- Local development.
- LAN access.
- Production backend connectivity.
- HTTP and HTTPS.
- WebSocket communication.

The frontend should not assume that `localhost` refers to the backend when opened from another device.

## 18. Deployment

IntelliWatch uses a cloud-based deployment architecture.

### Frontend — Vercel

Production application:

https://miniproject5.vercel.app/

Latest immutable deployment:

https://miniproject5-58xh4ht35-n0t7h1in-g.vercel.app/

Branch alias:

https://miniproject5-git-deploy-intelliwatch-dec-2026-n0t7h1in-g.vercel.app/

### Backend — Render

Backend service:

https://intelliwatch-backend.onrender.com/

Health check:

https://intelliwatch-backend.onrender.com/health

API documentation:

https://intelliwatch-backend.onrender.com/docs

### Model Storage — Backblaze B2

The project uses Backblaze B2 for model storage.

Configured bucket:

```text
intelliwatch-models
```

Model prefix:

```text
intelliwatch/
```

### Deployment Workflow

1. Update and test source code.
2. Commit verified changes.
3. Push to the appropriate Git branch.
4. Allow Vercel to build and deploy the frontend.
5. Allow Render to build and deploy the backend.
6. Verify service health.
7. Test frontend-backend communication.
8. Verify authentication and major application functions.

## 19. Testing and Verification

Testing should cover hardware, backend, frontend, machine learning, and deployment.

### Hardware Testing

- Raspberry Pi connectivity.
- I²C device detection.
- DS18B20 temperature readings.
- ADXL345 sensor readings.
- ACS712 analog readings.
- ADS1115 communication.
- LCD functionality.
- Relay interface verification.

### Backend Testing

- API health.
- Authentication.
- Database connectivity.
- Sensor-data validation.
- ML inference.
- Alert generation.
- Error handling.

### Frontend Testing

- Login and registration.
- Dashboard loading.
- Sensor visualization.
- Equipment Explorer.
- Vision module.
- Alerts and history.
- User management.
- Mobile responsiveness.
- Language switching.

### Deployment Verification

- Vercel deployment availability.
- Render backend health.
- API endpoint availability.
- HTTPS connectivity.
- CORS configuration.
- Frontend-backend integration.

### ML Testing

- Classification performance.
- False-positive evaluation.
- False-negative evaluation.
- Anomaly detection consistency.
- Model input validation.
- RUL estimation evaluation.
- Performance under changing operating conditions.

## 20. Security Considerations

Security is an important aspect of the IntelliWatch architecture.

### Authentication

- Protect authenticated endpoints.
- Validate user sessions.
- Enforce role-based access.
- Restrict administrative operations.

### API Security

- Use HTTPS in production.
- Configure CORS with permitted origins.
- Validate incoming data.
- Apply appropriate request limits.
- Avoid exposing internal error details.

### Secret Management

- Store secrets in environment variables.
- Never commit `.env` files.
- Rotate exposed credentials.
- Avoid printing API keys in terminal output.

### Hardware Security

- Validate GPIO operations.
- Use appropriate electrical isolation.
- Protect hardware interfaces.
- Keep physical actuation independently controlled.

### Data Security

- Protect user information.
- Restrict access to historical equipment data.
- Use secure database credentials.
- Maintain appropriate backups.

## 21. Project Information

| Field | Information |
|---|---|
| Project Name | IntelliWatch |
| Project Type | Academic Hardware-Software Prototype |
| Domain | Artificial Intelligence, IoT and Predictive Maintenance |
| Hardware | Raspberry Pi 3B |
| Frontend | React + Vite |
| Backend | FastAPI |
| Machine Learning | XGBoost, Isolation Forest, GRU |
| Model Format | ONNX |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Model Storage | Backblaze B2 |
| Version Control | GitHub |

### GitHub Repository

https://github.com/LakshmiNarayana124/Miniproject5

### Live Application

https://miniproject5.vercel.app/

## 22. References

1. **KAIST-related Research Dataset:**  
   https://data.mendeley.com/datasets/ztmf3m7h5x

2. **Research Publication — Data in Brief:**  
   https://doi.org/10.1016/j.dib.2023.109049

3. **Raspberry Pi Official Documentation:**  
   https://www.raspberrypi.com/documentation/

4. **Analog Devices ADXL345:**  
   https://www.analog.com/en/products/adxl345.html

5. **DS18B20 Documentation:**  
   https://www.analog.com/en/products/ds18b20.html

6. **Texas Instruments ADS1115:**  
   https://www.ti.com/product/ADS1115

7. **FastAPI Documentation:**  
   https://fastapi.tiangolo.com/

8. **React Documentation:**  
   https://react.dev/

9. **XGBoost Documentation:**  
   https://xgboost.readthedocs.io/

10. **ONNX Documentation:**  
    https://onnx.ai/

11. **Vercel Documentation:**  
    https://vercel.com/docs

12. **Render Documentation:**  
    https://render.com/docs

---

## Disclaimer

IntelliWatch is an academic research and prototype project intended for equipment condition monitoring, anomaly detection experimentation, and predictive maintenance decision support.

It is not a certified industrial protection system or a replacement for independently validated safety instrumentation, industrial control systems, or qualified maintenance procedures.

Actual equipment deployment requires appropriate sensor calibration, electrical protection, hardware validation, and independent safety assessment.

---

**IntelliWatch — Intelligent Monitoring. Predictive Insights. Smarter Maintenance.**
