from app.services.llm_service import generate_response


prompt = "Explain machine learning in simple terms."

answer = generate_response(prompt)

print("\nLLM RESPONSE:\n")
print(answer)
