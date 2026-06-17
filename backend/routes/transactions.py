import csv
from io import StringIO
import re
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.orm import Session
from typing import List
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import get_db
from models.models import Transaction, User
from models.schemas import TransactionCreate, TransactionResponse, BudgetUpdate
from auth.security import get_current_user

router = APIRouter(prefix="/transactions", tags=["transactions"])

@router.post("/", response_model=TransactionResponse)
def create_transaction(
    transaction_data: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Basic date validation (YYYY-MM-DD)
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", transaction_data.date):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Date must be in YYYY-MM-DD format"
        )
    
    db_transaction = Transaction(
        user_id=current_user.id,
        date=transaction_data.date,
        description=transaction_data.description,
        amount=transaction_data.amount,
        category=transaction_data.category
    )
    db.add(db_transaction)
    db.commit()
    db.refresh(db_transaction)
    return db_transaction

@router.get("/", response_model=List[TransactionResponse])
def get_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(Transaction).filter(Transaction.user_id == current_user.id).order_by(Transaction.date.desc()).all()

@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    transaction = db.query(Transaction).filter(
        Transaction.id == transaction_id,
        Transaction.user_id == current_user.id
    ).first()
    
    if not transaction:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transaction not found"
        )
    
    db.delete(transaction)
    db.commit()
    return

@router.put("/budget", response_model=BudgetUpdate)
def update_budget(
    budget_data: BudgetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if budget_data.monthly_budget < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Budget cannot be negative"
        )
    current_user.monthly_budget = budget_data.monthly_budget
    db.commit()
    return budget_data

@router.post("/upload-csv")
def upload_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not file.filename.endswith('.csv'):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only CSV files are allowed"
        )
    
    try:
        contents = file.file.read().decode("utf-8")
        csv_file = StringIO(contents)
        
        # Read with dict reader
        reader = csv.DictReader(csv_file)
        
        if not reader.fieldnames:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="CSV file is empty or missing headers"
            )
            
        # Verify headers case-insensitively
        fieldnames_cleaned = [f.strip().lower() for f in reader.fieldnames]
        required_headers = ["date", "description", "amount", "category"]
        
        header_mapping = {}
        for req in required_headers:
            match = next((h for h in reader.fieldnames if h.strip().lower() == req), None)
            if not match:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"CSV must contain header: {req.capitalize()}"
                )
            header_mapping[req] = match
            
        success_count = 0
        error_rows = []
        transactions_to_add = []
        
        for idx, row in enumerate(reader, start=2):
            try:
                date_str = row[header_mapping["date"]].strip()
                description = row[header_mapping["description"]].strip()
                amount_str = row[header_mapping["amount"]].strip()
                category = row[header_mapping["category"]].strip()
                
                # Check for empty values
                if not date_str or not description or not amount_str or not category:
                    raise ValueError("All fields (Date, Description, Amount, Category) must be non-empty")
                
                # Date format normalization/validation
                normalized_date = None
                if re.match(r"^\d{4}-\d{2}-\d{2}$", date_str):
                    normalized_date = date_str
                elif re.match(r"^\d{1,2}/\d{1,2}/\d{4}$", date_str):  # M/D/YYYY or D/M/YYYY or DD/MM/YYYY
                    parts = date_str.split("/")
                    # We will assume DD/MM/YYYY for Indian locale by default, but check if month is parts[0] or parts[1]
                    # We'll use day=parts[0], month=parts[1], year=parts[2]
                    day, month, year = parts[0], parts[1], parts[2]
                    # Simple boundary check: if month is > 12 and day <= 12, swap them to be safe
                    if int(month) > 12 and int(day) <= 12:
                        day, month = month, day
                    normalized_date = f"{year}-{month.zfill(2)}-{day.zfill(2)}"
                elif re.match(r"^\d{1,2}-\d{1,2}-\d{4}$", date_str):  # D-M-YYYY or DD-MM-YYYY
                    parts = date_str.split("-")
                    day, month, year = parts[0], parts[1], parts[2]
                    if int(month) > 12 and int(day) <= 12:
                        day, month = month, day
                    normalized_date = f"{year}-{month.zfill(2)}-{day.zfill(2)}"
                else:
                    raise ValueError("Invalid date format. Expected YYYY-MM-DD, DD/MM/YYYY, or DD-MM-YYYY")
                
                # Clean amount: strip currency symbols like ₹, $, commas, spaces
                clean_amount_str = re.sub(r"[^\d.-]", "", amount_str)
                amount = float(clean_amount_str)
                
                db_transaction = Transaction(
                    user_id=current_user.id,
                    date=normalized_date,
                    description=description,
                    amount=amount,
                    category=category
                )
                transactions_to_add.append(db_transaction)
                success_count += 1
            except Exception as e:
                error_rows.append({"row": idx, "error": str(e)})
        
        if transactions_to_add:
            db.add_all(transactions_to_add)
            db.commit()
            
        return {
            "message": "CSV processing completed",
            "success_count": success_count,
            "error_count": len(error_rows),
            "errors": error_rows[:10]
        }
        
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process CSV file: {str(e)}"
        )
