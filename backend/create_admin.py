#!/usr/bin/env python3
import asyncio
import os
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from datetime import datetime, timezone
import uuid

# Load environment variables
from dotenv import load_dotenv
load_dotenv()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

async def create_admin():
    # MongoDB connection
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    # Check if admin already exists
    existing_admin = await db.users.find_one({"email": "admin@hospital.com"})
    if existing_admin:
        print("Admin user already exists!")
        return
    
    # Create admin user
    hashed_password = pwd_context.hash("password123")
    admin_user = {
        "id": str(uuid.uuid4()),
        "email": "admin@hospital.com",
        "full_name": "System Administrator",
        "phone": "+1234567890",
        "role": "admin",
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "hashed_password": hashed_password
    }
    
    await db.users.insert_one(admin_user)
    print("Admin user created successfully!")
    print("Email: admin@hospital.com")
    print("Password: password123")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(create_admin())