# IntelliWatch
### Real-Time Anomaly Detection & Decision Support System

IntelliWatch is an AI/ML-powered condition-monitoring and decision-support platform designed to identify abnormal operating conditions in industrial equipment using sensor data, machine learning, and IoT integration.

The system combines vibration, temperature, and electrical-current monitoring with anomaly classification, predictive maintenance insights, alert management, equipment visualization, and role-based access control.

> **Project scope:** Academic, simulation-first hardware and software prototype. IntelliWatch is not a certified industrial safety controller. Physical actuation is disabled in the deployed cloud environment.

---

## Live Deployment

| Component | Platform | URL |
|---|---|---|
| **Frontend Application** | Vercel Preview | https://miniproject5-git-deploy-intelliwatch-dec-2026-n0t7h1in-g.vercel.app/ |
| Latest Immutable Preview | Vercel | https://miniproject5-nf0krtr45-n0t7h1in-g.vercel.app/ |
| Backend API | Render | https://intelliwatch-backend.onrender.com/ |
| API Documentation | FastAPI / Swagger | https://intelliwatch-backend.onrender.com/docs |
| OpenAPI Specification | FastAPI | https://intelliwatch-backend.onrender.com/openapi.json |
| Health Check | Backend API | https://intelliwatch-backend.onrender.com/health |
| Registration Status | Backend API | https://intelliwatch-backend.onrender.com/auth/registration-status |
| Source Code | GitHub | https://github.com/LakshmiNarayana124/Miniproject5 |
| Deployment Branch | GitHub | https://github.com/LakshmiNarayana124/Miniproject5/tree/deploy/intelliwatch-dec-2026 |

**Deployment information:**
- Frontend: Vercel Preview deployment, latest inspected deployment status: Ready.
- Backend: Hosted on Render.
- The branch preview alias points to the latest inspected preview deployment.
- The immutable preview URL identifies that specific deployment.
- The `miniproject5.vercel.app` production alias is not listed as the current application URL because its inspected deployment is older.

---

## Table of Contents

