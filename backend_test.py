import requests
import sys
import json
from datetime import datetime

class HospitalAPITester:
    def __init__(self, base_url="https://medcare-system-5.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tokens = {}  # Store tokens for different roles
        self.users = {}   # Store user data for different roles
        self.test_data = {}  # Store created test data
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log_test(self, name, success, details=""):
        """Log test results"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
            self.failed_tests.append(f"{name}: {details}")

    def make_request(self, method, endpoint, data=None, token=None, expected_status=200):
        """Make HTTP request with proper headers"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)

            success = response.status_code == expected_status
            return success, response.status_code, response.json() if response.content else {}

        except requests.exceptions.RequestException as e:
            return False, 0, {"error": str(e)}
        except json.JSONDecodeError:
            return False, response.status_code, {"error": "Invalid JSON response"}

    def test_login(self, email, password, role_name):
        """Test login for different roles"""
        print(f"\n🔐 Testing {role_name} login...")
        
        success, status_code, response = self.make_request(
            'POST', 'auth/login', 
            data={"email": email, "password": password}
        )
        
        if success and 'access_token' in response:
            self.tokens[role_name] = response['access_token']
            self.users[role_name] = response['user']
            self.log_test(f"{role_name} login", True)
            return True
        else:
            self.log_test(f"{role_name} login", False, f"Status: {status_code}, Response: {response}")
            return False

    def test_patient_registration(self):
        """Test patient self-registration"""
        print(f"\n👤 Testing patient registration...")
        
        timestamp = datetime.now().strftime("%H%M%S")
        patient_data = {
            "email": f"test.patient.{timestamp}@email.com",
            "full_name": f"Test Patient {timestamp}",
            "phone": f"+123456{timestamp}",
            "password": "testpass123",
            "date_of_birth": "1990-01-01",
            "gender": "male",
            "address": "123 Test Street",
            "emergency_contact": "+1234567890"
        }
        
        success, status_code, response = self.make_request(
            'POST', 'auth/register-patient', 
            data=patient_data
        )
        
        if success and 'access_token' in response:
            self.tokens['new_patient'] = response['access_token']
            self.users['new_patient'] = response['user']
            self.test_data['new_patient_email'] = patient_data['email']
            self.log_test("Patient registration", True)
            return True
        else:
            self.log_test("Patient registration", False, f"Status: {status_code}, Response: {response}")
            return False

    def test_dashboard_stats(self):
        """Test dashboard statistics (admin/staff only)"""
        print(f"\n📊 Testing dashboard stats...")
        
        for role in ['admin', 'doctor', 'receptionist']:
            if role in self.tokens:
                success, status_code, response = self.make_request(
                    'GET', 'dashboard/stats', 
                    token=self.tokens[role]
                )
                
                if success and 'total_patients' in response:
                    self.log_test(f"Dashboard stats for {role}", True)
                else:
                    self.log_test(f"Dashboard stats for {role}", False, f"Status: {status_code}")

    def test_patients_list(self):
        """Test getting patients list (staff only)"""
        print(f"\n👥 Testing patients list...")
        
        # Test staff access
        for role in ['admin', 'doctor', 'receptionist']:
            if role in self.tokens:
                success, status_code, response = self.make_request(
                    'GET', 'patients', 
                    token=self.tokens[role]
                )
                
                if success and isinstance(response, list):
                    self.log_test(f"Patients list for {role}", True)
                    if response and role == 'admin':  # Store patient ID for later tests
                        self.test_data['patient_id'] = response[0]['id']
                else:
                    self.log_test(f"Patients list for {role}", False, f"Status: {status_code}")

        # Test patient access (should be forbidden)
        if 'patient' in self.tokens:
            success, status_code, response = self.make_request(
                'GET', 'patients', 
                token=self.tokens['patient'],
                expected_status=403
            )
            self.log_test("Patients list access denied for patient", success)

    def test_appointments(self):
        """Test appointment functionality"""
        print(f"\n📅 Testing appointments...")
        
        # Test creating appointment (patient only)
        if 'patient' in self.tokens and 'doctor' in self.users:
            appointment_data = {
                "doctor_id": self.users['doctor']['id'],
                "appointment_date": "2024-12-25",
                "appointment_time": "10:00",
                "reason": "Regular checkup"
            }
            
            success, status_code, response = self.make_request(
                'POST', 'appointments', 
                data=appointment_data,
                token=self.tokens['patient'],
                expected_status=200
            )
            
            if success and 'id' in response:
                self.test_data['appointment_id'] = response['id']
                self.log_test("Create appointment", True)
            else:
                self.log_test("Create appointment", False, f"Status: {status_code}, Response: {response}")

        # Test getting appointments
        for role in ['patient', 'doctor', 'admin']:
            if role in self.tokens:
                success, status_code, response = self.make_request(
                    'GET', 'appointments', 
                    token=self.tokens[role]
                )
                
                if success and isinstance(response, list):
                    self.log_test(f"Get appointments for {role}", True)
                else:
                    self.log_test(f"Get appointments for {role}", False, f"Status: {status_code}")

        # Test updating appointment status (doctor/receptionist only)
        if 'appointment_id' in self.test_data and 'doctor' in self.tokens:
            update_data = {
                "status": "confirmed",
                "notes": "Appointment confirmed"
            }
            
            success, status_code, response = self.make_request(
                'PUT', f'appointments/{self.test_data["appointment_id"]}', 
                data=update_data,
                token=self.tokens['doctor']
            )
            
            if success and response.get('status') == 'confirmed':
                self.log_test("Update appointment status", True)
            else:
                self.log_test("Update appointment status", False, f"Status: {status_code}")

    def test_medical_records(self):
        """Test medical records functionality"""
        print(f"\n🏥 Testing medical records...")
        
        # Test creating medical record (doctor only)
        if 'doctor' in self.tokens and 'patient_id' in self.test_data:
            record_data = {
                "id": "test-record-123",
                "patient_id": self.test_data['patient_id'],
                "doctor_id": self.users['doctor']['id'],
                "visit_date": "2024-12-20",
                "diagnosis": "Common cold",
                "prescription": "Rest and fluids",
                "notes": "Patient feeling better"
            }
            
            success, status_code, response = self.make_request(
                'POST', 'medical-records', 
                data=record_data,
                token=self.tokens['doctor']
            )
            
            if success:
                self.log_test("Create medical record", True)
            else:
                self.log_test("Create medical record", False, f"Status: {status_code}, Response: {response}")

        # Test getting patient medical records
        if 'patient_id' in self.test_data:
            for role in ['doctor', 'admin']:
                if role in self.tokens:
                    success, status_code, response = self.make_request(
                        'GET', f'medical-records/patient/{self.test_data["patient_id"]}', 
                        token=self.tokens[role]
                    )
                    
                    if success and isinstance(response, list):
                        self.log_test(f"Get medical records for {role}", True)
                    else:
                        self.log_test(f"Get medical records for {role}", False, f"Status: {status_code}")

    def test_admin_functions(self):
        """Test admin-only functions"""
        print(f"\n👑 Testing admin functions...")
        
        if 'admin' in self.tokens:
            # Test getting all users
            success, status_code, response = self.make_request(
                'GET', 'users', 
                token=self.tokens['admin']
            )
            
            if success and isinstance(response, list):
                self.log_test("Get all users (admin)", True)
            else:
                self.log_test("Get all users (admin)", False, f"Status: {status_code}")

            # Test creating new staff user
            timestamp = datetime.now().strftime("%H%M%S")
            staff_data = {
                "email": f"test.nurse.{timestamp}@hospital.com",
                "full_name": f"Test Nurse {timestamp}",
                "phone": f"+987654{timestamp}",
                "role": "nurse",
                "password": "testpass123"
            }
            
            success, status_code, response = self.make_request(
                'POST', 'auth/create-user', 
                data=staff_data,
                token=self.tokens['admin']
            )
            
            if success and response.get('role') == 'nurse':
                self.log_test("Create staff user (admin)", True)
            else:
                self.log_test("Create staff user (admin)", False, f"Status: {status_code}, Response: {response}")

            # Test seeding data
            success, status_code, response = self.make_request(
                'POST', 'seed-data', 
                token=self.tokens['admin']
            )
            
            if success:
                self.log_test("Seed data (admin)", True)
            else:
                self.log_test("Seed data (admin)", False, f"Status: {status_code}")

    def test_unauthorized_access(self):
        """Test unauthorized access attempts"""
        print(f"\n🚫 Testing unauthorized access...")
        
        # Test accessing protected endpoints without token (expect 403 due to missing auth header)
        protected_endpoints = [
            ('GET', 'dashboard/stats', 403),
            ('GET', 'patients', 403),
            ('GET', 'appointments', 403),
            ('GET', 'users', 403)
        ]
        
        for method, endpoint, expected_status in protected_endpoints:
            success, status_code, response = self.make_request(
                method, endpoint, 
                expected_status=expected_status
            )
            if not success:
                print(f"  Expected {expected_status}, got {status_code} for {endpoint}")
            self.log_test(f"Unauthorized access to {endpoint}", success)

        # Test patient trying to access admin endpoints
        if 'patient' in self.tokens:
            admin_endpoints = [
                ('GET', 'users', 403),
                ('POST', 'seed-data', 403)
            ]
            
            for method, endpoint, expected_status in admin_endpoints:
                success, status_code, response = self.make_request(
                    method, endpoint, 
                    token=self.tokens['patient'],
                    expected_status=expected_status
                )
                self.log_test(f"Patient forbidden access to {endpoint}", success)

    def run_all_tests(self):
        """Run all backend tests"""
        print("🏥 Starting Hospital Management System Backend Tests")
        print("=" * 60)
        
        # Test authentication for all roles
        test_accounts = [
            ("admin@hospital.com", "password123", "admin"),
            ("dr.smith@hospital.com", "password123", "doctor"),
            ("reception@hospital.com", "password123", "receptionist"),
            ("john.patient@email.com", "password123", "patient")
        ]
        
        for email, password, role in test_accounts:
            self.test_login(email, password, role)
        
        # Test patient registration
        self.test_patient_registration()
        
        # Test core functionality
        self.test_dashboard_stats()
        self.test_patients_list()
        self.test_appointments()
        self.test_medical_records()
        self.test_admin_functions()
        self.test_unauthorized_access()
        
        # Print results
        print("\n" + "=" * 60)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.failed_tests:
            print(f"\n❌ Failed Tests ({len(self.failed_tests)}):")
            for failure in self.failed_tests:
                print(f"  - {failure}")
        else:
            print("\n🎉 All tests passed!")
        
        return len(self.failed_tests) == 0

def main():
    tester = HospitalAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())