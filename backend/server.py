from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta, timezone
import jwt
from passlib.context import CryptContext
import secrets

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI(title="Hospital Management System", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
SECRET_KEY = secrets.token_urlsafe(32)
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Utility Functions
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return User(**user)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

def require_roles(allowed_roles: List[str]):
    def role_checker(current_user: 'User' = Depends(get_current_user)):
        if current_user.role not in allowed_roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return current_user
    return role_checker

# Pydantic Models
class UserRole(str):
    ADMIN = "admin"
    DOCTOR = "doctor"
    NURSE = "nurse"
    RECEPTIONIST = "receptionist"
    PATIENT = "patient"

class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    phone: str
    role: str

class UserCreate(UserBase):
    password: str

class PatientRegister(BaseModel):
    email: EmailStr
    full_name: str
    phone: str
    password: str
    date_of_birth: str
    gender: str
    address: str
    emergency_contact: str

class User(UserBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserInDB(User):
    hashed_password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class Patient(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    date_of_birth: str
    gender: str
    address: str
    emergency_contact: str
    blood_type: Optional[str] = None
    allergies: Optional[str] = None
    medical_history: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MedicalRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_id: str
    doctor_id: str
    visit_date: str
    diagnosis: str
    prescription: str
    notes: Optional[str] = None
    lab_reports: Optional[List[str]] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Appointment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_id: str
    doctor_id: str
    appointment_date: str
    appointment_time: str
    status: str = "pending"  # pending, confirmed, completed, cancelled
    reason: str
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AppointmentCreate(BaseModel):
    doctor_id: str
    appointment_date: str
    appointment_time: str
    reason: str

class AppointmentUpdate(BaseModel):
    status: str
    notes: Optional[str] = None

class Invoice(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_id: str
    appointment_id: Optional[str] = None
    amount: float
    description: str
    status: str = "unpaid"  # unpaid, paid
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    paid_at: Optional[datetime] = None

class InvoiceCreate(BaseModel):
    patient_id: str
    appointment_id: Optional[str] = None
    amount: float
    description: str

# Authentication Routes
@api_router.post("/auth/register-patient", response_model=Token)
async def register_patient(patient_data: PatientRegister):
    # Check if user already exists
    existing_user = await db.users.find_one({"email": patient_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    hashed_password = hash_password(patient_data.password)
    user_dict = {
        "id": str(uuid.uuid4()),
        "email": patient_data.email,
        "full_name": patient_data.full_name,
        "phone": patient_data.phone,
        "role": UserRole.PATIENT,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "hashed_password": hashed_password
    }
    
    await db.users.insert_one(user_dict)
    
    # Create patient profile
    patient_dict = {
        "id": str(uuid.uuid4()),
        "user_id": user_dict["id"],
        "date_of_birth": patient_data.date_of_birth,
        "gender": patient_data.gender,
        "address": patient_data.address,
        "emergency_contact": patient_data.emergency_contact,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.patients.insert_one(patient_dict)
    
    # Create token
    access_token = create_access_token(data={"sub": user_dict["id"]})
    user_response = User(**{k: v for k, v in user_dict.items() if k != "hashed_password"})
    
    return Token(access_token=access_token, token_type="bearer", user=user_response)

@api_router.post("/auth/login", response_model=Token)
async def login(login_data: LoginRequest):
    user_doc = await db.users.find_one({"email": login_data.email})
    if not user_doc or not verify_password(login_data.password, user_doc["hashed_password"]):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    
    if not user_doc["is_active"]:
        raise HTTPException(status_code=401, detail="Account is inactive")
    
    access_token = create_access_token(data={"sub": user_doc["id"]})
    user_response = User(**{k: v for k, v in user_doc.items() if k != "hashed_password"})
    
    return Token(access_token=access_token, token_type="bearer", user=user_response)

@api_router.post("/auth/create-user", response_model=User)
async def create_user(user_data: UserCreate, current_user: User = Depends(require_roles(["admin"]))):
    # Check if user already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    hashed_password = hash_password(user_data.password)
    user_dict = {
        "id": str(uuid.uuid4()),
        "email": user_data.email,
        "full_name": user_data.full_name,
        "phone": user_data.phone,
        "role": user_data.role,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "hashed_password": hashed_password
    }
    
    await db.users.insert_one(user_dict)
    return User(**{k: v for k, v in user_dict.items() if k != "hashed_password"})

# Patient Routes
@api_router.get("/patients", response_model=List[Patient])
async def get_patients(current_user: User = Depends(require_roles(["admin", "doctor", "nurse", "receptionist"]))):
    patients = await db.patients.find().to_list(1000)
    return [Patient(**patient) for patient in patients]

@api_router.get("/patients/{patient_id}", response_model=Patient)
async def get_patient(patient_id: str, current_user: User = Depends(get_current_user)):
    # Patients can only access their own data, staff can access any
    if current_user.role == UserRole.PATIENT:
        patient = await db.patients.find_one({"user_id": current_user.id})
        if not patient or patient["id"] != patient_id:
            raise HTTPException(status_code=403, detail="Access denied")
    else:
        patient = await db.patients.find_one({"id": patient_id})
    
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    return Patient(**patient)

# Medical Records Routes
@api_router.post("/medical-records", response_model=MedicalRecord)
async def create_medical_record(record: MedicalRecord, current_user: User = Depends(require_roles(["doctor"]))):
    record_dict = record.dict()
    record_dict["created_at"] = datetime.now(timezone.utc).isoformat()
    await db.medical_records.insert_one(record_dict)
    return record

@api_router.get("/medical-records/patient/{patient_id}", response_model=List[MedicalRecord])
async def get_patient_medical_records(patient_id: str, current_user: User = Depends(get_current_user)):
    # Check access permissions
    if current_user.role == UserRole.PATIENT:
        patient = await db.patients.find_one({"user_id": current_user.id})
        if not patient or patient["id"] != patient_id:
            raise HTTPException(status_code=403, detail="Access denied")
    
    records = await db.medical_records.find({"patient_id": patient_id}).to_list(1000)
    return [MedicalRecord(**record) for record in records]

# Appointment Routes
@api_router.post("/appointments", response_model=Appointment)
async def create_appointment(appointment_data: AppointmentCreate, current_user: User = Depends(get_current_user)):
    if current_user.role != UserRole.PATIENT:
        raise HTTPException(status_code=403, detail="Only patients can book appointments")
    
    # Get patient profile
    patient = await db.patients.find_one({"user_id": current_user.id})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found")
    
    appointment_dict = {
        "id": str(uuid.uuid4()),
        "patient_id": patient["id"],
        "doctor_id": appointment_data.doctor_id,
        "appointment_date": appointment_data.appointment_date,
        "appointment_time": appointment_data.appointment_time,
        "reason": appointment_data.reason,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.appointments.insert_one(appointment_dict)
    return Appointment(**appointment_dict)

@api_router.get("/appointments", response_model=List[Appointment])
async def get_appointments(current_user: User = Depends(get_current_user)):
    query = {}
    
    if current_user.role == UserRole.PATIENT:
        patient = await db.patients.find_one({"user_id": current_user.id})
        if patient:
            query["patient_id"] = patient["id"]
    elif current_user.role == UserRole.DOCTOR:
        query["doctor_id"] = current_user.id
    
    appointments = await db.appointments.find(query).to_list(1000)
    return [Appointment(**appointment) for appointment in appointments]

@api_router.put("/appointments/{appointment_id}", response_model=Appointment)
async def update_appointment(
    appointment_id: str, 
    update_data: AppointmentUpdate, 
    current_user: User = Depends(require_roles(["doctor", "receptionist"]))
):
    appointment = await db.appointments.find_one({"id": appointment_id})
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    
    update_dict = {"status": update_data.status}
    if update_data.notes:
        update_dict["notes"] = update_data.notes
    
    await db.appointments.update_one({"id": appointment_id}, {"$set": update_dict})
    
    updated_appointment = await db.appointments.find_one({"id": appointment_id})
    return Appointment(**updated_appointment)

# Dashboard Routes
@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: User = Depends(require_roles(["admin", "doctor", "receptionist"]))):
    total_patients = await db.patients.count_documents({})
    total_appointments = await db.appointments.count_documents({})
    pending_appointments = await db.appointments.count_documents({"status": "pending"})
    completed_appointments = await db.appointments.count_documents({"status": "completed"})
    
    # Billing stats
    total_invoices = await db.invoices.count_documents({})
    paid_invoices = await db.invoices.count_documents({"status": "paid"})
    unpaid_invoices = await db.invoices.count_documents({"status": "unpaid"})
    
    # Calculate total revenue
    paid_invoices_data = await db.invoices.find({"status": "paid"}).to_list(1000)
    total_revenue = sum(invoice.get("amount", 0) for invoice in paid_invoices_data)
    
    return {
        "total_patients": total_patients,
        "total_appointments": total_appointments,
        "pending_appointments": pending_appointments,
        "completed_appointments": completed_appointments,
        "total_invoices": total_invoices,
        "paid_invoices": paid_invoices,
        "unpaid_invoices": unpaid_invoices,
        "total_revenue": total_revenue
    }

# Billing Routes
@api_router.post("/invoices", response_model=Invoice)
async def create_invoice(invoice_data: InvoiceCreate, current_user: User = Depends(require_roles(["admin", "doctor", "receptionist"]))):
    invoice_dict = {
        "id": str(uuid.uuid4()),
        "patient_id": invoice_data.patient_id,
        "appointment_id": invoice_data.appointment_id,
        "amount": invoice_data.amount,
        "description": invoice_data.description,
        "status": "unpaid",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.invoices.insert_one(invoice_dict)
    return Invoice(**invoice_dict)

@api_router.get("/invoices", response_model=List[Invoice])
async def get_invoices(current_user: User = Depends(get_current_user)):
    query = {}
    
    if current_user.role == UserRole.PATIENT:
        patient = await db.patients.find_one({"user_id": current_user.id})
        if patient:
            query["patient_id"] = patient["id"]
    
    invoices = await db.invoices.find(query).to_list(1000)
    return [Invoice(**invoice) for invoice in invoices]

@api_router.put("/invoices/{invoice_id}/pay", response_model=Invoice)
async def pay_invoice(invoice_id: str, current_user: User = Depends(get_current_user)):
    # Check access permissions
    if current_user.role == UserRole.PATIENT:
        patient = await db.patients.find_one({"user_id": current_user.id})
        if patient:
            invoice = await db.invoices.find_one({"id": invoice_id, "patient_id": patient["id"]})
        else:
            raise HTTPException(status_code=404, detail="Patient profile not found")
    else:
        invoice = await db.invoices.find_one({"id": invoice_id})
    
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    if invoice["status"] == "paid":
        raise HTTPException(status_code=400, detail="Invoice already paid")
    
    # Mark as paid (mock payment)
    update_dict = {
        "status": "paid",
        "paid_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.invoices.update_one({"id": invoice_id}, {"$set": update_dict})
    
    updated_invoice = await db.invoices.find_one({"id": invoice_id})
    return Invoice(**updated_invoice)

# Get all users (for admin)
@api_router.get("/users", response_model=List[User])
async def get_users(current_user: User = Depends(require_roles(["admin"]))):
    users = await db.users.find({}, {"hashed_password": 0}).to_list(1000)
    return [User(**user) for user in users]

# Seed data endpoint
@api_router.post("/seed-data")
async def seed_data(current_user: User = Depends(require_roles(["admin"]))):
    # Check if data already exists
    existing_users = await db.users.count_documents({})
    if existing_users > 1:  # More than just the admin
        return {"message": "Data already exists"}
    
    # Create sample doctors
    doctors_data = [
        {"email": "dr.smith@hospital.com", "full_name": "Dr. John Smith", "phone": "+1234567890", "role": "doctor"},
        {"email": "dr.johnson@hospital.com", "full_name": "Dr. Sarah Johnson", "phone": "+1234567891", "role": "doctor"},
        {"email": "dr.brown@hospital.com", "full_name": "Dr. Michael Brown", "phone": "+1234567892", "role": "doctor"},
    ]
    
    # Create sample nurses and receptionists
    staff_data = [
        {"email": "nurse.wilson@hospital.com", "full_name": "Nurse Emily Wilson", "phone": "+1234567893", "role": "nurse"},
        {"email": "nurse.davis@hospital.com", "full_name": "Nurse Robert Davis", "phone": "+1234567894", "role": "nurse"},
        {"email": "reception@hospital.com", "full_name": "Alice Reception", "phone": "+1234567895", "role": "receptionist"},
    ]
    
    all_staff = doctors_data + staff_data
    
    # Create users
    for staff in all_staff:
        hashed_password = hash_password("password123")
        user_dict = {
            "id": str(uuid.uuid4()),
            "email": staff["email"],
            "full_name": staff["full_name"],
            "phone": staff["phone"],
            "role": staff["role"],
            "is_active": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "hashed_password": hashed_password
        }
        await db.users.insert_one(user_dict)
    
    return {"message": "Sample data created successfully"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()