1. [Key Features](#key-features)
2. [Research and Literature Review](#research-and-literature-review)
3. [System Architecture](#system-architecture)
4. [Hardware Components](#hardware-components)
5. [Machine Learning](#machine-learning)
6. [Monitoring Parameters](#monitoring-parameters)
7. [Authentication and Safety](#authentication-and-safety)
8. [Application Modules](#application-modules)
9. [Technology Stack](#technology-stack)
10. [Repository Structure](#repository-structure)
11. [Running Locally](#running-locally)
12. [Deployment](#deployment)
13. [Testing and Build Verification](#testing-and-build-verification)
14. [Security and Configuration](#security-and-configuration)
15. [Project Information](#project-information)
16. [References](#references)

---

## Key Features

- Real-time equipment condition monitoring.
- Vibration, temperature, and electrical-current telemetry.
- Machine-learning-based anomaly detection.
- Normal, Warning, and Critical equipment states.
- Predictive maintenance and Remaining Useful Life (RUL) estimation.
- Adaptive thresholding and anomaly analysis.
- Interactive monitoring dashboard.
- Alert history and equipment status tracking.
- Equipment visualization and computer-vision integration.
- Role-based authentication and authorization.
- User management and profile settings.
- IoT device registration and authenticated telemetry ingestion.
- Multilingual interface support.
- Hardware integration and software-based simulation.

---

## Research and Literature Review

IntelliWatch is based on research in machine condition monitoring, vibration analysis, intelligent fault diagnosis, anomaly detection, and predictive maintenance.

The project combines multi-sensor monitoring with machine-learning techniques to identify abnormal equipment behaviour and support maintenance decisions.

### 1. Machine Condition Monitoring

Machine condition monitoring involves observing operating parameters to identify deviations from normal equipment behaviour.

IntelliWatch uses vibration, temperature, and electrical-current measurements to provide a multi-parameter view of equipment condition.

### 2. Vibration-Based Fault Diagnosis

Vibration analysis is an important technique for identifying mechanical abnormalities in rotating machinery.

Changes in vibration characteristics can indicate conditions such as:

- Bearing defects.
- Rotor imbalance.
- Shaft misalignment.
- Abnormal mechanical vibration.

The ADXL345 sensor provides vibration measurements for the prototype monitoring system.

### 3. Machine Learning for Anomaly Detection

Machine-learning methods can identify abnormal patterns in equipment measurements.

IntelliWatch combines supervised classification and unsupervised anomaly detection to evaluate equipment operating conditions.

- XGBoost: Equipment condition classification.
- Isolation Forest: Unusual-pattern detection.
- Adaptive Thresholding: Operating-boundary evaluation.
- Incremental Learning: Model adaptation.
- Concept Drift Monitoring: Identification of changing data patterns.

### 4. Predictive Maintenance and Prognostics

Predictive maintenance aims to identify potential equipment degradation before failure occurs.

IntelliWatch uses model-based analysis and Remaining Useful Life estimation to provide maintenance-oriented condition indicators.

These outputs support maintenance decisions but are not guaranteed failure predictions.

### 5. Adaptive Monitoring

Equipment operating conditions can change with load, speed, environment, and usage.

Adaptive thresholding and concept-drift monitoring are incorporated to support analysis under changing data distributions.

### Research Dataset

The project references the KAIST rotating-machine condition-monitoring dataset.

| Attribute | Description |
|---|---|
| Dataset institution | Korea Advanced Institute of Science and Technology (KAIST) |
| Research area | Rotating-machine condition monitoring |
| Measurements | Vibration, acoustic signals, temperature, and motor current |
| Operating conditions | Varying operating conditions |
| Fault examples | Bearing faults, shaft misalignment, and rotor unbalance |
| Application | Machine condition monitoring and fault diagnosis |

**Dataset resources:**

- Research publication: https://doi.org/10.1016/j.dib.2023.109049
- Dataset: https://data.mendeley.com/datasets/ztmf3m7h5x

The dataset provides research reference material for machine-condition analysis. Its use does not imply that every model output or configured threshold in IntelliWatch has been independently validated against industrial equipment.

### Research-to-Implementation Mapping

| Research concept | IntelliWatch implementation |
|---|---|
| Condition monitoring | Multi-sensor telemetry |
| Fault classification | XGBoost |
| Unsupervised anomaly detection | Isolation Forest |
| Adaptive monitoring | Adaptive thresholding |
| Model adaptation | Incremental learning |
| Changing data patterns | Concept-drift monitoring |
| Predictive maintenance | Remaining Useful Life estimation |
| Optimized inference | ONNX Runtime |

### Standards and Technical References

The project considers relevant standards and technical references during its design.

| Standard | Relevance |
|---|---|
| ISO 10816 series | Mechanical vibration evaluation |
| ISO 13373-1 | Vibration condition-monitoring procedures |
| ISO 13373-2 | Vibration data processing and analysis |
| ISO 13373-3 | Vibration diagnostics |
| ISO 13381-1:2025 | Prognostics guidelines and requirements |
| IEC 60034-1 | Rotating electrical machine ratings and performance |
| IEC 62443 series | Industrial automation and control-system cybersecurity |

These references inform the research and design considerations. IntelliWatch is not certified as compliant with these standards. Configured thresholds are prototype boundaries and are not substitutes for equipment-specific engineering validation.

---

## System Architecture

IntelliWatch follows a layered architecture connecting physical sensors, edge processing, backend services, machine-learning models, database storage, and the frontend monitoring interface.

### High-Level Architecture

```text
                  PHYSICAL / SIMULATED INPUTS
                              |
             +----------------+----------------+
             |                |                |
          ADXL345           DS18B20          ACS712
         Vibration        Temperature        Current
             |                |                |
             +----------------+----------------+
                              |
                       SENSOR INTERFACES
                              |
                    RASPBERRY PI 3B
                              |
                     DATA ACQUISITION
                              |
                    TELEMETRY TRANSFER
                              |
                       HTTPS / REST API
                              |
                     FASTAPI BACKEND
                              |
             +----------------+----------------+
             |                |                |
        DATA PROCESSING   AUTHENTICATION    DATABASE
             |                |                |
             +----------------+----------------+
                              |
                    MACHINE LEARNING ENGINE
                              |
             +----------------+----------------+
             |                |                |
           XGBOOST       ISOLATION FOREST    RUL ENGINE
             |                |                |
             +----------------+----------------+
                              |
                   CONDITION CLASSIFICATION
                              |
                  NORMAL / WARNING / CRITICAL
                              |
                      DECISION SUPPORT
                              |
                    REACT FRONTEND
                              |
               DASHBOARD / ALERTS / HISTORY
```

### Architecture Layers

#### 1. Sensor and Hardware Layer

This layer collects physical equipment measurements.

- Raspberry Pi 3B acts as the edge-processing platform.
- ADXL345 measures vibration.
- DS18B20 measures temperature.
- ACS712 measures electrical current.
- ADS1115 provides analog-to-digital conversion for analog sensor signals.
- Relay module provides a prototype actuation interface.
- Software simulation supports testing without continuously connected hardware.

#### 2. Data Acquisition Layer

The data acquisition layer collects sensor readings and prepares telemetry for backend processing.

Responsibilities include:

- Reading sensor measurements.
- Preparing structured telemetry.
- Handling sensor input.
- Transmitting readings to backend services.
- Supporting physical and simulated data sources.

#### 3. Backend Processing Layer

FastAPI provides the REST API and coordinates the main application services.

Responsibilities include:

- Sensor-data ingestion.
- Input validation.
- Authentication and authorization.
- Database operations.
- Machine-learning inference.
- Equipment status management.
- Alert and history services.
- User and device management.

#### 4. Machine Learning Layer

The ML layer evaluates equipment measurements and generates condition-monitoring insights.

| Component | Responsibility |
|---|---|
| XGBoost | Normal, Warning, and Critical classification |
| Isolation Forest | Unsupervised anomaly detection |
| Adaptive Thresholding | Dynamic operating-boundary evaluation |
| Incremental Learning | Model adaptation |
| Concept Drift Monitoring | Identification of changing data distributions |
| ONNX Runtime | Optimized model inference |
| RUL Engine | Predictive maintenance estimates |

#### 5. Database Layer

The database layer stores application and equipment information.

It supports:

- User and authentication-related records.
- Equipment and sensor information.
- Monitoring history.
- Operational data.
- Application-related configuration.

The project supports SQLite for local development and PostgreSQL-backed deployment.

#### 6. Frontend Presentation Layer

The React frontend presents monitoring results through an interactive interface.

It provides:

- Live sensor readings.
- Equipment condition indicators.
- Anomaly classifications.
- Predictive maintenance information.
- Alert history.
- Equipment visualization.
- User profiles and settings.
- Administrative user management.

#### 7. Decision-Support Layer

The decision-support layer converts model outputs and configured operating boundaries into equipment condition states.

The application provides:

- Normal operating status.
- Warning status.
- Critical status.
- Maintenance-oriented insights.
- Authorized control and reset workflows.

The prototype includes a shadow-only actuation interface. Physical GPIO actuation is disabled in the cloud deployment.

### Data Flow

1. Sensors or simulation sources generate equipment measurements.
2. The Raspberry Pi or software input layer collects readings.
3. Telemetry is transmitted to backend services.
4. The backend validates and processes incoming data.
5. Machine-learning models evaluate equipment conditions.
6. The system generates anomaly classifications and predictive insights.
7. Relevant information is stored and exposed through APIs.
8. The frontend displays monitoring results and alerts.
9. Authorized users review equipment conditions and maintenance information.

### Deployment Architecture

| Component | Technology | Deployment |
|---|---|---|
| Frontend | React + Vite | Vercel |
| Backend | Python + FastAPI | Render |
| Database | PostgreSQL | Hosted database |
| Local database | SQLite | Local development |
| ML inference | XGBoost / ONNX Runtime | Backend |
| Hardware integration | Raspberry Pi 3B | Physical prototype |

---

## Hardware Components

The hardware prototype integrates the following components:

| Component | Purpose |
|---|---|
| Raspberry Pi 3B | Edge processing and IoT integration |
| ADXL345 | Vibration measurement |
| DS18B20 | Temperature measurement |
| ACS712 30A | Electrical-current measurement |
| ADS1115 | Analog-to-digital conversion |
| Relay Module | Prototype actuation interface |
| Breadboard and jumper wires | Hardware connections |

The application also supports software-based simulation for monitoring and testing without requiring continuously connected physical hardware.

---

## Machine Learning

IntelliWatch combines multiple machine-learning techniques to support equipment condition monitoring and predictive maintenance.

### Algorithms and Methods

| Method | Purpose |
|---|---|
| XGBoost | Normal, Warning, and Critical classification |
| Isolation Forest | Unsupervised anomaly detection |
| Adaptive Thresholding | Dynamic operating-boundary evaluation |
| Incremental Learning | Model adaptation as new data becomes available |
| Concept Drift Monitoring | Identification of changes in data patterns |
| ONNX Runtime | Optimized model inference |

### Equipment Condition Classification

**Normal**
- Operating measurements are within configured boundaries.
- No significant abnormality is identified.

**Warning**
- Measurements indicate a potentially abnormal condition.
- Equipment may require further investigation.

**Critical**
- Measurements indicate a severe condition.
- Maintenance attention is required.

### Remaining Useful Life (RUL)

The predictive maintenance module provides estimated equipment condition categories:

| Category | Configured interpretation |
|---|---|
| Stable | No immediate RUL warning |
| Warning | Estimated RUL below 72 hours |
| Soon | Estimated RUL below 24 hours |
| Imminent | Estimated RUL below 4 hours |

RUL values are model-based estimates and should not be interpreted as guaranteed failure times.

### Model Runtime

ONNX Runtime is used for supported model inference workflows. The system also includes anomaly detection and model-monitoring components to support analysis of changing operating conditions.

---

## Monitoring Parameters

The platform monitors three primary operating parameters.

| Parameter | Sensor | Configured Reference |
|---|---|---:|
| Vibration | ADXL345 | 4.5 mm/s |
| Temperature | DS18B20 | 80 °C |
| Current | ACS712 | 16.5 A |

These are configured prototype and simulation boundaries, not universal industrial limits or certified equipment-protection settings.

Actual thresholds require equipment-specific calibration, operating-condition analysis, and engineering validation.

---

## Authentication and Safety

IntelliWatch includes role-based access control and equipment decision-support logic.

### User Roles

- ADMIN
- OPERATOR
- MAINTENANCE_ENGINEER

### Safety-Oriented Features

- Role-restricted equipment operations.
- Authenticated API access.
- Critical-state monitoring.
- Authorized reset workflow.
- Shadow-only physical actuation integration.
- Physical GPIO actuation disabled in the cloud deployment.

The platform provides monitoring and decision support. It must not replace certified industrial protection systems or independently validated safety controls.

---

## Application Modules

The frontend includes the following application areas:

| Module | Purpose |
|---|---|
| Home Dashboard | Equipment overview and monitoring |
| Sensor Monitoring | Sensor telemetry and operating parameters |
| ML Explorer | Machine-learning exploration and analysis |
| Equipment Vision | Equipment visualization and computer-vision features |
| History | Historical readings and monitoring records |
| Alerts | Equipment condition notifications |
| About | Project information |
| Profile | User profile management |
| Settings | Application preferences |
| Admin User Management | Administrative user operations |

### Multilingual Support

The application includes interface translations for:

- English
- Hindi
- Kannada
- Tamil
- Telugu

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, FastAPI |
| Database | SQLite, PostgreSQL |
| Machine Learning | XGBoost, Scikit-learn |
| Model Runtime | ONNX Runtime |
| IoT | Raspberry Pi, ADXL345, DS18B20, ACS712, ADS1115 |
| Visualization | Three.js |
| Authentication | Firebase Authentication and backend authorization |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git and GitHub |

---

## Repository Structure

```text
Miniproject5/
│
├── Backend/
│   ├── server.py
│   ├── database.py
│   ├── requirements.txt
│   ├── models/
│   ├── routes/
│   ├── services/
│   └── ...
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── assets/
│   │   └── ...
│   ├── package.json
│   └── vite.config.js
│
├── README.md
└── .gitignore
```

---

## Running Locally

### Prerequisites

- Python 3.11
- Node.js and npm
- Git
- PostgreSQL, if using PostgreSQL-backed development

### 1. Clone the Repository

```bash
git clone https://github.com/LakshmiNarayana124/Miniproject5.git
cd Miniproject5
```

### 2. Configure the Backend

```bash
cd Backend
python -m venv venv
```

Activate the virtual environment.

**Windows PowerShell:**

```powershell
.\venv\Scripts\Activate.ps1
```

**Linux / Ubuntu:**

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the required backend environment variables:

```env
DATABASE_URL=<your-postgresql-connection-string>
INTELLIWATCH_SECRET_KEY=<your-generated-secret>
FIREBASE_PROJECT_ID=intelliwatch-production
INTELLIWATCH_CORS_ORIGINS=<your-frontend-origin>
```

Start the backend:

```bash
uvicorn server:app --reload --port 8000
```

Backend API:

```text
http://localhost:8000
```

API documentation:

```text
http://localhost:8000/docs
```

### 3. Configure the Frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Create a frontend environment file named `.env.local`:

```env
VITE_API_URL=http://localhost:8000
```

Start the frontend:

```bash
npm run dev
```

Frontend development URL:

```text
http://localhost:5173
```

### 4. Production API Configuration

For a deployed frontend, configure the Vite environment variable to use the hosted backend:

```env
VITE_API_URL=https://intelliwatch-backend.onrender.com
```

Configure this value in the appropriate Vercel deployment environment.

Preview and Production deployments can use separate environment-variable configurations.

Never commit credentials, private keys, database connection strings, or production secrets to GitHub.

---

## Deployment

### Frontend — Vercel

| Setting | Configuration |
|---|---|
| Project | miniproject5 |
| Framework | Vite |
| Root directory | frontend |
| Build command | npm run build |
| Output directory | dist |
| Deployment environment | Preview |

The frontend is deployed through Vercel using the `frontend` directory as its project root.

### Backend — Render

| Setting | Configuration |
|---|---|
| Service | intelliwatch-backend |
| Runtime | Python / FastAPI |
| Health endpoint | /health |
| API documentation | /docs |

The backend exposes REST API endpoints for frontend communication, authentication, sensor-data processing, and monitoring services.

### Deployment Configuration

The frontend communicates with the backend through the configured `VITE_API_URL` environment variable.

Backend CORS configuration must include the intended frontend origins.

---

## Testing and Build Verification

### Frontend Build

```bash
cd frontend
npm install
npm run build
```

### Backend Dependencies

```bash
cd Backend
pip install -r requirements.txt
```

### Backend Tests

Run the project's test suite using its configured test environment:

```bash
pytest
```

Testing should be performed with the appropriate local database configuration and without modifying production data.

---

## Security and Configuration

- Keep environment files and credentials out of version control.
- Do not commit private certificates or private keys.
- Do not commit local databases, temporary backups, or generated model artifacts unless explicitly required.
- Configure CORS to allow only intended frontend origins.
- Use HTTPS for deployed application communication.
- Keep authentication and authorization checks enabled for protected backend operations.
- Protect database connection strings and API secrets.
- Validate incoming telemetry before processing.
- Restrict sensitive equipment operations to authorized roles.

---

## Project Information

| Attribute | Details |
|---|---|
| Project Name | IntelliWatch |
| Project Type | Academic Mini Project / Hardware-Software Prototype |
| Domain | Artificial Intelligence, Machine Learning, IoT, Predictive Maintenance |
| Hardware Platform | Raspberry Pi 3B |
| Frontend | React + Vite |
| Backend | Python + FastAPI |
| ML Frameworks | XGBoost, Scikit-learn |
| Model Runtime | ONNX Runtime |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Source Repository | https://github.com/LakshmiNarayana124/Miniproject5 |

---

## References

1. KAIST rotating-machine condition-monitoring dataset research publication: https://doi.org/10.1016/j.dib.2023.109049
2. KAIST dataset repository: https://data.mendeley.com/datasets/ztmf3m7h5x
3. ISO 10816 series — Mechanical vibration evaluation.
4. ISO 13373 series — Condition monitoring and diagnostics of machines.
5. ISO 13381-1:2025 — Condition monitoring and diagnostics of machines: Prognostics.
6. IEC 60034-1 — Rotating electrical machines: Rating and performance.
7. IEC 62443 series — Industrial communication networks and cybersecurity.

The standards are listed as technical references for project design and research. Their inclusion does not represent formal certification or verified compliance.

---

## License

This repository is intended for academic and educational project development. Add a formal license file if the project is to be distributed under specific open-source terms.
