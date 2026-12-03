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

### Key Features

- IoT-based sensor monitoring
- Real-time telemetry visualization
- Machine-learning-based anomaly detection
- Predictive maintenance and Remaining Useful Life (RUL) estimation
- Equipment health monitoring
- Role-based authentication and access control
- Maintenance history and service reporting
- Multilingual dashboard support
- Local, LAN, and cloud application access

**Project objective:** Demonstrate how IoT, machine learning, and a centralized dashboard can support equipment condition monitoring and maintenance decisions.

> **Safety and validation notice:** IntelliWatch is an academic, simulation-first research and demonstration project. It is not a certified industrial safety controller, protective relay, or substitute for professionally validated machinery protection systems. Model predictions and thresholds require validation against actual equipment and operating conditions before practical use.

---

## 2. Quick Access — Live Applications

### Cloud Deployment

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

### Deployment Information

- GitHub repository: `LakshmiNarayana124/Miniproject5`
- Render service: `intelliwatch-backend`
- Render branch: `main`
- Render backend: `https://intelliwatch-backend.onrender.com`
- Vercel project: `miniproject5`
- Frontend preview: latest previously known Vercel deployment URL.

All public cloud application links use HTTPS. The Vercel preview URL may change after a new deployment. Check the Vercel dashboard for the latest deployment URL.

---

## 3. Application Access — Localhost, LAN and Cloud

IntelliWatch supports local development, network access over Wi-Fi, and cloud deployment.

### 3.1 Access Configuration

| Environment | Frontend | Backend |
|---|---|---|
| Localhost | `https://localhost:5173` | `https://localhost:8000` |
| LAN / Wi-Fi | `https://192.168.1.9:5173` | `https://192.168.1.9:8000` |
| Cloud | `https://miniproject5-dp6j9dncc-n0t7h1in-g.vercel.app/` | `https://intelliwatch-backend.onrender.com` |

### 3.2 Backend API Endpoints

| Endpoint | Localhost | LAN |
|---|---|---|
| API documentation | `https://localhost:8000/docs` | `https://192.168.1.9:8000/docs` |
| Health check | `https://localhost:8000/health` | `https://192.168.1.9:8000/health` |
| Registration status | `https://localhost:8000/auth/registration-status` | `https://192.168.1.9:8000/auth/registration-status` |

### 3.3 Network Configuration

The LAN address currently used for frontend and backend access is:

`192.168.1.9`

Find the computer's current IPv4 address using PowerShell:

```powershell
ipconfig
```

Look for the active Wi-Fi adapter's IPv4 Address.

For LAN access:

- Frontend and backend services must listen on the appropriate network interface.
- HTTPS certificates must be configured for both services.
- The browser must trust the certificates used by the local services.
- Windows Firewall must allow the required ports.
- Both devices must be connected to a network that permits communication.
- Frontend API configuration must point to the correct backend address.
- Update the LAN IP in the README if the computer receives a different address.

**HTTPS note:** The URLs above represent the intended IntelliWatch configuration. The Vite terminal output confirms HTTPS for the frontend. The backend must also be configured with HTTPS certificates and a suitable server configuration for its local HTTPS URLs to work.

### 3.4 Raspberry Pi Access

Replace `<PI-LAN-IP>` with the Raspberry Pi's actual local IPv4 address.

| Component | Address |
|---|---|
| Raspberry Pi | `https://<PI-LAN-IP>` |
| Backend, if hosted on Pi | `https://<PI-LAN-IP>:8000` |
| API documentation | `https://<PI-LAN-IP>:8000/docs` |

These addresses require the corresponding services and HTTPS certificates to be configured on the Raspberry Pi.

---

## 4. Quick Source-Code Access

### 4.1 GitHub Repository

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

### 4.2 Important Backend Modules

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

### 4.3 Important Frontend Modules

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
        v            v             v
     Vibration   Temperature    Current
      ADXL345      DS18B20      ACS712
        |            |             |
        +------------+-------------+
                     |
                     v
              Raspberry Pi 3B
                     |
                     v
           SENSOR DATA PROCESSING
                     |
                     v
              FASTAPI BACKEND
                     |
        +------------+-------------+
        |            |             |
        v            v             v
     Database    ML Inference  Authentication
        |            |             |
        +------------+-------------+
                     |
                     v
              REST API / HTTPS
                     |
                     v
               REACT FRONTEND
                     |
        +------------+-------------+
        |            |             |
        v            v             v
     Dashboard    Alerts      Maintenance
                     |
                     v
          DECISION SUPPORT SYSTEM
