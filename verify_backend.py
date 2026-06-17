import subprocess
import time
import urllib.request
import urllib.error
import json
import os
import sys

# Test server configuration
TEST_PORT = 8001
BASE_URL = f"http://127.0.0.1:{TEST_PORT}/api"

def make_request(url, method="GET", data=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
        
    req_data = None
    if data:
        req_data = json.dumps(data).encode("utf-8")
        
    req = urllib.request.Request(url, data=req_data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as response:
            res_data = response.read().decode("utf-8")
            return response.status, json.loads(res_data) if res_data else {}
    except urllib.error.HTTPError as e:
        err_content = e.read().decode("utf-8")
        try:
            return e.code, json.loads(err_content)
        except Exception:
            return e.code, {"detail": err_content}
    except Exception as e:
        return 500, {"detail": str(e)}

def run_tests():
    print("--- Starting Backend API Verification ---")
    
    # 1. Test registration
    print("Testing signup...")
    signup_payload = {
        "email": "testuser@smartspend.com",
        "password": "securepassword123"
    }
    status, response = make_request(f"{BASE_URL}/auth/signup", "POST", signup_payload)
    if status == 200:
        assert response["email"] == signup_payload["email"]
        assert "id" in response
        print("[OK] Signup successful.")
    elif status == 400 and "Email already registered" in response.get("detail", ""):
        print("[OK] User already registered (Signup skipped).")
    else:
        print(f"Signup failed: Status {status}, Response {response}")
        sys.exit(1)
            
    # 2. Test login
    print("Testing login...")
    login_payload = {
        "email": "testuser@smartspend.com",
        "password": "securepassword123"
    }
    status, response = make_request(f"{BASE_URL}/auth/login", "POST", login_payload)
    assert status == 200
    token = response["access_token"]
    assert token is not None
    print("[OK] Login successful. JWT token received.")
    
    # 3. Test update budget
    print("Testing budget update...")
    budget_payload = {
        "monthly_budget": 15000.0
    }
    status, response = make_request(f"{BASE_URL}/transactions/budget", "PUT", budget_payload, token)
    assert status == 200
    assert response["monthly_budget"] == 15000.0
    print("[OK] Budget updated successfully to INR 15000.0.")
    
    # 4. Test create manual transactions
    print("Testing transaction creation...")
    # Add a transaction for food in current week
    today_str = time.strftime("%Y-%m-%d")
    tx_payload_1 = {
        "date": today_str,
        "description": "Weekly grocery shopping",
        "amount": 2500.0,
        "category": "Food"
    }
    status, response = make_request(f"{BASE_URL}/transactions/", "POST", tx_payload_1, token)
    assert status == 200
    assert response["description"] == tx_payload_1["description"]
    tx_id_1 = response["id"]
    print(f"[OK] Created transaction 1 (Food): ID {tx_id_1}.")
    
    # Add a rent transaction
    tx_payload_2 = {
        "date": today_str,
        "description": "Monthly apartment rent",
        "amount": 8000.0,
        "category": "Rent"
    }
    status, response = make_request(f"{BASE_URL}/transactions/", "POST", tx_payload_2, token)
    assert status == 200
    tx_id_2 = response["id"]
    print(f"[OK] Created transaction 2 (Rent): ID {tx_id_2}.")
    
    # 5. Test fetch transactions list
    print("Testing fetch transactions...")
    status, response = make_request(f"{BASE_URL}/transactions/", "GET", token=token)
    assert status == 200
    assert len(response) >= 2
    print(f"[OK] Successfully retrieved {len(response)} transactions.")
    
    # 6. Test fetch dashboard summary
    print("Testing fetch dashboard summary...")
    status, response = make_request(f"{BASE_URL}/insights/summary", "GET", token=token)
    assert status == 200
    assert response["total_spent"] >= 10500.0
    assert response["monthly_budget"] == 15000.0
    assert len(response["category_breakdown"]) >= 2
    print("[OK] Dashboard summary retrieved and validated.")
    
    # 7. Test fetch insights
    print("Testing fetch smart insights...")
    status, response = make_request(f"{BASE_URL}/insights/smart", "GET", token=token)
    assert status == 200
    insights = response["insights"]
    assert len(insights) > 0
    print(f"[OK] Received {len(insights)} active insights:")
    for ins in insights:
        safe_msg = ins['message'].replace('₹', 'INR')
        print(f"  - [{ins['severity'].upper()}] {ins['title']}: {safe_msg}")
        
    # 8. Test clean-up transaction deletion
    print("Testing transaction deletion...")
    status, response = make_request(f"{BASE_URL}/transactions/{tx_id_1}", "DELETE", token=token)
    assert status == 204
    print("[OK] Transaction 1 deleted successfully.")
    
    status, response = make_request(f"{BASE_URL}/transactions/{tx_id_2}", "DELETE", token=token)
    assert status == 204
    print("[OK] Transaction 2 deleted successfully.")

    print("--- All API Tests Passed Successfully! ---")

if __name__ == "__main__":
    backend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend")
    
    if sys.platform == "win32":
        python_exe = os.path.join(backend_dir, "venv", "Scripts", "python.exe")
    else:
        python_exe = os.path.join(backend_dir, "venv", "bin", "python")
        
    if not os.path.exists(python_exe):
        python_exe = "python"
        
    print(f"Starting backend server on port {TEST_PORT} using {python_exe}...")
    log_file = open("backend_test_server.log", "w")
    server_process = subprocess.Popen(
        [python_exe, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", str(TEST_PORT)],
        cwd=backend_dir,
        stdout=log_file,
        stderr=log_file
    )
    
    try:
        # Wait for the server to spin up
        time.sleep(3)
        # Check if the process is still running
        if server_process.poll() is not None:
            print("Server failed to start.")
            sys.exit(1)
            
        run_tests()
        
    finally:
        print("Shutting down the backend test server...")
        server_process.terminate()
        try:
            server_process.wait(timeout=5)
            print("Server process shut down cleanly.")
        except subprocess.TimeoutExpired:
            server_process.kill()
            print("Server process force killed.")
        log_file.close()
