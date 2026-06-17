from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import sys
import os

# Ensure backend directory is in path for relative imports
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from database import engine, Base
from routes import auth, transactions, insights

# Create database tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="SmartSpend API",
    description="Backend services for SmartSpend Personal Finance Insights Dashboard",
    version="1.0.0"
)

# Configure CORS for frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For dev simplicity, allow all
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes with the /api prefix
app.include_router(auth.router, prefix="/api")
app.include_router(transactions.router, prefix="/api")
app.include_router(insights.router, prefix="/api")

@app.get("/")
def read_root():
    return {"message": "Welcome to SmartSpend API. Visit /docs for Swagger UI documentation."}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