```

The system separates sensor acquisition, backend processing, machine-learning inference, data storage, authentication, and frontend presentation.

---

## 6. Hardware Components

| Component | Purpose |
|---|---|
| Raspberry Pi 3B | Edge computing and IoT processing |
| ADXL345 | Three-axis vibration measurement |
| DS18B20 | Temperature measurement |
| ACS712 30A | Current measurement |
| ADS1115 | Analog-to-digital conversion |
| Relay module | Demonstration of controlled switching |
| LCD module | Local equipment status display |

### Hardware Configuration Notes

- The vibration sensor is ADXL345, not MPU6050.
- ADS1115 is used instead of MCP3008.
- The current sensor is ACS712 30A.
- The temperature sensor is DS18B20.
- Relay operation is intended for demonstration purposes.
- The project does not assume a confirmed motor installation.

---

## 7. Machine Learning and Analytics

IntelliWatch uses supervised and unsupervised machine-learning techniques for condition monitoring and predictive-maintenance research.

| Model / Method | Intended Role |
|---|---|
| XGBoost | Normal, Warning, and Critical condition classification |
| Isolation Forest | Unsupervised anomaly detection |
| ONNX GRU | Time-series sequence inference |
| RUL estimation | Remaining Useful Life decision-support output |

### 7.1 Condition Classification

- **Normal:** No significant abnormality detected.
- **Warning:** Potential abnormal operating condition.
- **Critical:** High-priority abnormal condition requiring investigation.

### 7.2 Remaining Useful Life Categories

| Status | Project Interpretation |
|---|---|
| Stable | No immediate predicted maintenance urgency |
| Warning | Estimated remaining time below 72 hours |
| Soon | Estimated remaining time below 24 hours |
| Imminent | Estimated remaining time below 4 hours |

These are project-defined demonstration categories, not guaranteed failure predictions or certified maintenance intervals.

### 7.3 Calibration

The dashboard uses an initial calibration period before presenting a mature model status.

The calibration indicator remains active until the required initial readings have been collected.

### 7.4 Anomaly Detection

Isolation Forest is used as an unsupervised anomaly-detection method to identify observations that differ from learned operating patterns.

### 7.5 Classification

XGBoost is used for condition classification into Normal, Warning, and Critical categories.

### 7.6 Time-Series Inference

The ONNX GRU component supports sequence-based inference for temporal patterns in monitoring data.

---

## 8. Software Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Frontend tooling | Vite |
| Backend | Python, FastAPI |
| API server | Uvicorn |
| Database | PostgreSQL / SQLite fallback |
| Authentication | Firebase Authentication |
| Machine learning | XGBoost, Isolation Forest, ONNX Runtime, GRU |
| Edge hardware | Raspberry Pi 3B |
| Frontend hosting | Vercel |
| Backend hosting | Render |
| Version control | Git and GitHub |

---

## 9. User Roles and Access Control

The application supports three principal roles.

| Role | Intended Access |
|---|---|
| ADMIN | Administrative management |
| OPERATOR | Equipment monitoring and operational dashboard |
| MAINTENANCE_ENGINEER | Maintenance information and service workflows |

Authentication and role authorization are handled by the backend.

Firebase identity verification and secure session handling must remain enabled.

Offline demonstration mode is intended for controlled academic demonstrations and must not be treated as production authentication.

---

## 10. Supported Languages

The application includes localization support for:

- English (EN)
- Hindi (HI)
- Kannada (KN)
- Tamil (TA)
- Telugu (TE)

---

## 11. Local Development Setup

### 11.1 Prerequisites

- Python version compatible with the backend dependencies
- Node.js version compatible with the frontend package configuration
- npm
- Git
- Optional Raspberry Pi and configured sensor hardware

### 11.2 Clone the Repository

```powershell
git clone https://github.com/LakshmiNarayana124/Miniproject5.git
cd Miniproject5
```

### 11.3 Backend Setup

Open PowerShell in the repository root:

```powershell
cd Backend

python -m venv .venv
.\.venv\Scripts\Activate.ps1

