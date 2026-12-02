from app.config import APP_NAME, APP_VERSION
from contextlib import asynccontextmanager
from fastapi import FastAPI

from app.routes.documents import router as documents_router
from app.routes.search import router as search_router
from app.routes.chat import router as chat_router

from app.database.database import initialize_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Runs when the application starts
    initialize_database()

    yield

    # Runs when the application shuts down


app = FastAPI(
    title=APP_NAME,
    description="An AI-powered personal knowledge management system",
    version=APP_VERSION,
    lifespan=lifespan
)


app.include_router(documents_router)
app.include_router(search_router)
app.include_router(chat_router)


@app.get("/")
def home():
    return {
        "message": "Personal Knowledge Assistant API is running!"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}
