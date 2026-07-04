from fastapi import FastAPI, HTTPException
from fastapi.responses import RedirectResponse
import os
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="nullType Auth Backend")

# DigiLocker (API Setu) Configuration
DIGILOCKER_CLIENT_ID = os.getenv("DIGILOCKER_CLIENT_ID", "mock_client")
DIGILOCKER_REDIRECT_URI = os.getenv("DIGILOCKER_REDIRECT_URI", "http://localhost:8000/callback")
API_SETU_AUTH_URL = "https://api.digitallocker.gov.in/public/oauth2/1/authorize"

@app.get("/")
async def root():
    return {"message": "nullType API is running", "version": "0.1.0"}

import httpx
from pydantic import BaseModel

# ... (existing config)
DIGILOCKER_TOKEN_URL = "https://api.digitallocker.gov.in/public/oauth2/1/token"
DIGILOCKER_USER_INFO_URL = "https://api.digitallocker.gov.in/public/oauth2/1/user"

@app.get("/callback")
async def digilocker_callback(code: str, state: str):
    """
    Real-world DigiLocker Token Exchange.
    Exchanges authorization code for an access token and fetches user PII.
    """
    if state != "secure_random_state":
         raise HTTPException(status_code=400, detail="Invalid State")
    
    async with httpx.AsyncClient() as client:
        # 1. Exchange Code for Token
        token_response = await client.post(
            DIGILOCKER_TOKEN_URL,
            data={
                "code": code,
                "grant_type": "authorization_code",
                "client_id": DIGILOCKER_CLIENT_ID,
                "client_secret": os.getenv("DIGILOCKER_CLIENT_SECRET"),
                "redirect_uri": DIGILOCKER_REDIRECT_URI
            }
        )
        
        if token_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Failed to exchange token with DigiLocker")
        
        token_data = token_response.json()
        access_token = token_data.get("access_token")

        # 2. Fetch User Profile (Aadhaar-linked data)
        user_response = await client.get(
            DIGILOCKER_USER_INFO_URL,
            headers={"Authorization": f"Bearer {access_token}"}
        )
        
        return {
            "status": "success",
            "access_token": access_token,
            "user_data": user_response.json()
        }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