pip install -r requirements.txt
```

Start the backend using the project's configured HTTPS certificate and server settings.

The following is the standard HTTP development command only; it does not provide HTTPS:

```powershell
uvicorn server:app --reload --host 0.0.0.0 --port 8000
```

For the documented HTTPS backend URLs, use the HTTPS-enabled backend launch configuration already configured in the project.

Backend API documentation:

`https://localhost:8000/docs`

### 11.4 Frontend Setup

Open another PowerShell terminal in the repository root:

```powershell
cd frontend

npm install
npm run dev -- --host 0.0.0.0
```

The Vite server should use the project's HTTPS configuration.

Frontend:

`https://localhost:5173`

LAN frontend:

`https://192.168.1.9:5173`

### 11.5 Configuration and Secrets

Configure the required environment variables locally using the project's configuration requirements.

Never commit:

- Firebase private credentials
- Service-account JSON files
- Database passwords
- API tokens
- Production secrets
- Private signing keys

Use secure environment-variable configuration and keep production credentials outside the Git repository.

---

## 12. Testing and Build Verification

### 12.1 Backend Tests

Run from the repository root:

```powershell
python -m pytest Backend/tests -q
```

### 12.2 Frontend Production Build

```powershell
cd frontend
npm install
npm run build
```

### 12.3 Backend Health Check

```powershell
Invoke-WebRequest https://localhost:8000/health
```

For LAN testing:

```powershell
Invoke-WebRequest https://192.168.1.9:8000/health
```

For cloud testing:

```powershell
Invoke-WebRequest https://intelliwatch-backend.onrender.com/health
```

### 12.4 Registration Status Check

```powershell
Invoke-WebRequest https://localhost:8000/auth/registration-status
```

A successful local test or build does not automatically prove that the deployed application is operational.

Verify the deployed frontend, backend, authentication, database connectivity, and sensor data flow separately.

---

## 13. Research Papers and Academic References

The research foundation of IntelliWatch draws on published studies covering rotating machinery fault diagnosis, vibration-based condition monitoring, machine-learning anomaly detection, predictive maintenance, time-series modelling, and Remaining Useful Life estimation.

### 13.1 Rotating Machinery Fault Diagnosis

**1. Zhu, Z., et al. (2023).** *A review of the application of deep learning in intelligent fault diagnosis of rotating machinery.* Measurement.

- DOI: https://doi.org/10.1016/j.measurement.2022.112346
- Relevance: Reviews deep-learning approaches for intelligent machinery fault diagnosis, including CNN, RNN, and other neural-network methods.
- Project connection: Provides background for applying machine learning to equipment condition monitoring.

**2. Matania, O., Dattner, I., Bortman, J., Kenett, R. S., & Parmet, Y. (2024).** *A systematic literature review of deep learning for vibration-based fault diagnosis of critical rotating machinery: Limitations and challenges.* Journal of Sound and Vibration.

- DOI: https://doi.org/10.1016/j.jsv.2024.118562
- Relevance: Examines vibration-based fault diagnosis and challenges involving insufficient fault data and transfer between machines.
- Project connection: Supports the need for careful model validation and equipment-specific calibration.

**3. Neupane, D., Bouadjenek, M. R., Dazeley, R., & Aryal, S. (2025).** *Data-driven machinery fault diagnosis: A comprehensive review.* Neurocomputing.

- DOI: https://doi.org/10.1016/j.neucom.2025.129588
- Relevance: Reviews supervised, unsupervised, and data-driven machinery fault-diagnosis approaches.
- Project connection: Provides research context for combining classification and anomaly detection.

**4. Machine learning for fault analysis in rotating machinery: A comprehensive review (2023).**

- Article: https://pmc.ncbi.nlm.nih.gov/articles/PMC10319205/
- Relevance: Reviews intelligent fault diagnosis and prognosis, including bearing, gear, rotor, and shaft faults.
- Project connection: Supports the broader predictive-maintenance and machine-health-monitoring approach.

### 13.2 Dataset and Sensor Research

**5. Jung, W., Kim, S. H., Yun, S. H., Bae, J., & Park, Y. H. (2023).** *Vibration, acoustic, temperature, and motor current dataset of rotating machine under varying operating conditions for fault diagnosis.* Data in Brief, 48, 109049.

