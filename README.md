# IntelliWatch
### Real-Time Anomaly Detection & Decision Support System

IntelliWatch is an AI/ML-powered condition-monitoring and decision-support platform designed to identify abnormal operating conditions in industrial equipment using sensor data, machine learning, and IoT integration.

The system combines vibration, temperature, and electrical-current monitoring with anomaly classification, predictive maintenance insights, alert management, and role-based access control.

> **Project scope:** Academic, simulation-first decision-support system. It is not a certified industrial safety controller. Physical actuation is disabled in the deployed cloud environment.

---

## Live Deployment

| Component | Platform | URL |
|---|---|---|
| Frontend (Preview alias) | Vercel | https://miniproject5-git-deploy-intelliwatch-dec-2026-n0t7h1in-g.vercel.app/ |
| Latest Preview deployment | Vercel | https://miniproject5-nf0krtr45-n0t7h1in-g.vercel.app/ |
| Backend API | Render | https://intelliwatch-backend.onrender.com/ |
| API Documentation | FastAPI / Swagger | https://intelliwatch-backend.onrender.com/docs |
| Registration Status | Backend API | https://intelliwatch-backend.onrender.com/auth/registration-status |
| Source Code | GitHub | https://github.com/LakshmiNarayana124/Miniproject5 |

**Frontend deployment:** The listed Vercel URLs refer to the Preview deployment for deploy/intelliwatch-dec-2026. They are not the Production deployment.

**Production URL note:** The Vercel project alias https://miniproject5.vercel.app/ currently points to an older deployment and is intentionally not listed as the current frontend.

## Key Features

- Real-time equipment condition monitoring.
- Vibration, temperature, and current telemetry.
- Machine-learning-based anomaly detection.
- Normal, Warning, and Critical equipment states.
- Predictive maintenance and Remaining Useful Life (RUL) indicators.
- Interactive monitoring dashboard and alert management.
- Role-based authentication and authorization.
- IoT device registration and authenticated telemetry ingestion.
- LCD and relay integration interface with cloud-side shadow-only operation.
- Multilingual interface support.
- Decision-support and maintenance insights.

---

## System Architecture

```text
        SENSOR / SIMULATION INPUTS
                   |
       +-----------+-----------+
       |           |           |
   ADXL345      DS18B20     ACS712
  Vibration   Temperature   Current
       |           |           |
       +-----------+-----------+
                   |
             IoT Integration
                   |
              HTTPS / REST
                   |
       +-------------------------+
       |     FASTAPI BACKEND     |
       |                         |
       |  Authentication         |
       |  Device Validation      |
       |  Telemetry Processing   |
       |  ML Inference           |
       |  Anomaly Detection      |
       |  Decision Support       |
       |  Database Services      |
       +-------------------------+
                   |
          +--------+--------+
          |                 |
     PostgreSQL          ML Models
       / Neon          XGBoost
          |             Isolation Forest
          |             ONNX GRU
          |
       +-------------------------+
       |     REACT FRONTEND      |
       |                         |
       |  Login and Registration |
       |  Monitoring Dashboard   |
       |  Alerts and Reports     |
       |  Analytics              |
       |  User Management        |
       +-------------------------+
                   |
              VERCEL
```

---

## Hardware Integration

The hardware integration design uses the following components:

| Component | Purpose |
|---|---|
| Raspberry Pi 3B | Edge computing platform |
| ADXL345 | Vibration measurement |
| DS18B20 | Temperature measurement |
| ACS712 30A | Current measurement |
| ADS1115 | Analog-to-digital conversion |
| LCD | Equipment status display |
| Relay module | Control-interface integration |

Sensor readings can be supplied through the IoT integration layer or simulation inputs.

**Deployment note:** The cloud deployment registers the LCD/relay adapter in `SHADOW_ONLY` mode. Physical GPIO actuation is disabled.

---

## Machine Learning

IntelliWatch uses a combination of machine-learning approaches for equipment monitoring and predictive maintenance.

| Model / Component | Purpose |
|---|---|
| XGBoost | Equipment condition classification |
| Isolation Forest | Unsupervised anomaly detection |
| ONNX GRU | Sequence-based temporal inference |
| RUL estimation | Predictive maintenance indicators |
| KAIST dataset | Research and model-development data |

### Equipment Health Classification

- **NORMAL:** Operating conditions within expected limits.
- **WARNING:** Potential abnormal behaviour requiring attention.
- **CRITICAL:** Severe abnormality requiring investigation.

### Remaining Useful Life

The system provides maintenance-oriented RUL categories:

- Stable
- Warning
- Soon
- Imminent

RUL outputs are estimates for decision support, not guaranteed failure predictions.

---

## Authentication and Access Control

The application includes Firebase-based authentication integration and backend-side authorization.

Supported access roles:

| Role | Access |
|---|---|
| ADMIN | Administrative functions and user management |
| OPERATOR | Monitoring and operational information |
| MAINTENANCE_ENGINEER | Maintenance and authorized control functions |

Security features include:

- Firebase token verification.
- Backend role validation.
- Secure session handling.
- Session versioning.
- Protected application routes.
- Authenticated IoT device communication.

