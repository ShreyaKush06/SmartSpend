# SmartSpend – Personal Finance Insights Dashboard

SmartSpend is a premium personal finance web application that allows users to upload transaction CSVs or manually log transactions. It automatically aggregates financial statistics, computes smart insights (e.g., food bills comparison, highest spend category, average-daily projections), and provides visual alerts when approaching or exceeding monthly budgets.

---

## Technical Stack
- **Frontend**: React (Vite), Tailwind CSS v3, Recharts, Lucide Icons
- **Backend**: FastAPI (Python), REST APIs
- **Database**: SQLite (SQLAlchemy ORM)
- **Deployment**: Docker, Docker Compose

---

## Directory Structure
```
smartspend/
│
├── frontend/             # React SPA (Vite + Tailwind CSS v3)
├── backend/              # FastAPI Server (SQLAlchemy ORM)
│   ├── auth/             # JWT & Password Hashing security helpers
│   ├── models/           # DB tables (models.py) & schemas (schemas.py)
│   ├── routes/           # REST endpoints (auth, transactions, insights)
│   ├── services/         # Algorithms for Insights and Trends
│   ├── database.py       # SQLAlchemy Session config
│   └── main.py           # FastAPI server entry point
│
├── database/             # SQLite DB store
├── docker/               # Container configurations (Dockerfiles)
├── docker-compose.yml    # Root multi-container composer
└── README.md             # Project documentation
```

---

## Getting Started Locally

### 1. Prerequisites
- **Node.js** (v18+)
- **Python** (v3.11+)

---

### 2. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create a virtual environment and activate it:
   ```bash
   python -m venv venv
   # On Windows (CMD/PowerShell):
   venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the backend developer server:
   ```bash
   python main.py
   ```
   The backend will be running at `http://localhost:8000`. You can inspect the interactive Swagger API documentation at `http://localhost:8000/docs`.

---

### 3. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite React development server:
   ```bash
   npm run dev
   ```
   The frontend will be running at `http://localhost:5173`. Open it in your web browser.

---

## Deploying with Docker

You can spin up both the frontend and backend using Docker Compose.

1. Ensure Docker Desktop is installed and running.
2. In the project root directory, run:
   ```bash
   docker-compose up --build
   ```
3. Access:
   - **Frontend Dashboard**: `http://localhost:3000`
   - **Backend API Docs**: `http://localhost:8000/docs`

---

## Transaction CSV Schema
When importing transactions via a CSV file, ensure the file contains headers matching:
`Date, Description, Amount, Category`

### Sample Format:
```csv
Date,Description,Amount,Category
2026-06-15,Grocery shopping,1500,Food
2026-06-16,Airtel Broadband,999,Utilities
2026-06-17,Monthly apartment rent,12000,Rent
2026-06-17,Dinner with friends,850,Food
```
*Note*: The importer supports standard date formats like `YYYY-MM-DD`, `DD/MM/YYYY`, and `DD-MM-YYYY` and automatically cleans currency symbols and commas.
