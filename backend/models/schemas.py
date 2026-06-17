from pydantic import BaseModel, EmailStr
from typing import List, Optional

# --- Authentication Schemas ---
class UserCreate(BaseModel):
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    email: str
    monthly_budget: float

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    user_id: Optional[int] = None
    email: Optional[str] = None

# --- Transaction Schemas ---
class TransactionCreate(BaseModel):
    date: str  # YYYY-MM-DD format
    description: str
    amount: float
    category: str

class TransactionResponse(BaseModel):
    id: int
    user_id: int
    date: str
    description: str
    amount: float
    category: str

    class Config:
        from_attributes = True

class BudgetUpdate(BaseModel):
    monthly_budget: float

# --- Dashboard & Insights Schemas ---
class CategorySpend(BaseModel):
    category: str
    amount: float
    percentage: float

class MonthlyTrend(BaseModel):
    month: str  # YYYY-MM format
    amount: float

class DashboardSummary(BaseModel):
    total_spent: float
    monthly_budget: float
    category_breakdown: List[CategorySpend]
    monthly_trends: List[MonthlyTrend]

class InsightCard(BaseModel):
    type: str  # e.g., "food_increase", "highest_expense", "budget_alert"
    title: str
    message: str
    severity: str  # "warning" | "info" | "success"

class InsightsResponse(BaseModel):
    insights: List[InsightCard]
    projected_spend: float
    exceeds_budget: bool