Production Firebase project: `intelliwatch-production`.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Python 3.11, FastAPI |
| Database | PostgreSQL, Neon |
| Local database fallback | SQLite |
| Machine Learning | XGBoost, Isolation Forest, ONNX, GRU |
| Authentication | Firebase Authentication, backend session security |
| IoT | Raspberry Pi, sensor integration, REST APIs |
| Deployment | Vercel, Render |
| Version Control | Git, GitHub |

---

## Repository Structure

```text
Miniproject5/
|
+-- Backend/
|   +-- server.py
|   +-- database.py
|   +-- auth.py
|   +-- intelliwatch_engine.py
|   +-- model_registry.py
|   +-- iot_layer.py
|   +-- tests/
|
+-- frontend/
|   +-- src/
|   +-- public/
|   +-- package.json
|
+-- KAIST/
|
+-- docs/
|   +-- runbooks/
|
+-- requirements.txt
+-- render.yaml
+-- vercel.json
+-- README.md
```

---

## Running Locally

### Prerequisites

- Python 3.11
- Node.js and npm
- Git
- PostgreSQL for database-backed development, or the configured SQLite fallback

### 1. Clone the repository

```bash
git clone https://github.com/LakshmiNarayana124/Miniproject5.git
cd Miniproject5
```

### 2. Start the backend

```bash
cd Backend
pip install -r requirements.txt
uvicorn server:app --reload --port 8000
```

Backend API:

```text
http://localhost:8000
```

Interactive API documentation:

```text
http://localhost:8000/docs
```

### 3. Start the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Configure the frontend API endpoint using the Vite environment variable:

```env
# frontend/.env.local (standard local HTTP setup)
VITE_API_URL=http://localhost:8000

# For an HTTPS local setup, use the matching backend HTTPS URL instead.
```

Use the appropriate environment configuration for your local or deployed environment.

### 4. Backend environment configuration

Configure the required values in your deployment environment or local environment file:

```env
DATABASE_URL=<your-postgresql-connection-string>
INTELLIWATCH_SECRET_KEY=<your-generated-secret>
FIREBASE_PROJECT_ID=intelliwatch-production
INTELLIWATCH_CORS_ORIGINS=<your-frontend-origins>
```

Never commit credentials, private keys, database connection strings, or production secrets to GitHub.

---

## Deployment

### Frontend — Vercel

- Repository: `LakshmiNarayana124/Miniproject5`
- Deployment branch: `deploy/intelliwatch-dec-2026`
- Root directory: `frontend`
- Build command: `npm run build`
- API configuration: `VITE_API_URL`

### Backend — Render

- Repository: `LakshmiNarayana124/Miniproject5`
- Deployment branch: `deploy/intelliwatch-dec-2026`
- Root directory: `Backend`
- Build command: `pip install -r requirements.txt`
- Start command:

```bash
uvicorn server:app --host 0.0.0.0 --port $PORT
```

Production configuration is managed through Render environment variables.

---

## Testing and Validation

The deployment preparation included:

- Backend automated test suite: 143 passed.
- Frontend production build: successful.
- Git staged-diff whitespace validation: successful.
- Admin route authorization checks.
- Backend deployment and database initialization verification.
- Render registration-status endpoint verification.

These checks describe the deployment validation performed; they do not imply that every physical hardware configuration has been tested.

---

## Research References

The project draws on research in predictive maintenance, industrial IoT, anomaly detection, and edge machine learning.

1. Samatas et al. — [Predictive Maintenance: Bridging Artificial Intelligence and IoT (2021)](https://arxiv.org/abs/2103.11148).
2. Raeiszadeh et al. — [Real-Time Adaptive Anomaly Detection in Industrial IoT Environments (2026)](https://arxiv.org/abs/2601.03085).
3. Givnan et al. — [Real-Time Predictive Maintenance using Autoencoder Reconstruction and Anomaly Detection (2021)](https://arxiv.org/abs/2110.01447).
4. Antonini et al. — [An Adaptable and Unsupervised TinyML Anomaly Detection System for Extreme Industrial Environments (2023)](https://www.mdpi.com/1424-8220/23/4/2344).

These papers provide research context and are not claims of certification or direct validation of the IntelliWatch implementation.

---

## Limitations and Safety

- This is an academic prototype and decision-support platform.
- Sensor simulation and hardware integration should be evaluated separately.
- Model predictions depend on training data, calibration, and input quality.
- RUL values are estimates and must not be treated as guaranteed equipment-life predictions.
- Cloud deployment uses shadow-only relay integration.
- Do not connect this prototype directly to safety-critical industrial machinery without independent engineering validation, certified safety systems, and appropriate fail-safe controls.

---

## License

No open-source license has been specified. All rights and licensing terms remain subject to the repository owner's decision.

---

## Project

**IntelliWatch — Real-Time Anomaly Detection & Decision Support System**

Repository: https://github.com/LakshmiNarayana124/Miniproject5

Built as an academic project exploring the integration of Artificial Intelligence, Machine Learning, IoT, and predictive maintenance.
