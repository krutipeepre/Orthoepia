from fastapi import APIRouter
from pydantic import BaseModel
from google import genai
from dotenv import load_dotenv
import os

load_dotenv()

client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)

router = APIRouter()

class ChatRequest(BaseModel):
    message: str

@router.post("/chat")
async def chat(request: ChatRequest):
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=f"""
        You are ORTHOËPIA, a friendly English communication companion.
        Speak naturally and warmly.
        Help users improve their spoken English without judging them.
        Reply conversationally and gently correct mistakes when useful.

        User: {request.message}
        """
    )

    return {"reply": response.text}