from datetime import datetime, timedelta
import calendar
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict, Any
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from models.models import Transaction, User
from models.schemas import InsightCard, CategorySpend, MonthlyTrend, DashboardSummary

def get_dashboard_summary(db: Session, user: User) -> DashboardSummary:
    # Get current date info
    now = datetime.now()
    current_month_str = now.strftime("%Y-%m")
    
    # 1. Total spent this month
    current_month_transactions = db.query(Transaction).filter(
        Transaction.user_id == user.id,
        Transaction.date.like(f"{current_month_str}%")
    ).all()
    
    total_spent_this_month = sum(t.amount for t in current_month_transactions)
    
    # 2. Category-wise breakdown (current month)
    category_totals = {}
    for t in current_month_transactions:
        category_totals[t.category] = category_totals.get(t.category, 0.0) + t.amount
        
    category_breakdown = []
    for cat, amt in category_totals.items():
        pct = (amt / total_spent_this_month * 100) if total_spent_this_month > 0 else 0.0
        category_breakdown.append(CategorySpend(category=cat, amount=amt, percentage=round(pct, 1)))
    # Sort by amount descending
    category_breakdown.sort(key=lambda x: x.amount, reverse=True)
    
    # 3. Monthly trends (group all transactions by month)
    # Group by SUBSTR(date, 1, 7) for SQLite compatibility
    trends_query = db.query(
        func.substr(Transaction.date, 1, 7).label("month"),
        func.sum(Transaction.amount).label("total")
    ).filter(
        Transaction.user_id == user.id
    ).group_by(
        "month"
    ).order_by(
        "month"
    ).all()
    
    monthly_trends = [
        MonthlyTrend(month=row.month, amount=float(row.total))
        for row in trends_query
    ]
    
    # If trends are empty, add a placeholder for the current month
    if not monthly_trends:
        monthly_trends = [MonthlyTrend(month=current_month_str, amount=0.0)]
        
    return DashboardSummary(
        total_spent=total_spent_this_month,
        monthly_budget=user.monthly_budget,
        category_breakdown=category_breakdown,
        monthly_trends=monthly_trends
    )

def generate_smart_insights(db: Session, user: User) -> Dict[str, Any]:
    insights: List[InsightCard] = []
    
    now = datetime.now()
    today_str = now.strftime("%Y-%m-%d")
    current_month_str = now.strftime("%Y-%m")
    
    # Fetch all transactions for calculations
    all_transactions = db.query(Transaction).filter(Transaction.user_id == user.id).all()
    if not all_transactions:
        return {
            "insights": [
                InsightCard(
                    type="no_data",
                    title="Welcome to SmartSpend!",
                    message="Upload a CSV or add transactions manually to generate insights and track your spending.",
                    severity="info"
                )
            ],
            "projected_spend": 0.0,
            "exceeds_budget": False
        }
        
    # --- Calculation Helper: Date Ranges ---
    today = now.date()
    
    # Current Week (last 7 days, from today-6 to today)
    current_week_start = today - timedelta(days=6)
    current_week_txs = [t for t in all_transactions if current_week_start.strftime("%Y-%m-%d") <= t.date <= today_str]
    
    # Prior Week (days 7 to 13 ago)
    prior_week_start = today - timedelta(days=13)
    prior_week_end = today - timedelta(days=7)
    prior_week_txs = [t for t in all_transactions if prior_week_start.strftime("%Y-%m-%d") <= t.date <= prior_week_end.strftime("%Y-%m-%d")]
    
    # Current Month Spend
    current_month_txs = [t for t in all_transactions if t.date.startswith(current_month_str)]
    current_month_spend = sum(t.amount for t in current_month_txs)
    
    # --- Insight 1: Weekly Comparison (specifically on Food) ---
    food_curr = sum(t.amount for t in current_week_txs if t.category.lower() == "food")
    food_prior = sum(t.amount for t in prior_week_txs if t.category.lower() == "food")
    
    if food_prior > 0:
        food_pct = ((food_curr - food_prior) / food_prior) * 100
        if food_pct >= 5:
            insights.append(InsightCard(
                type="food_increase",
                title="Food Expense Spike",
                message=f"You spent ₹{food_curr:.2f} on food this week, which is {food_pct:.0f}% more than last week (₹{food_prior:.2f}).",
                severity="warning"
            ))
        elif food_pct <= -5:
            insights.append(InsightCard(
                type="food_decrease",
                title="Food Expense Savings!",
                message=f"Great job! You spent ₹{food_curr:.2f} on food this week, which is {abs(food_pct):.0f}% less than last week (₹{food_prior:.2f}).",
                severity="success"
            ))
    elif food_curr > 0:
        insights.append(InsightCard(
            type="food_new",
            title="Food Expenses Started",
            message=f"You spent ₹{food_curr:.2f} on food this week. Be mindful of food bills relative to other categories.",
            severity="info"
        ))
        
    # --- Insight 2: Highest Expense Category ---
    category_totals = {}
    for t in all_transactions:
        category_totals[t.category] = category_totals.get(t.category, 0.0) + t.amount
        
    if category_totals:
        highest_cat = max(category_totals, key=category_totals.get)
        highest_amount = category_totals[highest_cat]
        total_all_time = sum(t.amount for t in all_transactions)
        cat_pct = (highest_amount / total_all_time * 100) if total_all_time > 0 else 0.0
        
        insights.append(InsightCard(
            type="highest_expense",
            title="Top Spending Category",
            message=f"Your highest expense category is '{highest_cat}' with a total of ₹{highest_amount:.2f} ({cat_pct:.0f}% of all-time spending).",
            severity="info"
        ))
        
    # --- Insight 3: Budget Alerts & Simple Predictions ---
    projected_spend = 0.0
    exceeds_budget = False
    
    if user.monthly_budget > 0:
        current_day = today.day
        _, days_in_month = calendar.monthrange(today.year, today.month)
        
        avg_daily = current_month_spend / current_day if current_day > 0 else 0.0
        projected_spend = avg_daily * days_in_month
        
        if current_month_spend > user.monthly_budget:
            exceeds_budget = True
            insights.append(InsightCard(
                type="budget_exceeded",
                title="Budget Exceeded!",
                message=f"You have exceeded your monthly budget of ₹{user.monthly_budget:.2f}! Total spent so far: ₹{current_month_spend:.2f}.",
                severity="warning"
            ))
        elif current_month_spend > 0.8 * user.monthly_budget:
            insights.append(InsightCard(
                type="budget_close",
                title="Approaching Budget Limit",
                message=f"You have used {current_month_spend/user.monthly_budget*100:.0f}% of your monthly budget (₹{current_month_spend:.2f} / ₹{user.monthly_budget:.2f}).",
                severity="warning"
            ))
        elif projected_spend > user.monthly_budget:
            insights.append(InsightCard(
                type="budget_projection_warning",
                title="Potential Budget Overrun",
                message=f"At your current daily average of ₹{avg_daily:.2f}, you are projected to spend ₹{projected_spend:.2f} this month, which exceeds your ₹{user.monthly_budget:.2f} budget by ₹{projected_spend - user.monthly_budget:.2f}.",
                severity="warning"
            ))
        else:
            insights.append(InsightCard(
                type="budget_on_track",
                title="Budget On Track",
                message=f"You are on track to stay within your budget! Projected spend is ₹{projected_spend:.2f} against your ₹{user.monthly_budget:.2f} limit.",
                severity="success"
            ))
            
    return {
        "insights": insights,
        "projected_spend": round(projected_spend, 2),
        "exceeds_budget": exceeds_budget
    }