- DOI: https://doi.org/10.1016/j.dib.2023.109049
- Full text: https://pmc.ncbi.nlm.nih.gov/articles/PMC10036499/
- Dataset: https://data.mendeley.com/datasets/ztmf3m7h5x
- Relevance: Provides rotating-machinery measurements covering vibration, acoustic signals, temperature, and motor current under varying operating conditions.
- Project connection: Particularly relevant to IntelliWatch's multi-sensor monitoring design and rotating-machinery dataset research.

### 13.3 Machine Learning Algorithm Foundations

**6. Liu, F. T., Ting, K. M., & Zhou, Z. H. (2008).** *Isolation Forest.* Proceedings of the IEEE International Conference on Data Mining.

- DOI: https://doi.org/10.1109/ICDM.2008.17
- Relevance: Introduces Isolation Forest for identifying anomalous observations.
- Project connection: Research foundation for the project's unsupervised anomaly-detection component.

**7. Chen, T., & Guestrin, C. (2016).** *XGBoost: A Scalable Tree Boosting System.* Proceedings of the 22nd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining.

- DOI: https://doi.org/10.1145/2939672.2939785
- Relevance: Introduces an efficient gradient-boosted decision-tree system.
- Project connection: Algorithmic foundation for the project's XGBoost-based condition classification.

**8. Cho, K., van Merriënboer, B., Gulcehre, C., et al. (2014).** *Learning Phrase Representations using RNN Encoder–Decoder for Statistical Machine Translation.*

- Paper: https://arxiv.org/abs/1406.1078
- Relevance: Introduces the gated recurrent unit (GRU) architecture.
- Project connection: Provides foundational recurrent-network research relevant to the project's GRU-based time-series modelling.

### 13.4 Predictive Maintenance and Remaining Useful Life

**9. Saxena, A., Goebel, K., Simon, D., & Eklund, N. (2008).** *Damage Propagation Modeling for Aircraft Engine Run-to-Failure Simulation.* International Conference on Prognostics and Health Management.

- DOI: https://doi.org/10.1109/PHM.2008.4711414
- Relevance: Discusses run-to-failure simulation and degradation modelling for prognostics.
- Project connection: Relevant background for understanding degradation trends and RUL estimation.

**10. Ma, H., Fan, C., Zhang, Y., Wang, Q., Yu, K., & Ma, Z. (2025).** *Digital twin-inspired methods for rotating machinery intelligent fault diagnosis and remaining useful life prediction: A state-of-the-art review and future challenges.* Mechanical Systems and Signal Processing.

- DOI: https://doi.org/10.1016/j.ymssp.2025.112770
- Relevance: Reviews digital-twin-inspired machinery diagnosis and RUL prediction.
- Project connection: Provides research context for integrating monitoring, diagnosis, and predictive maintenance.

### 13.5 Research-to-Project Mapping

| IntelliWatch Component | Relevant Research |
|---|---|
| Vibration-based condition monitoring | References 1, 2, 4, 5 |
| Multi-sensor data analysis | Reference 5 |
| XGBoost classification | Reference 7 |
| Unsupervised anomaly detection | Reference 6 |
| GRU time-series modelling | Reference 8 |
| Predictive maintenance | References 3, 4, 10 |
| RUL and degradation modelling | References 9, 10 |

**Research integrity note:** These publications provide the academic foundations and related research context for IntelliWatch. Their inclusion does not imply that every algorithm, experimental result, or performance claim in those papers has been reproduced or independently validated in this project. A dataset reference does not establish that all project models were trained or validated exclusively on that dataset.

---

## 14. Project Limitations

- IntelliWatch is an academic prototype and demonstration system.
- Sensor readings and simulated values must be distinguished in reports and evaluations.
- Model performance depends on data quality, operating conditions, calibration, and validation.
- RUL outputs are estimates and must not be interpreted as guaranteed failure times.
- Relay operation is a demonstration feature, not a certified safety interlock.
- Research publications provide technical context, not proof of project certification or compliance.
- Production deployment requires security review, reliability testing, and equipment-specific validation.

---

## 15. Future Enhancements

- Improved equipment-specific model validation.
- Expanded real-time sensor diagnostics.
- More robust predictive-maintenance evaluation.
- Edge inference optimization.
- Enhanced historical analytics and maintenance reporting.
- Expanded monitoring and alerting capabilities.
- Security and reliability testing under real deployment conditions.
- Improved integration between edge hardware and cloud monitoring.

---

## 
