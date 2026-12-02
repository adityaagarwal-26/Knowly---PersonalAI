
import ollama

from app.config import OLLAMA_MODEL


def generate_response(prompt):
    response = ollama.chat(
        model=OLLAMA_MODEL,
        messages=[
            {
                "role": "user",
                "content": prompt
            }
        ]
    )

    return response["message"]["content"]
