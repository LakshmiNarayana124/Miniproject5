# IntelliWatch
### Real-Time Anomaly Detection & Decision Support System

IntelliWatch is an AI/ML-powered condition-monitoring and decision-support platform designed to identify abnormal operating conditions in industrial equipment using sensor data, machine learning, and IoT integration.

The system combines vibration, temperature, and electrical-current monitoring with anomaly classification, predictive maintenance insights, alert management, equipment visualization, and remote monitoring.

IntelliWatch is developed as an academic hardware-software prototype demonstrating real-time monitoring, anomaly detection, predictive maintenance concepts, and IoT-based decision support.

---

## Live Deployment

| Component | URL |
|---|---|
| **Latest Vercel Production Deployment** | https://miniproject5-58xh4ht35-n0t7h1in-g.vercel.app/ |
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
3. Connect it to
