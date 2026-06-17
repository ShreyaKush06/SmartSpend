from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import get_db
from models.models import User
from models.schemas import DashboardSummary, InsightsResponse
from auth.security import get_current_user
from services.insights_service import get_dashboard_summary, generate_smart_insights

router = APIRouter(prefix="/insights", tags=["insights"])

@router.get("/summary", response_model=DashboardSummary)
def read_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_dashboard_summary(db, current_user)

@router.get("/smart", response_model=InsightsResponse)
def read_insights(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = generate_smart_insights(db, current_user)
    return result
