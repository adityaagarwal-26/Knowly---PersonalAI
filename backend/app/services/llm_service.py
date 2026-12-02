import ollama

from app.config import OLLAMA_MODEL


class LLMServiceError(Exception):
    """Raised when the local LLM service cannot fulfill a request."""


def generate_response(prompt):
    try:
        response = ollama.chat(
            model=OLLAMA_MODEL,
            messages=[
                {
                    "role": "user",
                    "content": prompt,
                }
            ],
        )
        return response["message"]["content"]
    except ollama.ResponseError as exc:
        raise LLMServiceError(
            f"Ollama model error ({OLLAMA_MODEL}): {exc.error}"
        ) from exc
    except Exception as exc:
        raise LLMServiceError(
            f"Could not connect to local Ollama service. Ensure Ollama is running and model '{OLLAMA_MODEL}' is pulled."
        ) from exc


def check_ollama_status():
    """Check whether Ollama is reachable and the configured model is installed."""
    try:
        client = ollama.Client(timeout=2.0)
        response = client.list()

        models = []
        raw_models = getattr(response, "models", None)
        if raw_models is None and isinstance(response, dict):
            raw_models = response.get("models", [])

        for item in raw_models or []:
            name = getattr(item, "model", None) or (
                item.get("model") or item.get("name")
                if isinstance(item, dict)
                else None
            )
            if name:
                models.append(name)

        model_available = any(
            name == OLLAMA_MODEL or name.split(":")[0] == OLLAMA_MODEL.split(":")[0]
            and (":" not in OLLAMA_MODEL or name == OLLAMA_MODEL)
            for name in models
        )

        return {
            "connected": True,
            "model": OLLAMA_MODEL,
            "model_available": model_available,
            "available_models": models,
            "error": None,
        }
    except Exception as exc:
        return {
            "connected": False,
            "model": OLLAMA_MODEL,
            "model_available": False,
            "available_models": [],
            "error": str(exc),
        }
